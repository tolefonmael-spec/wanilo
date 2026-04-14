import { supabase } from './supabase';
import { Profile, ProfileUpdate } from '@/types';
import { STORAGE_BUCKETS } from '@/constants';

// Upload via FormData — compatible Android/iOS avec URIs locales
async function uploadToStorage(bucket: string, fileName: string, localUri: string): Promise<string> {
  const fileExt = localUri.split('.').pop()?.toLowerCase() ?? 'jpg';
  const mimeType = fileExt === 'png' ? 'image/png' : 'image/jpeg';

  // FormData est la méthode la plus fiable sur React Native pour les fichiers locaux
  const formData = new FormData();
  formData.append('file', {
    uri: localUri,
    name: fileName,
    type: mimeType } as any);

  const { data: { session } } = await supabase.auth.getSession();
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

  const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${fileName}`;
  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${session?.access_token ?? anonKey}`,
      'apikey': anonKey,
      'x-upsert': 'true' },
    body: formData });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Upload échoué: ${errText}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
  return data.publicUrl;
}

export const profileService = {
  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) { console.warn('getProfile error:', error.message); return null; }
    return data as Profile | null;
  },

  async updateProfile(userId: string, updates: ProfileUpdate): Promise<Profile> {
    // Essayer d'abord le UPDATE direct (plus fiable)
    const { data, error } = await supabase
      .from('profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      // Fallback sur le RPC si le direct échoue
      const { data: rpcData, error: rpcError } = await supabase.rpc('update_own_profile', {
        p_user_id: userId,
        p_updates: updates });
      if (rpcError) throw rpcError;
      return rpcData as Profile;
    }
    return data as Profile;
  },

  async uploadAvatar(userId: string, localUri: string): Promise<string> {
    const fileName = `${userId}/avatar-${Date.now()}.jpg`;
    return uploadToStorage(STORAGE_BUCKETS.AVATARS, fileName, localUri);
  },

  async uploadIdDocument(userId: string, localUri: string): Promise<string> {
    const fileName = `${userId}/id-doc-${Date.now()}.jpg`;
    return uploadToStorage(STORAGE_BUCKETS.DRIVER_DOCUMENTS, fileName, localUri);
  },

  async getUserPublicProfile(userId: string): Promise<Partial<Profile> | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, first_name, last_name, avatar_url, average_rating, total_trips, is_driver_verified, role, created_at')
      .eq('id', userId).maybeSingle();
    if (error) return null;
    return data as Partial<Profile> | null;
  },

  isTrialActive(profile: Profile): boolean {
    if (!profile.trial_end_at) return false;
    return new Date(profile.trial_end_at) > new Date();
  },

  isProfileComplete(profile: Profile): boolean {
    return !!(
      profile.first_name && profile.last_name &&
      profile.phone && profile.gender && profile.date_of_birth
    );
  } };
