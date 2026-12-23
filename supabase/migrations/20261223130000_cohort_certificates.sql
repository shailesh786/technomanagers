-- Cohort certificates: a member signed in with the email on their certificate
-- can download it from /profile. Nobody else can see that it exists.
--
-- Run AFTER 20261223120000_profile_privacy_step1.sql — admins can read every
-- certificate, so the is_admin flag has to be protected first.
--
-- The match uses the email in the signed session (auth.jwt()), never
-- profiles.email.

-- Google treats a.b@gmail.com and ab@gmail.com as one mailbox, so compare
-- Gmail addresses without dots or +tags. Other providers: case only.
CREATE OR REPLACE FUNCTION public.normalize_login_email(_email text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
  SELECT CASE
    WHEN split_part(e, '@', 2) IN ('gmail.com', 'googlemail.com')
      THEN replace(split_part(split_part(e, '@', 1), '+', 1), '.', '') || '@gmail.com'
    ELSE e
  END
  FROM (SELECT lower(btrim(_email)) AS e) t
$$;

CREATE TABLE IF NOT EXISTS public.cohort_certificates (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_id  text NOT NULL UNIQUE CHECK (certificate_id ~ '^TM-[A-Z]+-C[0-9]{2}-[0-9]{4}-[0-9]{3}-[A-Z0-9]{3}$'),
  recipient_name  text NOT NULL CHECK (btrim(recipient_name) <> ''),
  email           text NOT NULL CHECK (email LIKE '%_@_%'),
  cohort          text NOT NULL,
  completion_date date,
  -- Path in the private 'certificates' bucket. NULL = no PDF yet, not shown.
  file_path       text UNIQUE,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cohort_certificates_login_email_idx
  ON public.cohort_certificates (public.normalize_login_email(email));

DROP TRIGGER IF EXISTS update_cohort_certificates_updated_at ON public.cohort_certificates;
CREATE TRIGGER update_cohort_certificates_updated_at BEFORE UPDATE ON public.cohort_certificates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.cohort_certificates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cohort_certificates FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cohort_certificates TO authenticated;

-- Admins only. Members go through get_my_certificates() below.
DROP POLICY IF EXISTS "Admins manage certificates" ON public.cohort_certificates;
CREATE POLICY "Admins manage certificates" ON public.cohort_certificates
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- The signed-in person's own certificates — for admins too, so an admin's
-- profile page does not list everybody's.
CREATE OR REPLACE FUNCTION public.get_my_certificates()
RETURNS TABLE (id uuid, certificate_id text, recipient_name text, cohort text, completion_date date, file_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT c.id, c.certificate_id, c.recipient_name, c.cohort, c.completion_date, c.file_path
  FROM public.cohort_certificates c
  WHERE auth.uid() IS NOT NULL
    AND c.file_path IS NOT NULL
    AND public.normalize_login_email(c.email) = public.normalize_login_email(auth.jwt() ->> 'email')
  ORDER BY c.completion_date DESC NULLS LAST
$$;
REVOKE ALL ON FUNCTION public.get_my_certificates() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_certificates() TO authenticated;

-- Private bucket: PDFs only, 10 MB max.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('certificates', 'certificates', false, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Admins manage certificate files" ON storage.objects;
CREATE POLICY "Admins manage certificate files" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'certificates' AND public.is_admin(auth.uid()))
  WITH CHECK (bucket_id = 'certificates' AND public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Members read own certificate file" ON storage.objects;
CREATE POLICY "Members read own certificate file" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'certificates' AND name IN (SELECT m.file_path FROM public.get_my_certificates() m));

NOTIFY pgrst, 'reload schema';
