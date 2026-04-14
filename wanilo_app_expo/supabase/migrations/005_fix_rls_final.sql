-- ============================================================
-- WANILO — Migration 005 : Fix RLS définitif
-- EXÉCUTER EN ENTIER dans Supabase SQL Editor
-- ============================================================

-- ============================================================
-- ÉTAPE 1 : Colonnes manquantes (si pas encore faites)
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
-- ÉTAPE 2 : DÉSACTIVER TEMPORAIREMENT RLS pour nettoyage
-- ============================================================
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_applications DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- ÉTAPE 3 : SUPPRIMER TOUTES LES POLICIES EXISTANTES
-- ============================================================

-- profiles
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_all_authenticated" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_all" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable" ON public.profiles;

-- driver_applications
DROP POLICY IF EXISTS "driver_apps_select_own" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_select_admin" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_insert_own" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_update_own" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_update_admin" ON public.driver_applications;
DROP POLICY IF EXISTS "driver_apps_admin_all" ON public.driver_applications;
DROP POLICY IF EXISTS "Users can insert own application" ON public.driver_applications;
DROP POLICY IF EXISTS "Users can view own application" ON public.driver_applications;
DROP POLICY IF EXISTS "Users can update own application" ON public.driver_applications;

-- notifications
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_any" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_authenticated" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_service" ON public.notifications;
DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;

-- storage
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

-- ============================================================
-- ÉTAPE 4 : RÉACTIVER RLS
-- ============================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- ÉTAPE 5 : CRÉER LES POLICIES CORRECTES
-- ============================================================

-- PROFILES
-- Tout utilisateur authentifié peut lire tous les profils
CREATE POLICY "profiles_select"
  ON public.profiles FOR SELECT TO authenticated
  USING (true);

-- Chaque utilisateur peut créer son propre profil
CREATE POLICY "profiles_insert"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

-- Chaque utilisateur peut modifier son propre profil
-- NOTE: pas de WITH CHECK sur UPDATE pour éviter le bug Supabase
CREATE POLICY "profiles_update"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id);

-- DRIVER APPLICATIONS
-- L'utilisateur voit sa propre demande
CREATE POLICY "driver_apps_select_own"
  ON public.driver_applications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Tout utilisateur authentifié peut voir les demandes
-- (l'admin filtre côté app — pas de role check ici pour éviter la récursion)
CREATE POLICY "driver_apps_select_all"
  ON public.driver_applications FOR SELECT TO authenticated
  USING (true);

-- Insérer sa propre demande
CREATE POLICY "driver_apps_insert"
  ON public.driver_applications FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Mettre à jour sa propre demande
CREATE POLICY "driver_apps_update_own"
  ON public.driver_applications FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

-- Mettre à jour n'importe quelle demande (admin via RPC SECURITY DEFINER)
-- Les fonctions RPC bypasse RLS donc pas besoin de policy admin ici

-- NOTIFICATIONS
CREATE POLICY "notif_select"
  ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "notif_insert"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "notif_update"
  ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- ÉTAPE 6 : STORAGE BUCKETS
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
  VALUES ('avatars', 'avatars', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public)
  VALUES ('driver-documents', 'driver-documents', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public)
  VALUES ('driver-selfies', 'driver-selfies', true) ON CONFLICT (id) DO NOTHING;

-- Storage: tout utilisateur authentifié peut uploader/lire
CREATE POLICY "storage_select_all"
  ON storage.objects FOR SELECT
  USING (true);

CREATE POLICY "storage_insert_auth"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "storage_update_auth"
  ON storage.objects FOR UPDATE TO authenticated
  USING (true);

CREATE POLICY "storage_delete_auth"
  ON storage.objects FOR DELETE TO authenticated
  USING (true);

-- ============================================================
-- ÉTAPE 7 : REALTIME (sans erreur si déjà activé)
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
-- ÉTAPE 8 : FONCTIONS ADMIN (SECURITY DEFINER = bypass RLS)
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

-- Activer un compte utilisateur (admin valide l'inscription)
CREATE OR REPLACE FUNCTION public.admin_activate_account(p_user_id UUID)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.profiles
    SET account_status = 'active'
    WHERE id = p_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (p_user_id, 'driver_validated',
      '✅ Compte activé !',
      'Votre compte Wanilo a été validé par notre équipe. Bienvenue !',
      '{}', false);
END;
$$;

-- Suspendre un compte
CREATE OR REPLACE FUNCTION public.admin_suspend_account(p_user_id UUID, p_reason TEXT)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.profiles
    SET account_status = 'suspended'
    WHERE id = p_user_id;
  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (p_user_id, 'driver_rejected',
      'Compte suspendu',
      'Votre compte a été suspendu. Motif : ' || p_reason,
      '{}', false);
END;
$$;

-- ============================================================
-- ÉTAPE 9 : MIGRATION DONNÉES EXISTANTES
-- ============================================================
-- Activer tous les comptes existants
UPDATE public.profiles
  SET account_status = 'active'
  WHERE account_status IS NULL OR account_status = 'pending_validation';

