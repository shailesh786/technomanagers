-- Profile privacy, step 1 of 2. RUN BEFORE deploying fix/profile-privacy.
-- Safe while the old code is still live: nothing it reads is taken away.
--
-- Problem: "Public can view profiles" (USING true) exposed every column of
-- every profile — including email — to anyone holding the public anon key, and
-- "Users can update own profile" had no column limit, so a signed-in user
-- could set is_admin on their own row.

-- 1. Signed-out visitors: names and photos only (comment authors). No emails.
REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT (id, full_name, avatar_url) ON public.profiles TO anon;

-- 2. Only an admin may change the protected columns through the API. The SQL
--    editor, the service role and the sign-up trigger run as other roles and
--    are unaffected. NOT security definer, so current_user is the API role.
CREATE OR REPLACE FUNCTION public.guard_profile_protected_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.is_admin, false) THEN
      RAISE EXCEPTION 'Not allowed to set is_admin' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.is_admin IS DISTINCT FROM OLD.is_admin
     OR NEW.commenting_disabled IS DISTINCT FROM OLD.commenting_disabled THEN
    RAISE EXCEPTION 'Not allowed to change protected profile fields' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_protected_columns ON public.profiles;
CREATE TRIGGER guard_profile_protected_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_protected_columns();

-- 3. Comment author name/photo as PostgREST computed fields, so comments no
--    longer need read access to other people's profile rows (step 2 removes it).
CREATE OR REPLACE FUNCTION public.author_name(c public.question_comments)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT p.full_name FROM public.profiles p WHERE p.id = c.user_id $$;

CREATE OR REPLACE FUNCTION public.author_avatar_url(c public.question_comments)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT p.avatar_url FROM public.profiles p WHERE p.id = c.user_id $$;

REVOKE ALL ON FUNCTION public.author_name(public.question_comments) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.author_avatar_url(public.question_comments) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.author_name(public.question_comments) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.author_avatar_url(public.question_comments) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
