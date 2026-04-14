// ============================================================
// WANILO - Service notifications (compatible Expo Go SDK 54)
// Les push notifications distantes nécessitent un dev build
// Les notifs locales et in-app fonctionnent dans Expo Go
// ============================================================
import { supabase } from './supabase';
import { AppNotification, NotificationType } from '@/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

// Import conditionnel pour éviter le crash dans Expo Go
let Notifications: any = null;
try {
  Notifications = require('expo-notifications');
  // Configurer seulement si disponible
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: false,
      shouldSetBadge: false }) });
} catch {
  // expo-notifications non disponible en Expo Go SDK 53+
}

export const notificationService = {
  async registerPushToken(userId: string): Promise<void> {
    // Désactivé en Expo Go — nécessite un dev build
    if (!Notifications) return;
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') return;
      // Push token uniquement en production
    } catch {
      // Silent fail
    }
  },

  async getNotifications(userId: string): Promise<AppNotification[]> {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return data as AppNotification[];
  },

  async markAsRead(notificationId: string): Promise<void> {
    await supabase.from('notifications').update({ is_read: true }).eq('id', notificationId);
  },

  async markAllAsRead(userId: string): Promise<void> {
    await supabase.from('notifications').update({ is_read: true })
      .eq('user_id', userId).eq('is_read', false);
  },

  async getUnreadCount(userId: string): Promise<number> {
    const { count } = await supabase.from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('is_read', false);
    return count ?? 0;
  },

  async createNotification(
    userId: string, type: NotificationType,
    title: string, body: string, data?: Record<string, unknown>
  ): Promise<void> {
    await supabase.from('notifications').insert({
      user_id: userId, type, title, body,
      data: data ?? null, is_read: false });
  },

  subscribeToNotifications(
    userId: string,
    onNotification: (notification: AppNotification) => void
  ): () => void {
    const channel: RealtimeChannel = supabase
      .channel(`notifications_${userId}_${Date.now()}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public',
        table: 'notifications', filter: `user_id=eq.${userId}` }, (payload) => {
        onNotification(payload.new as AppNotification);
        // Notif locale si disponible
        if (Notifications) {
          Notifications.scheduleNotificationAsync({
            content: { title: payload.new.title, body: payload.new.body, data: payload.new.data ?? {} },
            trigger: null }).catch(() => {});
        }
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  } };
