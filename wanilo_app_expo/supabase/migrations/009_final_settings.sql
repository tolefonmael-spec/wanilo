-- ============================================================
-- WANILO — Migration 009 : Paramètres plateforme + gérant
-- Conforme au cahier des charges (commission dynamique, période d'essai, temps rencontre)
-- EXÉCUTER dans Supabase SQL Editor
-- ============================================================

-- Créer la table app_settings si elle n'existe pas
CREATE TABLE IF NOT EXISTS public.app_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  platform_commission_percent NUMERIC(5,2) NOT NULL DEFAULT 10.0,
  trial_duration_days INTEGER NOT NULL DEFAULT 14,
  max_meeting_time_minutes INTEGER NOT NULL DEFAULT 20,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insérer les valeurs par défaut du cahier des charges
INSERT INTO public.app_settings (platform_commission_percent, trial_duration_days, max_meeting_time_minutes)
  VALUES (10.0, 14, 20)
  ON CONFLICT DO NOTHING;

-- Désactiver RLS sur app_settings (géré par auth)
ALTER TABLE public.app_settings DISABLE ROW LEVEL SECURITY;

-- Fonction pour mettre à jour les paramètres (admin/gérant seulement)
CREATE OR REPLACE FUNCTION public.update_app_settings(
  p_commission NUMERIC,
  p_trial_days INTEGER,
  p_meeting_minutes INTEGER
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
  IF v_role NOT IN ('admin', 'manager') THEN
    RAISE EXCEPTION 'Non autorisé';
  END IF;
  UPDATE public.app_settings SET
    platform_commission_percent = p_commission,
    trial_duration_days = p_trial_days,
    max_meeting_time_minutes = p_meeting_minutes,
    updated_by = auth.uid(),
    updated_at = NOW();
END;
$$;

-- S'assurer que le rôle manager est bien dans le CHECK
DO $$
BEGIN
  -- Vérifier si la contrainte existe et la mettre à jour
  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('passenger', 'driver', 'manager', 'admin'));
EXCEPTION WHEN others THEN NULL;
END $$;

-- Realtime pour app_settings
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.app_settings;
EXCEPTION WHEN others THEN NULL; END $$;

