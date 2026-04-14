import { supabase } from './supabase';
import { Booking, BookingStatus } from '@/types';

export const bookingService = {
  async createBooking(
    passengerId: string,
    tripId: string,
    seatsBooked: number
  ): Promise<Booking> {
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .select('available_seats, booked_seats, price_per_seat, status, driver_id')
      .eq('id', tripId)
      .single();

    if (tripError) throw tripError;
    if (!trip) throw new Error('Trajet introuvable');
    if (trip.status !== 'scheduled') throw new Error('Ce trajet nest plus disponible');
    if (trip.available_seats - trip.booked_seats < seatsBooked) {
      throw new Error('Places insuffisantes pour ce trajet');
    }

    // Vérifier si déjà réservé
    const { data: existing } = await supabase
      .from('bookings')
      .select('id')
      .eq('trip_id', tripId)
      .eq('passenger_id', passengerId)
      .not('status', 'in', '("rejected","cancelled")')
      .maybeSingle();

    if (existing) {
      throw new Error('Vous avez déjà une réservation en cours sur ce trajet.');
    }

    const totalPrice = trip.price_per_seat * seatsBooked;

    const { data, error } = await supabase
      .from('bookings')
      .insert({
        trip_id: tripId,
        passenger_id: passengerId,
        seats_booked: seatsBooked,
        total_price: totalPrice,
        status: 'pending',
        passenger_departure_confirmed: false,
        passenger_arrival_confirmed: false })
      .select('*, trip:trips(*), passenger:profiles!bookings_passenger_id_fkey(*)')
      .single();

    if (error) throw error;

    const booking = data as Booking;

    // Incrémenter les places — UPDATE direct sans RPC
    await supabase
      .from('trips')
      .update({ booked_seats: trip.booked_seats + seatsBooked })
      .eq('id', tripId);

    // Notifier le conducteur
    const passenger = booking.passenger as any;
    const passengerName = passenger
      ? `${passenger.first_name} ${passenger.last_name}`
      : 'Un passager';

    await supabase.from('notifications').insert({
      user_id: trip.driver_id,
      type: 'booking_request',
      title: 'Nouvelle demande de réservation',
      body: `${passengerName} souhaite réserver ${seatsBooked} place(s) sur votre trajet.`,
      data: { booking_id: booking.id, trip_id: tripId, screen: `/bookings/${booking.id}` },
      is_read: false });

    return booking;
  },

  async getBooking(bookingId: string): Promise<Booking> {
    const { data, error } = await supabase
      .from('bookings')
      .select('*, trip:trips(*, driver:profiles!trips_driver_id_fkey(*)), passenger:profiles!bookings_passenger_id_fkey(*)')
      .eq('id', bookingId)
      .single();
    if (error) throw error;
    return data as Booking;
  },

  async getPassengerBookings(passengerId: string): Promise<Booking[]> {
    const { data, error } = await supabase
      .from('bookings')
      .select('*, trip:trips(*, driver:profiles!trips_driver_id_fkey(id, first_name, last_name, avatar_url, average_rating))')
      .eq('passenger_id', passengerId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as Booking[];
  },

  async getDriverTripBookings(tripId: string): Promise<Booking[]> {
    const { data, error } = await supabase
      .from('bookings')
      .select('*, passenger:profiles!bookings_passenger_id_fkey(*)')
      .eq('trip_id', tripId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data as Booking[];
  },

  async updateBookingStatus(
    bookingId: string,
    status: BookingStatus,
    cancellationReason?: string
  ): Promise<Booking> {
    const updates: any = { status, updated_at: new Date().toISOString() };
    if (cancellationReason) updates.cancellation_reason = cancellationReason;

    const { data, error } = await supabase
      .from('bookings')
      .update(updates)
      .eq('id', bookingId)
      .select('*, trip:trips(*), passenger:profiles!bookings_passenger_id_fkey(*)')
      .single();

    if (error) throw error;
    const booking = data as Booking;

    // Notifier le passager
    if (status === 'approved') {
      await supabase.from('notifications').insert({
        user_id: booking.passenger_id,
        type: 'booking_approved',
        title: 'Reservation approuvee !',
        body: 'Votre reservation a ete acceptee. Procedez au paiement pour confirmer votre place.',
        data: { booking_id: bookingId, screen: `/payment/${bookingId}` },
        is_read: false });
    } else if (status === 'rejected') {
      await supabase.from('notifications').insert({
        user_id: booking.passenger_id,
        type: 'booking_rejected',
        title: 'Reservation refusee',
        body: 'Le conducteur na pas pu accepter votre demande.',
        data: { booking_id: bookingId },
        is_read: false });
    } else if (status === 'cancelled') {
      // Décrémenter les places — UPDATE direct sans RPC
      const { data: tripData } = await supabase
        .from('trips')
        .select('booked_seats')
        .eq('id', booking.trip_id)
        .single();

      if (tripData) {
        await supabase
          .from('trips')
          .update({ booked_seats: Math.max(0, tripData.booked_seats - booking.seats_booked) })
          .eq('id', booking.trip_id);
      }
    }

    return booking;
  },

  async confirmPassengerDeparture(bookingId: string): Promise<void> {
    const { error } = await supabase
      .from('bookings')
      .update({ passenger_departure_confirmed: true })
      .eq('id', bookingId);
    if (error) throw error;
  },

  async confirmPassengerArrival(bookingId: string): Promise<void> {
    const { error } = await supabase
      .from('bookings')
      .update({ passenger_arrival_confirmed: true, status: 'completed' })
      .eq('id', bookingId);
    if (error) throw error;
  } };
