// ============================================================
// WANILO - Constantes applicatives
// ============================================================

export const APP_NAME = 'Wanilo';
export const APP_VERSION = '1.0.0';

// Trial
export const TRIAL_DURATION_DAYS = 14;

// Pagination
export const PAGE_SIZE = 20;

// Booking / Trip
export const MEETING_TIME_MAX_MINUTES = 20;
export const SEATS_MAX = 8;

// Commission default (modifiable en BDD)
export const DEFAULT_PLATFORM_COMMISSION_PERCENT = 10;

// Storage bucket names
export const STORAGE_BUCKETS = {
  AVATARS: 'avatars',
  DRIVER_DOCUMENTS: 'driver-documents',
  DRIVER_SELFIES: 'driver-selfies',
  CHAT_MEDIA: 'chat-media' } as const;

// Supabase Realtime channels
export const REALTIME_CHANNELS = {
  MESSAGES: (conversationId: string) => `messages:${conversationId}`,
  TRIP_STATUS: (tripId: string) => `trip:${tripId}`,
  BOOKING_STATUS: (bookingId: string) => `booking:${bookingId}`,
  NOTIFICATIONS: (userId: string) => `notifications:${userId}` } as const;

// Route paths (Expo Router)
export const ROUTES = {
  // Auth
  SPLASH: '/',
  ONBOARDING: '/onboarding',
  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  FORGOT_PASSWORD: '/auth/forgot-password',
  COMPLETE_PROFILE: '/auth/complete-profile',

  // Passenger tabs
  HOME: '/(tabs)/home',
  SEARCH: '/(tabs)/search',
  BOOKINGS: '/(tabs)/bookings',
  MESSAGES: '/(tabs)/messages',
  PROFILE: '/(tabs)/profile',

  // Driver tabs
  DRIVER_TRIPS: '/(driver)/trips',
  DRIVER_CREATE_TRIP: '/(driver)/create-trip',

  // Shared screens
  TRIP_DETAIL: (id: string) => `/trips/${id}`,
  BOOKING_DETAIL: (id: string) => `/bookings/${id}`,
  CONVERSATION: (id: string) => `/messages/${id}`,
  USER_PROFILE: (id: string) => `/users/${id}`,
  PAYMENT: (bookingId: string) => `/payment/${bookingId}`,
  REVIEW: (bookingId: string) => `/review/${bookingId}`,

  // Driver application
  BECOME_DRIVER: '/driver/apply',
  DRIVER_STATUS: '/driver/status',

  // Settings
  SETTINGS: '/settings',
  NOTIFICATIONS: '/notifications',
  TRANSACTION_HISTORY: '/transactions' } as const;

// Numéro de paiement officiel Wanilo
export const WANILO_PAYMENT = {
  MTN_MOMO:    '2290150082388',
  MOOV_MONEY:  '2290150082388',
  CELTIS_CASH: '2290150082388',
  DISPLAY:     '+229 01 50 08 23 88',
} as const;

// Payment providers
export const PAYMENT_PROVIDERS = [
  {
    id: 'mtn_momo' as const,
    name: 'MTN MoMo',
    shortName: 'MTN',
    color: '#FFC107',
    bgColor: '#FFFBEB',
    textColor: '#92400E',
    ussd: '*880#',
    number: '2290150082388',
    desc: 'MTN Mobile Money',
  },
  {
    id: 'moov_money' as const,
    name: 'Moov Money',
    shortName: 'Moov',
    color: '#0052CC',
    bgColor: '#EFF6FF',
    textColor: '#1E40AF',
    ussd: '*155#',
    number: '2290150082388',
    desc: 'Moov Africa Bénin',
  },
  {
    id: 'celtis_cash' as const,
    name: 'Celtis Cash',
    shortName: 'Celtis',
    color: '#7C3AED',
    bgColor: '#F5F3FF',
    textColor: '#5B21B6',
    ussd: '*125#',
    number: '2290150082388',
    desc: 'Celtis Telecom Bénin',
  },
] as const;
