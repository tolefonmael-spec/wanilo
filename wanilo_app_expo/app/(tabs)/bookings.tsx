import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { bookingService } from '@/services/bookingService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatDateTime, formatPrice } from '@/utils';

const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  pending:     { label: 'En attente',  color: '#D97706', bg: '#FFFBEB' },
  approved:    { label: 'Approuvée',   color: '#2B2FDE', bg: '#EEF0FF' },
  rejected:    { label: 'Refusée',     color: '#EF4444', bg: '#FEF2F2' },
  cancelled:   { label: 'Annulée',     color: '#6B7280', bg: '#F3F4F6' },
  confirmed:   { label: 'Confirmée',   color: '#2B2FDE', bg: '#EEF0FF' },
  in_progress: { label: 'En cours',    color: '#10B981', bg: '#ECFDF5' },
  completed:   { label: 'Terminée',    color: '#6B7280', bg: '#F3F4F6' },
};

export default function BookingsScreen() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    if (!profile) return;
    try {
      const data = await bookingService.getPassengerBookings(profile.id);
      setBookings(data ?? []);
    } catch {}
    finally { setLoading(false); }
  };

  useFocusEffect(useCallback(() => { load(); }, [profile?.id]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  if (loading) return (
    <View style={s.center}><ActivityIndicator color={Colors.primary} size="large" /></View>
  );

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Mes réservations</Text>
        <Text style={s.subtitle}>{bookings.length} réservation{bookings.length !== 1 ? 's' : ''}</Text>
      </View>

      <FlatList
        data={bookings}
        keyExtractor={item => item.id}
        contentContainerStyle={[s.list, bookings.length === 0 && s.listEmpty]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        renderItem={({ item }) => {
          const trip = item.trip;
          const cfg = STATUS_CFG[item.status] ?? STATUS_CFG.pending;
          return (
            <TouchableOpacity style={s.card} onPress={() => router.push(`/bookings/${item.id}`)} activeOpacity={0.85}>
              {/* Status */}
              <View style={s.cardTop}>
                <View style={[s.statusBadge, { backgroundColor: cfg.bg }]}>
                  <Text style={[s.statusText, { color: cfg.color }]}>{cfg.label}</Text>
                </View>
                <Text style={s.price}>{formatPrice(item.total_price)}</Text>
              </View>

              {/* Route */}
              <View style={s.routeBox}>
                <View style={s.routeRow}>
                  <View style={[s.routeDot, { backgroundColor: Colors.primary }]} />
                  <Text style={s.routeAddr} numberOfLines={1}>{trip?.origin_address ?? '—'}</Text>
                </View>
                <View style={s.routeLine} />
                <View style={s.routeRow}>
                  <View style={[s.routeDot, { backgroundColor: Colors.error }]} />
                  <Text style={s.routeAddr} numberOfLines={1}>{trip?.destination_address ?? '—'}</Text>
                </View>
              </View>

              {/* Footer */}
              <View style={s.cardFooter}>
                <View style={s.footerItem}>
                  <Ionicons name="calendar-outline" size={13} color={Colors.gray400} />
                  <Text style={s.footerText}>
                    {trip?.departure_time ? formatDateTime(trip.departure_time) : '—'}
                  </Text>
                </View>
                <View style={s.footerItem}>
                  <Ionicons name="people-outline" size={13} color={Colors.gray400} />
                  <Text style={s.footerText}>{item.seats_booked} place{item.seats_booked > 1 ? 's' : ''}</Text>
                </View>
              </View>

              {/* CTA selon statut */}
              {item.status === 'approved' && !item.payment_id && (
                <TouchableOpacity
                  style={s.ctaBtn}
                  onPress={() => router.push(`/payment/${item.id}`)}>
                  <Ionicons name="wallet-outline" size={14} color="white" />
                  <Text style={s.ctaText}>Payer maintenant</Text>
                </TouchableOpacity>
              )}
              {['confirmed', 'in_progress'].includes(item.status) && (
                <TouchableOpacity
                  style={[s.ctaBtn, { backgroundColor: '#4F46E5' }]}
                  onPress={() => router.push(`/trip-tracking/${item.id}`)}>
                  <Ionicons name="navigate-circle-outline" size={14} color="white" />
                  <Text style={s.ctaText}>Suivre le trajet</Text>
                </TouchableOpacity>
              )}
              {item.status === 'completed' && (
                <TouchableOpacity
                  style={[s.ctaBtn, { backgroundColor: '#F59E0B' }]}
                  onPress={() => router.push(`/review/${item.id}`)}>
                  <Ionicons name="star-outline" size={14} color="white" />
                  <Text style={s.ctaText}>Évaluer le conducteur</Text>
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={s.emptyBox}>
            <Ionicons name="receipt-outline" size={48} color={Colors.gray300} />
            <Text style={s.emptyTitle}>Aucune réservation</Text>
            <Text style={s.emptySub}>Cherchez un trajet et réservez votre première place.</Text>
            <TouchableOpacity style={s.emptyBtn} onPress={() => router.push('/(tabs)/search')}>
              <Text style={s.emptyBtnText}>Chercher un trajet</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  title: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  list: { padding: Spacing.xl, paddingBottom: 40 },
  listEmpty: { flex: 1 },
  card: {
    backgroundColor: Colors.white, borderRadius: BorderRadius.xl,
    padding: Spacing.base, marginBottom: Spacing.md,
    shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  statusBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontSize: 11, fontWeight: '700' },
  price: { fontSize: 15, fontWeight: '800', color: Colors.primary },
  routeBox: {
    backgroundColor: Colors.gray50, borderRadius: BorderRadius.md,
    padding: Spacing.sm, marginBottom: Spacing.sm,
  },
  routeRow: { flexDirection: 'row', alignItems: 'center' },
  routeDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8, flexShrink: 0 },
  routeLine: { width: 2, height: 12, backgroundColor: Colors.border, marginLeft: 3, marginVertical: 2 },
  routeAddr: { flex: 1, fontSize: 12, fontWeight: '500', color: Colors.textPrimary },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.sm },
  footerItem: { flexDirection: 'row', alignItems: 'center' },
  footerText: { fontSize: 11, color: Colors.textSecondary, marginLeft: 4 },
  ctaBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primary, borderRadius: BorderRadius.md,
    paddingVertical: 10, marginTop: 4,
  },
  ctaText: { color: 'white', fontSize: 13, fontWeight: '700', marginLeft: 6 },
  emptyBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60, paddingHorizontal: Spacing.xl },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary, marginTop: 16, marginBottom: 8 },
  emptySub: { fontSize: 13, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  emptyBtn: { marginTop: 20, backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingVertical: 12, paddingHorizontal: 28 },
  emptyBtnText: { color: 'white', fontWeight: '700', fontSize: 14 },
});
