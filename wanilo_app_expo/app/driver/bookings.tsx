import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Image, Alert } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/services/supabase';
import { bookingService } from '@/services/bookingService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatDateTime, formatPrice, getInitials } from '@/utils';

export default function DriverBookingsScreen() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pending' | 'all'>('pending');

  const load = async () => {
    if (!profile) return;
    try {
      // Récupérer toutes les réservations sur les trajets du conducteur
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          trip:trips!bookings_trip_id_fkey(id, origin_address, destination_address, departure_time, meeting_point, driver_id),
          passenger:profiles!bookings_passenger_id_fkey(id, first_name, last_name, avatar_url, phone, average_rating)
        `)
        .eq('trips.driver_id', profile.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBookings(data ?? []);
    } catch (e) {
      console.warn('load bookings error:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { load(); }, [profile?.id]));
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleApprove = async (bookingId: string) => {
    setActing(bookingId);
    try {
      await bookingService.updateBookingStatus(bookingId, 'approved');
      await load();
      Alert.alert(
        '✅ Réservation approuvée',
        'Le passager a été notifié. Il peut maintenant procéder au paiement.'
      );
    } catch (e: any) {
      Alert.alert('Erreur', e.message || 'Échec');
    } finally {
      setActing(null);
    }
  };

  const handleReject = (bookingId: string) => {
    Alert.alert('Refuser la réservation', 'Confirmer le refus ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Refuser', style: 'destructive',
        onPress: async () => {
          setActing(bookingId);
          try {
            await bookingService.updateBookingStatus(bookingId, 'rejected');
            await load();
          } catch (e: any) {
            Alert.alert('Erreur', e.message);
          } finally {
            setActing(null);
          }
        }
      },
    ]);
  };

  const STATUS_COLORS: any = {
    pending: { bg: '#FFFBEB', color: '#D97706', label: 'En attente' },
    approved: { bg: '#ECFDF5', color: '#059669', label: 'Approuvée' },
    rejected: { bg: '#FEF2F2', color: '#EF4444', label: 'Refusée' },
    cancelled: { bg: '#F3F4F6', color: '#6B7280', label: 'Annulée' },
    confirmed: { bg: '#EEF0FF', color: '#2B2FDE', label: 'Confirmée' },
    completed: { bg: '#F0FDF4', color: '#16A34A', label: 'Terminée' } };

  const displayed = activeTab === 'pending'
    ? bookings.filter(b => b.status === 'pending')
    : bookings;

  const pendingCount = bookings.filter(b => b.status === 'pending').length;

  const renderItem = ({ item }: { item: any }) => {
    const st = STATUS_COLORS[item.status] ?? STATUS_COLORS.pending;
    const p = item.passenger;
    const t = item.trip;
    const isActing_ = acting === item.id;

    return (
      <View style={s.card}>
        {/* Passager */}
        <View style={s.passengerRow}>
          {p?.avatar_url ? (
            <Image source={{ uri: p.avatar_url }} style={s.avatar} />
          ) : (
            <View style={s.avatarFallback}>
              <Text style={s.avatarText}>{p ? getInitials(p.first_name, p.last_name) : '?'}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={s.passengerName}>{p?.first_name} {p?.last_name}</Text>
            <Text style={s.passengerPhone}>{p?.phone ?? '—'}</Text>
          </View>
          <View style={[s.statusBadge, { backgroundColor: st.bg }]}>
            <Text style={[s.statusText, { color: st.color }]}>{st.label}</Text>
          </View>
        </View>

        {/* Trajet */}
        <View style={s.tripInfo}>
          <View style={s.tripRow}>
            <Ionicons name="navigate-circle-outline" size={14} color={Colors.primary} />
            <Text style={s.tripText} numberOfLines={1}>
              {t?.origin_address ?? '—'} → {t?.destination_address ?? '—'}
            </Text>
          </View>
          <View style={s.tripRow}>
            <Ionicons name="calendar-outline" size={14} color={Colors.gray400} />
            <Text style={s.tripMeta}>{t?.departure_time ? formatDateTime(t.departure_time) : '—'}</Text>
          </View>
          <View style={s.tripRow}>
            <Ionicons name="people-outline" size={14} color={Colors.gray400} />
            <Text style={s.tripMeta}>{item.seats_booked} place(s) — {formatPrice(item.total_price)}</Text>
          </View>
        </View>

        {/* Actions si en attente */}
        {item.status === 'pending' && (
          <View style={s.actions}>
            <TouchableOpacity
              style={[s.btn, s.btnApprove, isActing_ && { opacity: 0.6 }]}
              onPress={() => handleApprove(item.id)}
              disabled={!!acting}>
              <Ionicons name="checkmark" size={16} color="#fff" />
              <Text style={s.btnApproveText}>
                {isActing_ ? 'En cours...' : 'Approuver'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btn, s.btnReject, isActing_ && { opacity: 0.6 }]}
              onPress={() => handleReject(item.id)}
              disabled={!!acting}>
              <Ionicons name="close" size={16} color={Colors.error} />
              <Text style={s.btnRejectText}>Refuser</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Lien vers détail si approuvé */}
        {['approved', 'confirmed'].includes(item.status) && (
          <TouchableOpacity
            style={s.viewBtn}
            onPress={() => router.push(`/bookings/${item.id}`)}>
            <Text style={s.viewBtnText}>Voir la réservation →</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Réservations à gérer</Text>
        <View style={{ width: 30 }} />
      </View>

      {/* Tabs */}
      <View style={s.tabs}>
        <TouchableOpacity
          style={[s.tab, activeTab === 'pending' && s.tabActive]}
          onPress={() => setActiveTab('pending')}>
          <Text style={[s.tabText, activeTab === 'pending' && s.tabTextActive]}>
            En attente {pendingCount > 0 ? `(${pendingCount})` : ''}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tab, activeTab === 'all' && s.tabActive]}
          onPress={() => setActiveTab('all')}>
          <Text style={[s.tabText, activeTab === 'all' && s.tabTextActive]}>
            Toutes ({bookings.length})
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={displayed}
        keyExtractor={item => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        contentContainerStyle={[s.list, displayed.length === 0 && { flex: 1 }]}
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="receipt-outline" size={48} color={Colors.gray300} />
            <Text style={s.emptyTitle}>
              {activeTab === 'pending' ? 'Aucune demande en attente' : 'Aucune réservation'}
            </Text>
            <Text style={s.emptySubtitle}>
              {activeTab === 'pending'
                ? 'Les nouvelles réservations apparaîtront ici'
                : 'Vos réservations passées et actuelles'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  title: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.textPrimary },
  tabs: {
    flexDirection: 'row', backgroundColor: Colors.white,
    borderBottomWidth: 1, borderBottomColor: Colors.border },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: Colors.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  tabTextActive: { color: Colors.primary },
  list: { padding: Spacing.md, paddingBottom: 40 },
  card: {
    backgroundColor: Colors.white, borderRadius: BorderRadius.lg,
    padding: Spacing.base, marginBottom: Spacing.md,
    shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  passengerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarFallback: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '700', color: Colors.primary },
  passengerName: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  passengerPhone: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '700' },
  tripInfo: {
    backgroundColor: Colors.gray50, borderRadius: BorderRadius.md,
    padding: Spacing.sm, marginBottom: Spacing.sm },
  tripRow: { flexDirection: 'row', alignItems: 'center' },
  tripText: { flex: 1, fontSize: 12, fontWeight: '600', color: Colors.textPrimary },
  tripMeta: { fontSize: 12, color: Colors.textSecondary },
  actions: { flexDirection: 'row', marginTop: 4 },
  btn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', paddingVertical: 11,
    borderRadius: BorderRadius.md },
  btnApprove: { backgroundColor: Colors.success },
  btnApproveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  btnReject: { backgroundColor: Colors.errorLight, borderWidth: 1.5, borderColor: Colors.error },
  btnRejectText: { color: Colors.error, fontWeight: '700', fontSize: 14 },
  viewBtn: { alignItems: 'center', paddingTop: Spacing.sm },
  viewBtnText: { color: Colors.primary, fontWeight: '600', fontSize: 13 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.textSecondary, marginTop: 16 },
  emptySubtitle: { fontSize: 13, color: Colors.gray400, marginTop: 4, textAlign: 'center' } });
