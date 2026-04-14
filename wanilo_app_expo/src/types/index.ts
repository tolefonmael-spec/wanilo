// ============================================================
// WANILO - Types TypeScript complets v3
// ============================================================

export type UserRole = 'passenger' | 'driver' | 'manager' | 'admin';
export type Gender = 'male' | 'female' | 'other';
export type AccountStatus = 'pending_validation' | 'active' | 'suspended';
export type DriverApplicationStatus = 'pending' | 'approved' | 'rejected';
export type VehicleType = 'moto' | 'voiture' | 'camionnette' | 'autre';
export type MessageType = 'text' | 'image' | 'audio';

export type TripStatus =
  | 'scheduled' | 'cancelled' | 'driver_departed'
  | 'in_progress' | 'driver_arrived' | 'completed';

export type BookingStatus =
  | 'pending' | 'approved' | 'rejected' | 'cancelled'
  | 'confirmed' | 'in_progress' | 'completed';

export type PaymentStatus =
  | 'pending' | 'processing' | 'held' | 'released' | 'refunded' | 'failed';

export type PaymentProvider = 'mtn_momo' | 'moov_money' | 'celtis_cash';

export type NotificationType =
  | 'booking_request' | 'booking_approved' | 'booking_rejected'
  | 'booking_cancelled' | 'new_message' | 'trip_started' | 'trip_arrived'
  | 'trip_completed' | 'driver_validated' | 'driver_rejected'
  | 'payment_received' | 'review_received';

export interface Profile {
  id: string; email: string; role: UserRole;
  account_status: AccountStatus;
  first_name: string; last_name: string;
  phone: string | null; gender: Gender | null;
  date_of_birth: string | null; place_of_birth: string | null;
  address: string | null; city: string | null; country: string | null;
  occupation: string | null; avatar_url: string | null;
  id_document_url: string | null;
  is_driver_verified: boolean;
  driver_application_status: DriverApplicationStatus | null;
  trial_start_at: string | null; trial_end_at: string | null;
  average_rating: number; total_trips: number;
  is_active: boolean; created_at: string; updated_at: string;
}

export interface ProfileUpdate {
  first_name?: string; last_name?: string; phone?: string;
  gender?: Gender; date_of_birth?: string; place_of_birth?: string;
  address?: string; city?: string; country?: string; occupation?: string;
  avatar_url?: string; id_document_url?: string; account_status?: AccountStatus;
}

export interface DriverApplication {
  id: string; user_id: string; user?: Profile;
  id_document_url: string; selfie_url: string;
  vehicle_type: VehicleType | null; vehicle_plate: string | null;
  vehicle_description: string | null; admin_message: string | null;
  status: DriverApplicationStatus; rejection_reason: string | null;
  reviewed_by: string | null; reviewed_at: string | null;
  created_at: string; updated_at: string;
}

export interface Trip {
  id: string; driver_id: string; driver?: Profile;
  origin_address: string; origin_lat: number; origin_lng: number;
  destination_address: string; destination_lat: number; destination_lng: number;
  meeting_point: string; meeting_point_lat: number | null; meeting_point_lng: number | null;
  departure_time: string; estimated_arrival_time: string | null;
  available_seats: number; booked_seats: number;
  price_per_seat: number; currency: string; status: TripStatus;
  description: string | null;
  driver_departure_confirmed_at: string | null;
  passenger_departure_confirmed_at: string | null;
  driver_arrival_confirmed_at: string | null;
  passenger_arrival_confirmed_at: string | null;
  completed_at: string | null; created_at: string; updated_at: string;
}

export interface TripCreate {
  origin_address: string; origin_lat: number; origin_lng: number;
  destination_address: string; destination_lat: number; destination_lng: number;
  meeting_point: string; meeting_point_lat?: number; meeting_point_lng?: number;
  departure_time: string; estimated_arrival_time?: string;
  available_seats: number; price_per_seat: number; description?: string;
}

export interface TripSearchParams {
  origin?: string; destination?: string;
  date?: string; seats_needed?: number;
}

export interface Booking {
  id: string; trip_id: string; trip?: Trip;
  passenger_id: string; passenger?: Profile;
  seats_booked: number; total_price: number; status: BookingStatus;
  passenger_departure_confirmed: boolean; passenger_arrival_confirmed: boolean;
  payment_id: string | null; cancellation_reason: string | null;
  created_at: string; updated_at: string;
}

export interface Payment {
  id: string; booking_id: string; passenger_id: string; driver_id: string;
  amount: number; platform_fee: number; driver_payout: number;
  currency: string; provider: PaymentProvider;
  provider_transaction_id: string | null; status: PaymentStatus;
  tip_amount?: number;
  tip_status?: string;
  phone_number: string; held_at: string | null; released_at: string | null;
  refunded_at: string | null; created_at: string; updated_at: string;
}

export interface PaymentCreate { booking_id: string; provider: PaymentProvider; phone_number: string; }

export interface Conversation {
  id: string; trip_id: string | null; booking_id: string | null; created_at: string;
  last_message?: Message; other_participant?: Profile; unread_count?: number;
}

export interface ConversationParticipant {
  id: string; conversation_id: string; user_id: string;
  last_read_at: string | null; created_at: string;
}

export interface Message {
  id: string; conversation_id: string; sender_id: string; sender?: Profile;
  content: string; message_type: MessageType; media_url: string | null;
  is_read: boolean; created_at: string;
}

export interface MessageCreate {
  conversation_id: string; content: string;
  message_type?: MessageType; media_url?: string;
}

export interface Review {
  id: string; trip_id: string; booking_id: string;
  reviewer_id: string; reviewer?: Profile; reviewed_id: string;
  rating: number; comment: string | null; created_at: string;
}

export interface ReviewCreate {
  trip_id: string; booking_id: string; reviewed_id: string;
  rating: number; comment?: string;
}

export interface AppNotification {
  id: string; user_id: string; type: NotificationType;
  title: string; body: string; data: Record<string, unknown> | null;
  is_read: boolean; created_at: string;
}

export interface AppSettings {
  id: string; platform_commission_percent: number;
  trial_duration_days: number; max_meeting_time_minutes: number;
  updated_by: string | null; updated_at: string;
}

export interface AuthState {
  user: import('@supabase/supabase-js').User | null;
  profile: Profile | null; isLoading: boolean; isInitialized: boolean;
}

export interface ApiResponse<T> { data: T | null; error: string | null; }
export interface LoadingState { isLoading: boolean; error: string | null; }
export interface PaginatedResponse<T> { data: T[]; count: number; page: number; hasMore: boolean; }
