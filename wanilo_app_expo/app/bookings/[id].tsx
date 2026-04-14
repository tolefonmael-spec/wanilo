import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { bookingService } from '@/services/bookingService';
import { paymentService } from '@/services/paymentService';
import { tripService } from '@/services/tripService';
import { chatService } from '@/services/chatService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Booking } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatDateTime, formatPrice } from '@/utils';

const STATUS_COLORS: Record<string, string> = {
  pending: Colors.warning, approved: Colors.info, rejected: Colors.error,
  cancelled: Colors.gray400, confirmed: Colors.primary, in_progress: Colors.success, completed: Colors.gray500 };

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { profile } = useAuthStore();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActing, setIsActing] = useState(false);

  const load = async () => {
    if (!id) return;
    try { setBooking(await bookingService.getBooking(id)); }
    finally { setIsLoading(false); }
  };

  useEffect(() => { load(); }, [id]);

  const isDriver = profile?.id === booking?.trip?.driver_id;
  const isPassenger = profile?.id === booking?.passenger_id;

  const act = async (fn: () => Promise<void>) => {
    setIsActing(true);
    try { await fn(); await load(); }
    catch (e) { Alert.alert('Erreur', e instanceof Error ? e.message : 'Échec'); }
    finally { setIsActing(false); }
  };

  const handleApprove = () => act(() => bookingService.updateBookingStatus(booking!.id, 'approved'));

  const handleReject = () => {
    // Cross-platform: Alert with buttons instead of Alert.prompt
    Alert.alert('Refuser la réservation', 'Confirmer le refus ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Refuser', style: 'destructive', onPress: () => act(() => bookingService.updateBookingStatus(booking!.id, 'rejected')) },
    ]);
  };

  const handleCancel = () => {
    Alert.alert('Annuler', 'Confirmer l\'annulation ?', [
      { text: 'Non', style: 'cancel' },
      { text: 'Oui', style: 'destructive', onPress: () => act(() => bookingService.updateBookingStatus(booking!.id, 'cancelled')) },
    ]);
  };

  const handleOpenChat = async () => {
    if (!booking || !profile) return;
    try {
      const conv = await chatService.getOrCreateConversation(booking.id, booking.trip_id, [booking.passenger_id, booking.trip!.driver_id]);
      router.push(`/messages/${conv.id}`);
    } catch { Alert.alert('Erreur', 'Impossible d\'ouvrir la conversation'); }
  };

  const handleConfirmDeparture = () => act(async () => {
    if (isDriver) await tripService.confirmDeparture(booking!.trip_id, 'driver');
    else await bookingService.confirmPassengerDeparture(booking!.id);
  });

  const handleConfirmArrival = () => act(async () => {
    if (isDriver) {
      await tripService.confirmArrival(booking!.trip_id, 'driver');
    } else {
      await bookingService.confirmPassengerArrival(booking!.id);
    }
    // Si les 2 parties ont confirmé et qu'il y a un paiement, libérer les fonds
    await load(); // recharger pour avoir l'état à jour
    const updated = await bookingService.getBooking(booking!.id);
    const trip = updated.trip as any;
    if (
      updated.passenger_arrival_confirmed &&
      trip?.driver_arrival_confirmed_at &&
      updated.payment_id
    ) {
      await paymentService.releasePayment(updated.payment_id, updated.id).catch(() => {});
    }
  });

  if (isLoading) return <View style={s.center}><ActivityIndicator color={Colors.primary} size="large" /></View>;
  if (!booking) return <View style={s.center}><Text style={{ color: Colors.textSecondary }}>Réservation introuvable</Text></View>;

  const trip = booking.trip;
  const statusColor = STATUS_COLORS[booking.status] ?? Colors.gray400;

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Réservation</Text>
      </View>
      <ScrollView contentContainerStyle={s.content}>
        <View style={[s.statusBanner, { backgroundColor: `${statusColor}18`, borderColor: statusColor }]}>
          <Text style={[s.statusText, { color: statusColor }]}>{({'pending':'En attente','approved':'Approuvée','rejected':'Refusée','cancelled':'Annulée','confirmed':'Confirmée','in_progress':'En cours','completed':'Terminée'} as any)[booking.status] ?? booking.status}</Text>
        </View>
        <View style={s.card}>
          <Text style={s.cardLabel}>Trajet</Text>
          <Text style={s.addressText}>{trip?.origin_address ?? '—'} → {trip?.destination_address ?? '—'}</Text>
          {trip?.departure_time && <Text style={s.meta}>{formatDateTime(trip.departure_time)}</Text>}
          {trip?.meeting_point && <Text style={s.meta}>RDV : {trip.meeting_point}</Text>}
        </View>
        <View style={s.card}>
          <View style={s.row}><Text style={s.label}>Places réservées</Text><Text style={s.value}>{booking.seats_booked}</Text></View>
          <View style={s.row}><Text style={s.label}>Montant total</Text><Text style={[s.value, { color: Colors.primary }]}>{formatPrice(booking.total_price)}</Text></View>
          <View style={s.row}><Text style={s.label}>Paiement</Text><Text style={s.value}>{booking.payment_id ? 'Payé ✓' : 'En attente'}</Text></View>
        </View>

        {isDriver && booking.status === 'pending' && (
          <View style={s.actionsRow}>
            <Button label="Approuver" onPress={handleApprove} loading={isActing} style={{ flex: 1 }} />
            <Button label="Refuser" onPress={handleReject} loading={isActing} variant="danger" style={{ flex: 1 }} />
          </View>
        )}
        {isPassenger && booking.status === 'approved' && !booking.payment_id && (
          <Button label="Payer maintenant" onPress={() => router.push(`/payment/${booking.id}`)} fullWidth style={{ marginBottom: Spacing.sm }} />
        )}
        {['confirmed', 'in_progress'].includes(booking.status) && (
          <TouchableOpacity
            style={{ backgroundColor: '#4F46E5', borderRadius: BorderRadius.xl, padding: 14, alignItems: 'center', marginBottom: Spacing.sm, flexDirection: 'row', justifyContent: 'center' }}
            onPress={() => router.push(`/trip-tracking/${booking.id}`)}>
            <Ionicons name="navigate-circle-outline" size={18} color="white" />
            <Text style={{ color: 'white', fontWeight: '700', fontSize: 14, marginLeft: 8 }}>Suivre le trajet en direct</Text>
          </TouchableOpacity>
        )}
        {booking.status === 'confirmed' && (
          <Button label="Confirmer le départ" onPress={handleConfirmDeparture} loading={isActing} fullWidth style={{ marginBottom: Spacing.sm }} />
        )}
        {booking.status === 'in_progress' && (
          <Button label="Confirmer l'arrivée" onPress={handleConfirmArrival} loading={isActing} fullWidth style={{ marginBottom: Spacing.sm }} />
        )}
        {booking.status === 'completed' && (
          <TouchableOpacity
            style={{ backgroundColor: '#F59E0B', borderRadius: BorderRadius.xl, padding: 14, alignItems: 'center', marginBottom: Spacing.sm, flexDirection: 'row', justifyContent: 'center' }}
            onPress={() => router.push(`/review/${booking.id}`)}>
            <Ionicons name="star" size={18} color="white" />
            <Text style={{ color: 'white', fontWeight: '700', fontSize: 14, marginLeft: 8 }}>
              {isPassenger ? 'Évaluer le conducteur' : 'Évaluer le passager'}
            </Text>
          </TouchableOpacity>
        )}
        {['approved', 'confirmed', 'in_progress'].includes(booking.status) && (
          <Button label="Ouvrir la conversation" onPress={handleOpenChat} variant="outline" fullWidth style={{ marginBottom: Spacing.sm }} />
        )}
        {isPassenger && ['pending', 'approved'].includes(booking.status) && (
          <TouchableOpacity onPress={handleCancel} style={s.cancelBtn}>
            <Text style={s.cancelText}>Annuler la réservation</Text>
          </TouchableOpacity>
        )}
        {isPassenger && booking.status === 'confirmed' && booking.payment_id && (
          <TouchableOpacity
            onPress={() => Alert.alert(
              'Annuler et rembourser',
              'En annulant, vous serez remboursé intégralement. Continuer ?',
              [
                { text: 'Non', style: 'cancel' },
                { text: 'Oui, annuler', style: 'destructive', onPress: () => act(async () => {
                  await paymentService.refundPayment(booking.payment_id!, booking.id);
                  await load();
                })},
              ]
            )}
            style={s.cancelBtn}>
            <Text style={s.cancelText}>Annuler et être remboursé</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  title: { fontSize: Typography.fontSize.lg, fontWeight: Typography.fontWeight.bold, color: Colors.textPrimary },
  content: { padding: Spacing.xl, paddingBottom: 40 },
  statusBanner: { borderRadius: BorderRadius.lg, borderWidth: 1.5, padding: Spacing.md, alignItems: 'center' },
  statusText: { fontSize: Typography.fontSize.base, fontWeight: '700' },
  card: { backgroundColor: Colors.white, borderRadius: BorderRadius.xl, padding: Spacing.base, shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardLabel: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.8 },
  addressText: { fontSize: Typography.fontSize.base, fontWeight: '600', color: Colors.textPrimary },
  meta: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary },
  value: { fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.textPrimary },
  actionsRow: { flexDirection: 'row', marginHorizontal: -4 },
  cancelBtn: { alignItems: 'center', paddingVertical: Spacing.md },
  cancelText: { color: Colors.error, fontSize: Typography.fontSize.sm, fontWeight: '600' } });
