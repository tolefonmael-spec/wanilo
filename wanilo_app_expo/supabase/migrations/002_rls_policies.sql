-- ============================================================
-- WANILO — Row Level Security (RLS) Policies
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- PROFILES
-- ============================================================
-- Tout utilisateur authentifié peut lire les profils publics
CREATE POLICY "profiles_select_public" ON public.profiles
  FOR SELECT TO authenticated
  USING (true);

-- Seul l'utilisateur peut modifier son propre profil
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Insertion uniquement à la création (via trigger auth ou service)
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

-- ============================================================
-- DRIVER APPLICATIONS
-- ============================================================
CREATE POLICY "driver_apps_select_own" ON public.driver_applications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "driver_apps_insert_own" ON public.driver_applications
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "driver_apps_update_own" ON public.driver_applications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Admins/managers peuvent tout voir et modifier
CREATE POLICY "driver_apps_admin_all" ON public.driver_applications
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('admin', 'manager')
    )
  );

-- ============================================================
-- TRIPS
-- ============================================================
-- Tous les trajets planifiés sont visibles
CREATE POLICY "trips_select_all" ON public.trips
  FOR SELECT TO authenticated
  USING (true);

-- Seul le conducteur peut créer ses trajets (et doit être vérifié)
CREATE POLICY "trips_insert_driver" ON public.trips
  FOR INSERT TO authenticated
  WITH CHECK (
    driver_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND is_driver_verified = TRUE
    )
  );

-- Seul le conducteur peut modifier son trajet
CREATE POLICY "trips_update_driver" ON public.trips
  FOR UPDATE TO authenticated
  USING (driver_id = auth.uid())
  WITH CHECK (driver_id = auth.uid());

-- ============================================================
-- BOOKINGS
-- ============================================================
-- Passager voit ses réservations, conducteur voit les réservations de ses trajets
CREATE POLICY "bookings_select" ON public.bookings
  FOR SELECT TO authenticated
  USING (
    passenger_id = auth.uid() OR
    trip_id IN (SELECT id FROM public.trips WHERE driver_id = auth.uid())
  );

-- Passager peut créer une réservation
CREATE POLICY "bookings_insert_passenger" ON public.bookings
  FOR INSERT TO authenticated
  WITH CHECK (passenger_id = auth.uid());

-- Passager et conducteur peuvent modifier (pour statuts / confirmations)
CREATE POLICY "bookings_update" ON public.bookings
  FOR UPDATE TO authenticated
  USING (
    passenger_id = auth.uid() OR
    trip_id IN (SELECT id FROM public.trips WHERE driver_id = auth.uid())
  );

-- ============================================================
-- PAYMENTS
-- ============================================================
-- Passager voit ses paiements, conducteur voit ses revenus
CREATE POLICY "payments_select" ON public.payments
  FOR SELECT TO authenticated
  USING (passenger_id = auth.uid() OR driver_id = auth.uid());

-- Insertion via service (passager)
CREATE POLICY "payments_insert" ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (passenger_id = auth.uid());

-- ============================================================
-- CONVERSATIONS
-- ============================================================
CREATE POLICY "conversations_select" ON public.conversations
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT conversation_id FROM public.conversation_participants
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "conversations_insert" ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- ============================================================
-- CONVERSATION PARTICIPANTS
-- ============================================================
CREATE POLICY "conv_participants_select" ON public.conversation_participants
  FOR SELECT TO authenticated
  USING (
    conversation_id IN (
      SELECT conversation_id FROM public.conversation_participants
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "conv_participants_insert" ON public.conversation_participants
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "conv_participants_update_own" ON public.conversation_participants
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- MESSAGES
-- ============================================================
-- Participants à la conversation peuvent lire les messages
CREATE POLICY "messages_select" ON public.messages
  FOR SELECT TO authenticated
  USING (
    conversation_id IN (
      SELECT conversation_id FROM public.conversation_participants
      WHERE user_id = auth.uid()
    )
  );

-- Participants peuvent envoyer des messages
CREATE POLICY "messages_insert" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid() AND
    conversation_id IN (
      SELECT conversation_id FROM public.conversation_participants
      WHERE user_id = auth.uid()
    )
  );

-- Marquer les messages comme lus
CREATE POLICY "messages_update_read" ON public.messages
  FOR UPDATE TO authenticated
  USING (
    conversation_id IN (
      SELECT conversation_id FROM public.conversation_participants
      WHERE user_id = auth.uid()
    )
  );

-- ============================================================
-- REVIEWS
-- ============================================================
CREATE POLICY "reviews_select_all" ON public.reviews
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "reviews_insert_own" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (reviewer_id = auth.uid());

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

-- Service peut insérer pour n'importe quel utilisateur (via edge function)
CREATE POLICY "notifications_insert_service" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- ============================================================
-- APP SETTINGS (lecture seule côté client)
-- ============================================================
CREATE POLICY "app_settings_select_all" ON public.app_settings
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "app_settings_update_admin" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('admin', 'manager')
    )
  );
