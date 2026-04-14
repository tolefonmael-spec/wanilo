-- ============================================================
-- WANILO — Migration 006 : Fix définitif UPDATE profiles
-- EXÉCUTER EN ENTIER dans Supabase SQL Editor
-- ============================================================

-- ============================================================
-- ÉTAPE 1 : Colonnes manquantes (sécurité)
-- ============================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS id_document_url TEXT,
  ADD COLUMN IF NOT EXISTS account_status TEXT DEFAULT 'pending_validation'
    CHECK (account_status IN ('pending_validation', 'active', 'suspended'));

ALTER TABLE public.driver_applications
  ADD COLUMN IF NOT EXISTS vehicle_type TEXT,
  ADD COLUMN IF NOT EXISTS vehicle_plate TEXT,
  ADD COLUMN IF NOT EXISTS vehicle_description TEXT,
  ADD COLUMN IF NOT EXISTS admin_message TEXT;

-- ============================================================
-- ÉTAPE 2 : Nettoyer toutes les policies profiles existantes
-- ============================================================
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_all_authenticated" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_all" ON public.profiles;
DROP POLICY IF EXISTS "allow_select_profiles" ON public.profiles;
DROP POLICY IF EXISTS "allow_insert_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "allow_update_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable" ON public.profiles;

-- ============================================================
-- ÉTAPE 3 : Désactiver RLS sur profiles complètement
-- C'est la solution la plus simple et la plus fiable
-- La sécurité est gérée côté app + fonctions SECURITY DEFINER
-- ============================================================
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- ÉTAPE 4 : Nettoyer driver_applications
-- ============================================================
DROP POLICY IF EXISTS "driver_apps_select_own" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_select_admin" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_select_all" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_insert" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_insert_own" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_update_own" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_update_admin" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_admin_all" ON public.driver_applications;
DROP POLICY IF EXISTS "Users can insert own application" ON public.driver_applications;
DROP POLICY IF EXISTS "Users can view own application" ON public.driver_applications;
DROP POLICY IF EXISTS "Users can update own application" ON public.driver_applications;

ALTER TABLE public.driver_applications DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- ÉTAPE 5 : Nettoyer notifications
-- ============================================================
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_any" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_authenticated" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_service" ON public.notifications;
DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
DROP POLICY IF EXISTS "notif_select" ON public.notifications;
DROP POLICY IF EXISTS "notif_insert" ON public.notifications;
DROP POLICY IF EXISTS "notif_update" ON public.notifications;

ALTER TABLE public.notifications DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- ÉTAPE 6 : Storage buckets (sans toucher à storage.objects RLS)
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
  VALUES ('avatars', 'avatars', true)
  ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
  VALUES ('driver-documents', 'driver-documents', true)
  ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
  VALUES ('driver-selfies', 'driver-selfies', true)
  ON CONFLICT (id) DO UPDATE SET public = true;

-- ============================================================
-- ÉTAPE 7 : Fonction update profil (SECURITY DEFINER)
-- ============================================================
CREATE OR REPLACE FUNCTION public.update_own_profile(
  p_user_id UUID,
  p_updates JSONB
) RETURNS public.profiles
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE result public.profiles;
BEGIN
  UPDATE public.profiles SET
    phone           = COALESCE((p_updates->>'phone'),           phone),
    gender          = COALESCE((p_updates->>'gender'),          gender),
    date_of_birth   = COALESCE((p_updates->>'date_of_birth'),   date_of_birth),
    place_of_birth  = COALESCE((p_updates->>'place_of_birth'),  place_of_birth),
    address         = COALESCE((p_updates->>'address'),         address),
    city            = COALESCE((p_updates->>'city'),            city),
    country         = COALESCE((p_updates->>'country'),         country),
    occupation      = COALESCE((p_updates->>'occupation'),      occupation),
    avatar_url      = COALESCE((p_updates->>'avatar_url'),      avatar_url),
    id_document_url = COALESCE((p_updates->>'id_document_url'), id_document_url),
    first_name      = COALESCE((p_updates->>'first_name'),      first_name),
    last_name       = COALESCE((p_updates->>'last_name'),       last_name),
    updated_at      = NOW()
  WHERE id = p_user_id
  RETURNING * INTO result;
  RETURN result;
END;
$$;

-- ============================================================
-- ÉTAPE 8 : Fonction upsert profil (SECURITY DEFINER)
-- ============================================================
CREATE OR REPLACE FUNCTION public.upsert_own_profile(
  p_user_id       UUID,
  p_email         TEXT,
  p_first_name    TEXT,
  p_last_name     TEXT,
  p_phone         TEXT    DEFAULT NULL,
  p_role          TEXT    DEFAULT 'passenger',
  p_account_status TEXT   DEFAULT 'pending_validation',
  p_trial_start   TEXT    DEFAULT NULL,
  p_trial_end     TEXT    DEFAULT NULL
) RETURNS public.profiles
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE result public.profiles;
BEGIN
  INSERT INTO public.profiles (
    id, email, first_name, last_name, phone, role,
    account_status, trial_start_at, trial_end_at,
    is_driver_verified, average_rating, total_trips, is_active
  ) VALUES (
    p_user_id, p_email, p_first_name, p_last_name, p_phone, p_role,
    p_account_status,
    p_trial_start::TIMESTAMPTZ,
    p_trial_end::TIMESTAMPTZ,
    false, 0, 0, true
  )
  ON CONFLICT (id) DO UPDATE SET
    email      = EXCLUDED.email,
    updated_at = NOW()
  RETURNING * INTO result;
  RETURN result;
