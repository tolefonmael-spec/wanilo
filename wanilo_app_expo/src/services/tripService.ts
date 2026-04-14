import { supabase } from './supabase';
import { Trip, TripCreate, TripSearchParams, TripStatus } from '@/types';
import { PAGE_SIZE } from '@/constants';

export const tripService = {
  async createTrip(driverId: string, tripData: TripCreate): Promise<Trip> {
    const { data, error } = await supabase
      .from('trips')
      .insert({
        driver_id: driverId,
        ...tripData,
        booked_seats: 0,
        status: 'scheduled',
        currency: 'XOF' })
      .select('*, driver:profiles!trips_driver_id_fkey(*)')
      .single();
    if (error) throw error;
    return data as Trip;
  },

  async searchTrips(params: TripSearchParams, page = 0): Promise<Trip[]> {
    let query = supabase
      .from('trips')
      .select(`
        *,
        driver:profiles!trips_driver_id_fkey(
          id, first_name, last_name, avatar_url,
          average_rating, is_driver_verified, phone
        )
      `)
      .eq('status', 'scheduled')
      .gt('available_seats', 0)
      .order('departure_time', { ascending: true })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    // Filtre texte sur origine — cherche chaque mot séparément
    if (params.origin && params.origin.trim().length > 0) {
      // Prendre le premier mot significatif (>2 chars)
      const words = params.origin.trim().split(/[\s,]+/).filter(w => w.length > 2);
      if (words.length > 0) {
        query = query.ilike('origin_address', `%${words[0]}%`);
      }
    }

    // Filtre texte sur destination
    if (params.destination && params.destination.trim().length > 0) {
      const words = params.destination.trim().split(/[\s,]+/).filter(w => w.length > 2);
      if (words.length > 0) {
        query = query.ilike('destination_address', `%${words[0]}%`);
      }
    }

    // Filtre date — parser JJ/MM/AAAA
    if (params.date) {
      const parts = params.date.split('/');
      if (parts.length === 3) {
        const dateObj = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        if (!isNaN(dateObj.getTime())) {
          const start = new Date(dateObj);
          start.setHours(0, 0, 0, 0);
          const end = new Date(dateObj);
          end.setHours(23, 59, 59, 999);
          query = query
            .gte('departure_time', start.toISOString())
            .lte('departure_time', end.toISOString());
        }
      }
    }

    // Filtre places disponibles
    if (params.seats_needed && params.seats_needed > 0) {
      query = query.gte('available_seats', params.seats_needed);
    }

    const { data, error } = await query;
    if (error) {
      console.warn('[tripService] searchTrips error:', error.message);
      throw error;
    }
    return (data ?? []) as Trip[];
  },

  // Charge TOUS les trajets sans filtre de date
  async getAllAvailableTrips(page = 0): Promise<Trip[]> {
    const { data, error } = await supabase
      .from('trips')
      .select(`
        *,
        driver:profiles!trips_driver_id_fkey(
          id, first_name, last_name, avatar_url,
          average_rating, is_driver_verified, phone
        )
      `)
      .eq('status', 'scheduled')
      .gt('available_seats', 0)
      .order('departure_time', { ascending: true })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    if (error) {
      console.warn('[tripService] getAllAvailableTrips error:', error.message);
      throw error;
    }
    return (data ?? []) as Trip[];
  },

  async getTripById(tripId: string): Promise<Trip> {
    const { data, error } = await supabase
      .from('trips')
      .select('*, driver:profiles!trips_driver_id_fkey(*)')
      .eq('id', tripId)
      .single();
    if (error) throw error;
    return data as Trip;
  },

  async getDriverTrips(driverId: string): Promise<Trip[]> {
    const { data, error } = await supabase
      .from('trips')
      .select('*')
      .eq('driver_id', driverId)
      .order('departure_time', { ascending: false });
    if (error) throw error;
    return data as Trip[];
  },

  async updateTripStatus(tripId: string, status: TripStatus, extra?: Partial<Trip>): Promise<Trip> {
    const updates: any = { status, updated_at: new Date().toISOString(), ...extra };
    if (status === 'in_progress') updates.driver_departure_confirmed_at = new Date().toISOString();
    if (status === 'completed') updates.completed_at = new Date().toISOString();
    const { data, error } = await supabase.from('trips').update(updates).eq('id', tripId).select().single();
    if (error) throw error;
    return data as Trip;
  },

  async confirmDeparture(tripId: string, role: 'driver' | 'passenger'): Promise<void> {
    const field = role === 'driver' ? 'driver_departure_confirmed_at' : 'passenger_departure_confirmed_at';
    await supabase.from('trips').update({ [field]: new Date().toISOString() }).eq('id', tripId);
    const { data: trip } = await supabase.from('trips')
      .select('driver_departure_confirmed_at, passenger_departure_confirmed_at')
      .eq('id', tripId).single();
    if (trip?.driver_departure_confirmed_at && trip?.passenger_departure_confirmed_at) {
      await supabase.from('trips').update({ status: 'in_progress' }).eq('id', tripId);
    }
  },

  async confirmArrival(tripId: string, role: 'driver' | 'passenger'): Promise<void> {
    const field = role === 'driver' ? 'driver_arrival_confirmed_at' : 'passenger_arrival_confirmed_at'
    await supabase.from('trips').update({ [field]: new Date().toISOString() }).eq('id', tripId);
    const { data: trip } = await supabase.from('trips')
      .select('driver_arrival_confirmed_at, passenger_arrival_confirmed_at')
      .eq('id', tripId).single();
    if (trip?.driver_arrival_confirmed_at && trip?.passenger_arrival_confirmed_at) {
      await supabase.from('trips').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', tripId);
    }
  },

  async cancelTrip(tripId: string): Promise<void> {
    const { error } = await supabase.from('trips')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', tripId);
    if (error) throw error;
  } };
