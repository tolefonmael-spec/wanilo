// ============================================================
// WANILO - Service demande conducteur v2
// ============================================================
import { supabase } from './supabase';
import { DriverApplication, VehicleType } from '@/types';
import { STORAGE_BUCKETS } from '@/constants';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface DriverApplicationData {
  idDocumentUri: string;
  selfieUri: string;
  vehicleType: VehicleType;
  vehiclePlate: string;
  vehicleDescription?: string;
}

export const driverService = {
  async submitApplication(userId: string, data: DriverApplicationData): Promise<DriverApplication> {
    const idDocUrl = await driverService._uploadFile(userId, data.idDocumentUri, STORAGE_BUCKETS.DRIVER_DOCUMENTS, 'id-document');
    const selfieUrl = await driverService._uploadFile(userId, data.selfieUri, STORAGE_BUCKETS.DRIVER_SELFIES, 'selfie');

    const { data: existing } = await supabase
      .from('driver_applications').select('id').eq('user_id', userId).maybeSingle();

    const payload = {
      id_document_url: idDocUrl,
      selfie_url: selfieUrl,
      vehicle_type: data.vehicleType,
      vehicle_plate: data.vehiclePlate.trim().toUpperCase(),
      vehicle_description: data.vehicleDescription ?? null,
      status: 'pending',
      rejection_reason: null,
      admin_message: null,
      reviewed_by: null,
      reviewed_at: null,
      updated_at: new Date().toISOString() };

    let result;
    if (existing) {
      const { data: d, error } = await supabase
        .from('driver_applications').update(payload).eq('user_id', userId).select().single();
      if (error) throw error;
      result = d;
    } else {
      const { data: d, error } = await supabase
        .from('driver_applications').insert({ user_id: userId, ...payload }).select().single();
      if (error) throw error;
      result = d;
    }

    await supabase.from('profiles')
      .update({ driver_application_status: 'pending' }).eq('id', userId);

    return result as DriverApplication;
  },

  async getApplication(userId: string): Promise<DriverApplication | null> {
    const { data } = await supabase
      .from('driver_applications').select('*').eq('user_id', userId).maybeSingle();
    return data as DriverApplication | null;
  },

  // ---- ADMIN — utilise les fonctions RPC SECURITY DEFINER ----
  async getAllApplications(): Promise<DriverApplication[]> {
    const { data, error } = await supabase
      .from('driver_applications')
      .select(`
        *,
        user:profiles!driver_applications_user_id_fkey(
          id, first_name, last_name, email, phone,
          avatar_url, id_document_url, occupation,
          address, city, gender, date_of_birth, place_of_birth,
          account_status, driver_application_status
        )
      `)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as DriverApplication[];
  },

  async approveApplication(applicationId: string, adminId: string): Promise<void> {
    const { error } = await supabase.rpc('admin_approve_driver', {
      p_application_id: applicationId,
      p_admin_id: adminId ?? null });
    if (error) throw error;
  },

  async rejectApplication(applicationId: string, adminId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('admin_reject_driver', {
      p_application_id: applicationId,
      p_admin_id: adminId ?? null,
      p_reason: reason });
    if (error) throw error;
  },

  async sendMessageToApplicant(applicationId: string, message: string): Promise<void> {
    const { error } = await supabase.rpc('admin_message_driver', {
      p_application_id: applicationId,
      p_message: message });
    if (error) throw error;
  },

  // Temps réel : s'abonner aux nouvelles demandes (admin)
  subscribeToAllApplications(onUpdate: (app: DriverApplication) => void): () => void {
    const channel: RealtimeChannel = supabase
      .channel('admin_driver_applications')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'driver_applications' },
        async (payload) => {
          // Refetch la demande complète avec le profil utilisateur
          if (payload.new && (payload.new as DriverApplication).id) {
            const { data } = await supabase
              .from('driver_applications')
              .select(`
                *,
                user:profiles!driver_applications_user_id_fkey(
                  id, first_name, last_name, email, phone,
                  avatar_url, id_document_url, occupation,
                  address, city, gender, date_of_birth, place_of_birth,
                  account_status, driver_application_status
                )
              `)
              .eq('id', (payload.new as DriverApplication).id)
              .single();
            if (data) onUpdate(data as DriverApplication);
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  },

  // Temps réel : utilisateur surveille sa propre demande
  subscribeToMyApplication(userId: string, onUpdate: (app: DriverApplication) => void): () => void {
    const channel: RealtimeChannel = supabase
      .channel(`my_application_${userId}_${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'driver_applications',
          filter: `user_id=eq.${userId}` },
        (payload) => { onUpdate(payload.new as DriverApplication); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  },

  async _uploadFile(userId: string, localUri: string, bucket: string, filePrefix: string): Promise<string> {
    const fileName = `${userId}/${filePrefix}-${Date.now()}.jpg`;
    const formData = new FormData();
    formData.append('file', { uri: localUri, name: fileName, type: 'image/jpeg' } as any);
    const { data: { session } } = await supabase.auth.getSession();
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
    const res = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${fileName}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session?.access_token ?? anonKey}`,
        'apikey': anonKey,
        'x-upsert': 'true' },
      body: formData });
    if (!res.ok) throw new Error(`Upload échoué: ${await res.text()}`);
    const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
    return data.publicUrl;
  } };
