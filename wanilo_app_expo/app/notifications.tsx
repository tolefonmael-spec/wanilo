import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { notificationService } from '@/services/notificationService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { AppNotification } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatRelative } from '@/utils';
import { EmptyState } from '@/components/common/EmptyState';

const NOTIF_ICONS: Record<string, { icon: string; color: string; bg: string }> = {
  booking_request:  { icon: 'car-outline',          color: '#D97706', bg: '#FFFBEB' },
  booking_approved: { icon: 'checkmark-circle',     color: '#059669', bg: '#ECFDF5' },
  booking_rejected: { icon: 'close-circle',         color: '#EF4444', bg: '#FEF2F2' },
  booking_cancelled:{ icon: 'close-circle-outline', color: '#6B7280', bg: '#F3F4F6' },
  new_message:      { icon: 'chatbubble-outline',   color: '#2B2FDE', bg: '#EEF0FF' },
  payment_received: { icon: 'wallet-outline',       color: '#059669', bg: '#ECFDF5' },
  driver_validated: { icon: 'shield-checkmark',     color: '#2B2FDE', bg: '#EEF0FF' },
  driver_rejected:  { icon: 'shield-outline',       color: '#EF4444', bg: '#FEF2F2' },
  trip_started:     { icon: 'navigate-outline',     color: '#2B2FDE', bg: '#EEF0FF' },
  trip_completed:   { icon: 'flag-outline',         color: '#059669', bg: '#ECFDF5' },
  review_received:  { icon: 'star-outline',         color: '#D97706', bg: '#FFFBEB' } };

// Détermine vers quel écran rediriger selon le type de notif
function getDestination(notif: AppNotification): string | null {
  const data = notif.data as any;
  switch (notif.type) {
    case 'booking_request':
      // Conducteur → écran de gestion des réservations
      return '/driver/bookings';
    case 'booking_approved':
      // Passager → écran de paiement
      return data?.screen ?? (data?.booking_id ? `/payment/${data.booking_id}` : null);
    case 'booking_rejected':
    case 'booking_cancelled':
      return data?.booking_id ? `/bookings/${data.booking_id}` : null;
    case 'new_message':
      return data?.conversation_id ? `/messages/${data.conversation_id}` : null;
    case 'driver_validated':
    case 'driver_rejected':
      return '/driver/status';
    case 'payment_received':
      return data?.booking_id ? `/bookings/${data.booking_id}` : null;
    default:
      return data?.screen ?? null;
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    if (!profile) return;
    try { setNotifications(await notificationService.getNotifications(profile.id)); }
    catch { /* silent */ }
  };

  useEffect(() => { load(); }, [profile?.id]);

  const handlePress = async (n: AppNotification) => {
    if (!n.is_read) {
      await notificationService.markAsRead(n.id);
      setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, is_read: true } : x));
    }
    const dest = getDestination(n);
    if (dest) router.push(dest as any);
  };

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Notifications</Text>
        {unreadCount > 0 && (
          <TouchableOpacity onPress={() => profile && notificationService.markAllAsRead(profile.id).then(load)}>
            <Text style={s.markAll}>Tout lire</Text>
          </TouchableOpacity>
        )}
      </View>

      {unreadCount > 0 && (
        <View style={s.unreadBanner}>
          <Text style={s.unreadText}>{unreadCount} non lue{unreadCount > 1 ? 's' : ''}</Text>
        </View>
      )}

      <FlatList
        data={notifications}
        keyExtractor={item => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        contentContainerStyle={{ flexGrow: 1 }}
        renderItem={({ item }) => {
          const cfg = NOTIF_ICONS[item.type] ?? NOTIF_ICONS.new_message;
          const dest = getDestination(item);
          return (
            <TouchableOpacity
              style={[s.row, !item.is_read && s.rowUnread]}
              onPress={() => handlePress(item)}
              activeOpacity={0.7}>
              <View style={[s.iconBox, { backgroundColor: cfg.bg }]}>
                <Ionicons name={cfg.icon as any} size={20} color={cfg.color} />
              </View>
              <View style={s.rowContent}>
                <View style={s.titleRow}>
                  <Text style={s.notifTitle}>{item.title}</Text>
                  {!item.is_read && <View style={s.dot} />}
                </View>
                <Text style={s.notifBody}>{item.body}</Text>
                <View style={s.footer}>
                  <Text style={s.notifTime}>{formatRelative(item.created_at)}</Text>
                  {dest && (
                    <Text style={s.tapHint}>Appuyer pour voir →</Text>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: Colors.border }} />}
        ListEmptyComponent={
          <EmptyState
            icon="notifications-outline"
            title="Aucune notification"
            description="Vos notifications apparaîtront ici"
          />
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  header: {
    flexDirection: 'row', alignItems: 'center', 
    paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base,
    borderBottomWidth: 1, borderBottomColor: Colors.border },
  title: { flex: 1, fontSize: Typography.fontSize.xl, fontWeight: '700', color: Colors.textPrimary },
  markAll: { fontSize: Typography.fontSize.sm, color: Colors.primary, fontWeight: '600' },
  unreadBanner: {
    backgroundColor: '#EEF0FF', paddingHorizontal: Spacing.xl, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: Colors.border },
  unreadText: { fontSize: 12, color: Colors.primary, fontWeight: '600' },
  row: {
    flexDirection: 'row', padding: Spacing.base,
    alignItems: 'flex-start' },
  rowUnread: { backgroundColor: '#F8F9FF' },
  iconBox: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  rowContent: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  notifTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary },
  notifBody: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  notifTime: { fontSize: 11, color: Colors.gray400 },
  tapHint: { fontSize: 11, color: Colors.primary, fontWeight: '600' } });
