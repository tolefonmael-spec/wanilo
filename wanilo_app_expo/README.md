# Wanilo — Application de covoiturage

## Stack technique
- React Native + Expo SDK 55
- Expo Router (navigation fichier)
- TypeScript strict
- Supabase (Auth, Database, Realtime, Storage, Edge Functions)
- Zustand (state management)
- React Hook Form + Zod (validation)

---

## Installation

```bash
# 1. Cloner et installer les dépendances
cd wanilo
npm install

# 2. Configurer l'environnement
cp .env.example .env
# Remplir les valeurs dans .env (déjà pré-remplies avec vos clés Supabase)

# 3. Lancer le projet
npx expo start

# Scanner le QR avec Expo Go (iOS / Android)
```

---

## Configuration Supabase

### 1. Schéma SQL
Dans **Supabase Dashboard → SQL Editor**, exécuter dans l'ordre :
```
supabase/migrations/001_initial_schema.sql
supabase/migrations/002_rls_policies.sql
supabase/migrations/003_storage_buckets.sql
```

### 2. Edge Functions
```bash
npm install -g supabase
supabase login
supabase link --project-ref opvfglqchpabyotddtua

# Déployer les fonctions
supabase functions deploy process-payment
supabase functions deploy release-payment

# Configurer les secrets des fonctions
supabase secrets set PAYMENT_FLOOZ_SECRET=your_secret
supabase secrets set PAYMENT_MTN_MOMO_SECRET=your_secret
supabase secrets set PAYMENT_CELTIS_MONEY_SECRET=your_secret
```

### 3. Realtime
Dans **Supabase Dashboard → Database → Replication**, activer pour :
- `messages`
- `trips`
- `bookings`
- `notifications`

---

## Architecture du projet

```
wanilo/
├── app/                        # Expo Router — toutes les routes
│   ├── _layout.tsx             # Root layout + initialisation auth
│   ├── index.tsx               # Redirect intelligent selon état auth
│   ├── onboarding.tsx          # Onboarding 3 slides
│   ├── auth/                   # Flux d'authentification
│   │   ├── login.tsx
│   │   ├── register.tsx
│   │   ├── forgot-password.tsx
│   │   └── complete-profile.tsx
│   ├── (tabs)/                 # Navigation principale passager
│   │   ├── home.tsx            # Accueil
│   │   ├── search.tsx          # Recherche de trajets
│   │   ├── bookings.tsx        # Mes réservations
│   │   ├── messages.tsx        # Liste des conversations
│   │   └── profile.tsx         # Profil utilisateur
│   ├── (driver)/               # Espace conducteur
│   │   ├── trips.tsx           # Mes trajets publiés
│   │   └── create-trip.tsx     # Publier un trajet
│   ├── trips/[id].tsx          # Détail d'un trajet
│   ├── bookings/[id].tsx       # Détail d'une réservation
│   ├── messages/[id].tsx       # Conversation temps réel
│   ├── payment/[bookingId].tsx # Paiement
│   ├── review/[bookingId].tsx  # Laisser un avis
│   ├── driver/
│   │   ├── apply.tsx           # Demande conducteur
│   │   └── status.tsx          # Statut de la demande
│   ├── notifications.tsx
│   ├── transactions.tsx
│   └── settings.tsx
│
├── src/
│   ├── components/
│   │   ├── common/             # Button, Input, StarRating, EmptyState, WaniloLogo
│   │   └── trips/              # TripCard
│   ├── hooks/
│   │   ├── useAuthStore.ts     # Zustand auth store
│   │   ├── useTrips.ts         # Hook recherche trajets
│   │   └── useChat.ts          # Hook messagerie realtime
│   ├── services/               # Couche API Supabase
│   │   ├── supabase.ts         # Client Supabase
│   │   ├── authService.ts
│   │   ├── profileService.ts
│   │   ├── driverService.ts
│   │   ├── tripService.ts
│   │   ├── bookingService.ts
│   │   ├── paymentService.ts
│   │   ├── chatService.ts
│   │   ├── reviewService.ts
│   │   └── notificationService.ts
│   ├── types/index.ts          # Types TypeScript complets
│   ├── constants/index.ts      # Constantes app
│   ├── theme/index.ts          # Design system (couleurs, typo, spacing)
│   └── utils/index.ts          # Helpers
│
└── supabase/
    ├── migrations/             # SQL à exécuter dans Supabase
    └── functions/              # Edge Functions Deno
        ├── process-payment/    # Traitement paiement + escrow
        └── release-payment/    # Libération paiement conducteur
```

---

## Flux métier

### Réservation complète
1. Passager cherche un trajet → `search.tsx`
2. Consulte le détail → `trips/[id].tsx`
3. Réserve des places → `bookingService.createBooking`
4. Conducteur approuve → `bookings/[id].tsx`
5. Passager paie → `payment/[bookingId].tsx` → Edge Function `process-payment`
6. Montant conservé en escrow (statut `held`)
7. Conducteur et passager confirment le départ et l'arrivée
8. Edge Function `release-payment` verse le conducteur (moins commission)
9. Passager laisse un avis → `review/[bookingId].tsx`

### Devenir conducteur
1. `driver/apply.tsx` — upload pièce d'identité + selfie → Supabase Storage
2. Statut `pending` → `driver/status.tsx`
3. Admin valide dans dashboard Supabase → statut `approved`
4. `is_driver_verified = true` → accès aux fonctionnalités conducteur

### Messagerie temps réel
- `chatService.subscribeToMessages` → Supabase Realtime `postgres_changes`
- Cleanup automatique via `useEffect` return
- Marquage lu automatique à l'ouverture

---

## Variables d'environnement

```env
EXPO_PUBLIC_SUPABASE_URL=https://opvfglqchpabyotddtua.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_Ji5v9C0kL5wMh_nRM6cFBg_14jUI5ra
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your_key_here
```

Les clés sensibles (service role, secrets paiement) ne vont **jamais** côté client.
Elles sont injectées uniquement dans les Edge Functions via `supabase secrets set`.

---

## Prochaines étapes

- [ ] Intégration réelle API Flooz / MTN MoMo / Celtis Money dans `process-payment`
- [ ] Géocodage adresses (Google Maps Geocoding API)
- [ ] Carte interactive sur le détail trajet (react-native-maps)
- [ ] Push notifications (Expo Notifications + FCM/APNs)
- [ ] Interface admin web (validation conducteurs, gestion commission)
- [ ] Tests unitaires services (Jest)
