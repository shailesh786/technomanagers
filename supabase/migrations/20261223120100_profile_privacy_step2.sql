-- Profile privacy, step 2 of 2. RUN AFTER fix/profile-privacy is live.
-- (Run earlier and comment authors show as "User" until the deploy finishes.)
--
-- Removes the blanket read policy. "Users can view own profile" and "Admins
-- can view all profiles" (first migration) remain; re-created here in case
-- the live project is missing them, since without them the profile page and
-- the admin panel would stop working.
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR SELECT USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Public can view profiles" ON public.profiles;
