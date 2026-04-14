-- ============================================================
-- WANILO — Migration 004 : Nouvelles colonnes + RLS fixes
-- + validation compte + temps réel admin
-- À exécuter dans Supabase SQL Editor
-- ============================================================

-- 1. Nouvelles colonnes profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS id_document_url TEXT,
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'pending_validation'
    CHECK (account_status IN ('pending_validation', 'active', 'suspended'));

-- 2. Nouvelles colonnes driver_applications
ALTER TABLE public.driver_applications
  ADD COLUMN IF NOT EXISTS vehicle_type TEXT,
  ADD COLUMN IF NOT EXISTS vehicle_plate TEXT,
  ADD COLUMN IF NOT EXISTS vehicle_description TEXT,
  ADD COLUMN IF NOT EXISTS admin_message TEXT;

-- 3. Index pour performance
CREATE INDEX IF NOT EXISTS idx_profiles_account_status ON public.profiles(account_status);
CREATE INDEX IF NOT EXISTS idx_driver_apps_created_at ON public.driver_applications(created_at DESC);

-- ============================================================
-- FIX RLS : Drop et recrée tout proprement
-- ============================================================

-- Profiles
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_all_authenticated" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable" ON public.profiles;

CREATE POLICY "profiles_select_all_authenticated"
  ON public.profiles FOR SELECT TO authenticated USING (true);

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Driver applications
DROP POLICY IF EXISTS "driver_apps_select_own" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_select_admin" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_insert_own" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_update_own" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_update_admin" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_admin_all" ON public.driver_applications;
DROP POLICY IF EXISTS "Users can insert own application" ON public.driver_applications;
DROP POLICY IF EXISTS "Users can view own application" ON public.driver_applications;
DROP POLICY IF EXISTS "Users can update own application" ON public.driver_applications;

CREATE POLICY "driver_apps_select_own"
  ON public.driver_applications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "driver_apps_select_admin"
  ON public.driver_applications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('admin', 'manager')
    )
  );

CREATE POLICY "driver_apps_insert_own"
  ON public.driver_applications FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "driver_apps_update_own"
  ON public.driver_applications FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "driver_apps_update_admin"
  ON public.driver_applications FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('admin', 'manager')
    )
  );

-- Notifications
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_any" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_authenticated" ON public.notifications;
DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;

CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "notifications_insert_authenticated"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- STORAGE BUCKETS
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
  VALUES ('avatars', 'avatars', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public)
  VALUES ('driver-documents', 'driver-documents', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public)
  VALUES ('driver-selfies', 'driver-selfies', false) ON CONFLICT (id) DO NOTHING;

-- Storage policies
DROP POLICY IF EXISTS "Avatar upload" ON storage.objects;
DROP POLICY IF EXISTS "Avatar read" ON storage.objects;
DROP POLICY IF EXISTS "Avatar update" ON storage.objects;
DROP POLICY IF EXISTS "Driver docs upload" ON storage.objects;
DROP POLICY IF EXISTS "Driver docs read" ON storage.objects;
DROP POLICY IF EXISTS "storage_avatars_public_read" ON storage.objects;
DROP POLICY IF EXISTS "storage_avatars_auth_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_avatars_auth_update" ON storage.objects;
DROP POLICY IF EXISTS "storage_driver_docs_insert" ON storage.objects;
DROP POLICY IF EXISTS "storage_driver_docs_select" ON storage.objects;

CREATE POLICY "storage_avatars_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "storage_avatars_auth_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars');

CREATE POLICY "storage_avatars_auth_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars');

CREATE POLICY "storage_driver_docs_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('driver-documents', 'driver-selfies'));

CREATE POLICY "storage_driver_docs_select"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('driver-documents', 'driver-selfies'));

-- ============================================================
-- REALTIME : activer pour les tables clés (sans erreur si déjà membre)
-- ============================================================
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.driver_applications;
EXCEPTION WHEN others THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN others THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION WHEN others THEN NULL; END $$;

-- ============================================================
-- Fonctions admin (bypass RLS via SECURITY DEFINER)
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_approve_driver(
  p_application_id UUID,
  p_admin_id UUID
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_user_id UUID;
BEGIN
  SELECT user_id INTO v_user_id FROM public.driver_applications WHERE id = p_application_id;
  UPDATE public.driver_applications
    SET status = 'approved', reviewed_by = p_admin_id, reviewed_at = NOW(), admin_message = NULL
    WHERE id = p_application_id;
  UPDATE public.profiles
    SET is_driver_verified = TRUE, driver_application_status = 'approved',
        role = 'driver', account_status = 'active'
    WHERE id = v_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_validated', '🎉 Compte conducteur approuvé !',
      'Félicitations ! Votre dossier a été validé. Vous pouvez maintenant publier des trajets.',
      '{}', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reject_driver(
  p_application_id UUID,
  p_admin_id UUID,
  p_reason TEXT
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_user_id UUID;
BEGIN
  SELECT user_id INTO v_user_id FROM public.driver_applications WHERE id = p_application_id;
  UPDATE public.driver_applications
    SET status = 'rejected', reviewed_by = p_admin_id, reviewed_at = NOW(),
        rejection_reason = p_reason
    WHERE id = p_application_id;
  UPDATE public.profiles
    SET driver_application_status = 'rejected'
    WHERE id = v_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_rejected', 'Demande conducteur refusée',
      'Motif : ' || p_reason, '{}', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_message_driver(
  p_application_id UUID,
  p_message TEXT
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_user_id UUID;
BEGIN
  SELECT user_id INTO v_user_id FROM public.driver_applications WHERE id = p_application_id;
  UPDATE public.driver_applications
    SET admin_message = p_message
    WHERE id = p_application_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_validated', '📋 Message de l''admin concernant votre dossier',
      p_message, '{}', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.activate_account(p_user_id UUID)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.profiles SET account_status = 'active' WHERE id = p_user_id;
END;
$$;

-- ============================================================
-- Migration données : activer les comptes existants
-- ============================================================
UPDATE public.profiles
  SET account_status = 'active'
  WHERE account_status IS NULL OR account_status = 'pending_validation';
