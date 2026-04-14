import { create } from 'zustand';
import { User } from '@supabase/supabase-js';
import { Profile } from '@/types';
import { profileService } from '@/services/profileService';
import { supabase } from '@/services/supabase';
import { addDays } from 'date-fns';
import { TRIAL_DURATION_DAYS } from '@/constants';

interface AuthStore {
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  isInitialized: boolean;
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    email: string; password: string;
    first_name: string; last_name: string;
    phone?: string; intended_role?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => void;
}

// Utilise la fonction RPC pour créer/récupérer le profil (bypass RLS)
async function ensureProfile(user: User): Promise<Profile | null> {
  // D'abord essayer de lire le profil existant
  let profile = await profileService.getProfile(user.id);

  if (!profile) {
    // Créer via RPC SECURITY DEFINER
    const trialStart = new Date();
    const trialEnd = addDays(trialStart, TRIAL_DURATION_DAYS);
    const meta = user.user_metadata ?? {};

    const { data, error } = await supabase.rpc('upsert_own_profile', {
      p_user_id: user.id,
      p_email: user.email ?? '',
      p_first_name: meta.first_name ?? '',
      p_last_name: meta.last_name ?? '',
      p_phone: meta.phone ?? null,
      p_role: 'passenger',
      p_account_status: 'pending_validation',
      p_trial_start: trialStart.toISOString(),
      p_trial_end: trialEnd.toISOString() });

    if (error) {
      console.warn('upsert_own_profile error:', error.message);
      // Fallback : essayer l'INSERT direct
      await supabase.from('profiles').upsert({
        id: user.id,
        email: user.email ?? '',
        first_name: meta.first_name ?? '',
        last_name: meta.last_name ?? '',
        role: 'passenger',
        account_status: 'pending_validation',
        trial_start_at: trialStart.toISOString(),
        trial_end_at: trialEnd.toISOString(),
        is_driver_verified: false,
        average_rating: 0,
        total_trips: 0,
        is_active: true }, { onConflict: 'id' });
    } else {
      profile = data as Profile;
    }

    if (!profile) {
      profile = await profileService.getProfile(user.id);
    }
  }

  return profile;
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: null,
  profile: null,
  isLoading: false,
  isInitialized: false,

  initialize: async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const profile = await ensureProfile(session.user);
        set({ user: session.user, profile, isInitialized: true });
      } else {
        set({ isInitialized: true });
      }
    } catch (e) {
      console.warn('initialize error:', e);
      set({ isInitialized: true });
    }

    // Auth state changes
    supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        const profile = await ensureProfile(session.user);
        set({ user: session.user, profile });
      } else if (event === 'SIGNED_OUT') {
        set({ user: null, profile: null });
      } else if (event === 'TOKEN_REFRESHED' && session?.user) {
        set({ user: session.user });
      }
    });

    // Realtime : écouter les mises à jour du profil (validation admin)
    const currentState = get();
    if (currentState.user) {
      const channel = supabase
        .channel(`profile_rt_${currentState.user.id}`)
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${currentState.user.id}` }, async () => {
          const updated = await profileService.getProfile(currentState.user!.id);
          if (updated) set({ profile: updated });
        })
        .subscribe();
    }
  },

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (data.user) {
        const profile = await ensureProfile(data.user);
        set({ user: data.user, profile });
      }
    } finally {
      set({ isLoading: false });
    }
  },

  register: async (data) => {
    set({ isLoading: true });
    try {
      const trialStart = new Date();
      const trialEnd = addDays(trialStart, TRIAL_DURATION_DAYS);

      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: { data: { first_name: data.first_name, last_name: data.last_name } } });

      if (signUpError) throw signUpError;
      if (!authData.user) throw new Error('Erreur lors de la création du compte');

      // Créer le profil via RPC (bypass RLS)
      const { data: profileData, error: rpcError } = await supabase.rpc('upsert_own_profile', {
        p_user_id: authData.user.id,
        p_email: data.email,
        p_first_name: data.first_name,
        p_last_name: data.last_name,
        p_phone: data.phone ?? null,
        p_role: 'passenger',
        p_account_status: 'pending_validation',
        p_trial_start: trialStart.toISOString(),
        p_trial_end: trialEnd.toISOString() });

      if (rpcError) {
        console.warn('RPC upsert error:', rpcError.message);
        // Fallback direct insert
        await supabase.from('profiles').upsert({
          id: authData.user.id,
          email: data.email,
          first_name: data.first_name,
          last_name: data.last_name,
          phone: data.phone ?? null,
          role: 'passenger',
          account_status: 'pending_validation',
          trial_start_at: trialStart.toISOString(),
          trial_end_at: trialEnd.toISOString(),
          is_driver_verified: false,
          average_rating: 0,
          total_trips: 0,
          is_active: true }, { onConflict: 'id' });
      }

      const profile = profileData ?? await profileService.getProfile(authData.user.id);
      set({ user: authData.user, profile: profile as Profile | null });
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.warn('logout error:', e);
    } finally {
      set({ user: null, profile: null });
    }
  },

  refreshProfile: async () => {
    const { user } = get();
    if (!user) return;
    const profile = await profileService.getProfile(user.id);
    set({ profile });
  },

  updateProfile: (updates) => {
    set((state) => ({
      profile: state.profile ? { ...state.profile, ...updates } : null }));
  } }));
