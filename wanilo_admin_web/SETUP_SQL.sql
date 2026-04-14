-- ============================================================
-- WANILO ADMIN — À exécuter UNE FOIS dans Supabase SQL Editor
-- Cela permet de confirmer les comptes gérants depuis le portail
-- ============================================================

-- Fonction pour confirmer un utilisateur (bypasse la vérification email)
CREATE OR REPLACE FUNCTION public.admin_confirm_user(target_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE auth.users
  SET 
    email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
    updated_at = NOW()
  WHERE id = target_user_id;
END;
$$;

-- Donner accès à la fonction depuis le client
GRANT EXECUTE ON FUNCTION public.admin_confirm_user(UUID) TO anon, authenticated;

-- Vérification
SELECT 'Fonction admin_confirm_user créée avec succès' as status;
