-- ============================================================
-- WANILO — Migration 007 : Fix fonctions admin (UUID nullable)
-- EXÉCUTER dans Supabase SQL Editor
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
    SET admin_message = p_message
    WHERE id = p_application_id;

  INSERT INTO public.notifications (user_id, type, title, body, data, is_read)
    VALUES (v_user_id, 'driver_validated',
      '📋 Message de l''équipe Wanilo',
      p_message, '{}', false);
END;
$$;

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

CREATE OR REPLACE FUNCTION public.admin_suspend_account(
  p_user_id UUID,
  p_reason TEXT DEFAULT 'Décision administrative'
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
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
