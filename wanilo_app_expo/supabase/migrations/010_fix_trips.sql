-- ============================================================
-- WANILO — Migration 010 : Fix trips RLS + visibilité trajets
-- EXÉCUTER dans Supabase SQL Editor
-- ============================================================

-- Désactiver RLS sur trips pour simplifier (comme profiles)
-- La sécurité est gérée côté app
ALTER TABLE public.trips DISABLE ROW LEVEL SECURITY;

-- Désactiver RLS sur bookings aussi
ALTER TABLE public.bookings DISABLE ROW LEVEL SECURITY;

-- Désactiver RLS sur payments
ALTER TABLE public.payments DISABLE ROW LEVEL SECURITY;

-- Désactiver RLS sur conversations et messages
ALTER TABLE public.conversations DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages DISABLE ROW LEVEL SECURITY;

-- Désactiver RLS sur reviews
ALTER TABLE public.reviews DISABLE ROW LEVEL SECURITY;

-- Realtime pour trips et messages
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.trips;
EXCEPTION WHEN others THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION WHEN others THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
EXCEPTION WHEN others THEN NULL; END $$;

