import { supabase } from './supabase';
import { Profile } from '@/types';
import { TRIAL_DURATION_DAYS } from '@/constants';
import { addDays } from 'date-fns';

export interface RegisterData {
  email: string; password: string;
  first_name: string; last_name: string;
  phone?: string; intended_role?: string;
}

export const authService = {
  async register(data: RegisterData) {
    const trialStart = new Date();
    const trialEnd = addDays(trialStart, TRIAL_DURATION_DAYS);

    const { data: authData, error: signUpError } = await supabase.auth.signUp({
      email: data.email, password: data.password,
      options: { data: { first_name: data.first_name, last_name: data.last_name } } });
    if (signUpError) throw signUpError;
    if (!authData.user) throw new Error('Erreur lors de la création du compte');

    const { error: profileError } = await supabase.from('profiles').upsert({
      id: authData.user.id, email: data.email,
      first_name: data.first_name, last_name: data.last_name,
      phone: data.phone ?? null, role: 'passenger',
      trial_start_at: trialStart.toISOString(), trial_end_at: trialEnd.toISOString(),
      is_driver_verified: false, average_rating: 0, total_trips: 0, is_active: true }, { onConflict: 'id' });

    if (profileError) console.warn('Profile creation error:', profileError.message);
    return authData;
  },

  async login(data: { email: string; password: string }) {
    const { data: authData, error } = await supabase.auth.signInWithPassword({ email: data.email, password: data.password });
    if (error) throw error;
    return authData;
  },

  async logout() { const { error } = await supabase.auth.signOut(); if (error) throw error; },

  async resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: 'wanilo://auth/reset-password' });
    if (error) throw error;
  },

  async getSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  async getProfile(userId: string): Promise<Profile | null> {
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    return data as Profile | null;
  },

  onAuthStateChange(callback: (event: string, session: unknown) => void) {
    return supabase.auth.onAuthStateChange(callback);
  } };