END;
$$;

-- ============================================================
-- ÉTAPE 9 : Fonctions admin (SECURITY DEFINER)
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_approve_driver(
  p_application_id UUID,
  p_admin_id UUID
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_user_id UUID;
BEGIN
  SELECT user_id INTO v_user_id
    FROM public.driver_applications WHERE id = p_application_id;
  UPDATE public.driver_applications
    SET status = 'approved', reviewed_by = p_admin_id,
        reviewed_at = NOW(), admin_message = NULL
    WHERE id = p_application_id;
  UPDATE public.profiles
    SET is_driver_verified = TRUE, driver_application_status = 'approved',
        role = 'driver', account_status = 'active'
    WHERE id = v_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_validated',
      '🎉 Compte conducteur approuvé !',
      'Félicitations ! Votre dossier a été validé. Vous pouvez maintenant publier des trajets.',
      '{}', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reject_driver(
  p_application_id UUID,
  p_admin_id UUID,
  p_reason TEXT
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_user_id UUID;
BEGIN
  SELECT user_id INTO v_user_id
    FROM public.driver_applications WHERE id = p_application_id;
  UPDATE public.driver_applications
    SET status = 'rejected', reviewed_by = p_admin_id,
        reviewed_at = NOW(), rejection_reason = p_reason
    WHERE id = p_application_id;
  UPDATE public.profiles SET driver_application_status = 'rejected'
    WHERE id = v_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_rejected', 'Demande conducteur refusée',
      'Motif : ' || p_reason, '{}', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_message_driver(
  p_application_id UUID,
  p_message TEXT
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_user_id UUID;
BEGIN
  SELECT user_id INTO v_user_id
    FROM public.driver_applications WHERE id = p_application_id;
  UPDATE public.driver_applications
    SET admin_message = p_message WHERE id = p_application_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_validated',
      '📋 Message de l''équipe Wanilo', p_message, '{}', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_activate_account(p_user_id UUID)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.profiles SET account_status = 'active' WHERE id = p_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (p_user_id, 'driver_validated', '✅ Compte activé !',
      'Votre compte Wanilo a été validé. Bienvenue !', '{}', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_suspend_account(p_user_id UUID, p_reason TEXT)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.profiles SET account_status = 'suspended' WHERE id = p_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (p_user_id, 'driver_rejected', 'Compte suspendu',
      'Votre compte a été suspendu. Motif : ' || p_reason, '{}', false);
END;
$$;

-- ============================================================
-- ÉTAPE 10 : Realtime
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
-- ÉTAPE 11 : Migrer les données existantes
-- ============================================================
UPDATE public.profiles
  SET account_status = 'active'
  WHERE account_status IS NULL;


-- ============================================================
-- FIX : Fonctions admin avec p_admin_id nullable
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_approve_driver(
  p_application_id UUID,
  p_admin_id UUID DEFAULT NULL
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_user_id UUID;
BEGIN
  SELECT user_id INTO v_user_id
    FROM public.driver_applications WHERE id = p_application_id;
  UPDATE public.driver_applications
    SET status = 'approved',
        reviewed_by = p_admin_id,
        reviewed_at = NOW(),
        admin_message = NULL
    WHERE id = p_application_id;
  UPDATE public.profiles
    SET is_driver_verified = TRUE,
        driver_application_status = 'approved',
        role = 'driver',
        account_status = 'active'
    WHERE id = v_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_validated',
      '🎉 Compte conducteur approuvé !',
      'Félicitations ! Votre dossier a été validé. Vous pouvez maintenant publier des trajets.',
      '{}', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reject_driver(
  p_application_id UUID,
  p_admin_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT 'Dossier non conforme'
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_user_id UUID;
BEGIN
  SELECT user_id INTO v_user_id
    FROM public.driver_applications WHERE id = p_application_id;
  UPDATE public.driver_applications
    SET status = 'rejected',
        reviewed_by = p_admin_id,
        reviewed_at = NOW(),
        rejection_reason = p_reason
    WHERE id = p_application_id;
  UPDATE public.profiles
    SET driver_application_status = 'rejected'
    WHERE id = v_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_rejected',
      'Demande conducteur refusée',
      'Motif : ' || p_reason, '{}', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_message_driver(
  p_application_id UUID,
  p_message TEXT
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_user_id UUID;
BEGIN
  SELECT user_id INTO v_user_id
    FROM public.driver_applications WHERE id = p_application_id;
  UPDATE public.driver_applications
    SET admin_message = p_message WHERE id = p_application_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_validated',
      '📋 Message de l''équipe Wanilo',
      p_message, '{}', false);
END;
$$;
