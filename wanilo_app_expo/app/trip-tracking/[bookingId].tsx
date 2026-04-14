import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Alert, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/services/supabase';
import { bookingService } from '@/services/bookingService';
import { tripService } from '@/services/tripService';
import { paymentService } from '@/services/paymentService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatPrice } from '@/utils';

const STEPS = [
  { key: 'confirmed', label: 'Réservation confirmée', icon: 'checkmark-circle', color: '#10B981' },
  { key: 'meeting', label: 'Rendez-vous au départ', icon: 'location', color: '#3B82F6' },
  { key: 'in_progress', label: 'Trajet en cours', icon: 'car-sport', color: '#8B5CF6' },
  { key: 'completed', label: 'Destination atteinte', icon: 'flag', color: '#10B981' },
];

export default function TripTrackingScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const { profile } = useAuthStore();
  const [booking, setBooking] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.2, duration: 900, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, []);

  const load = async () => {
    if (!bookingId) return;
    try { const b = await bookingService.getBooking(bookingId); setBooking(b); }
    catch {}
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [bookingId]);

  useEffect(() => {
    if (!bookingId) return;
    const ch = supabase.channel(`track_${bookingId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `id=eq.${bookingId}` }, () => load())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'trips' }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [bookingId]);

  const trip = booking?.trip as any;
  const driver = trip?.driver as any;
  const isPassenger = profile?.id === booking?.passenger_id;
  // Vérification heure de départ
  const departureTime = trip?.departure_time ? new Date(trip.departure_time) : null;
  const now = new Date();
  const minutesBeforeDeparture = departureTime ? Math.floor((departureTime.getTime() - now.getTime()) / 60000) : null;
  const isEarlyDeparture = minutesBeforeDeparture !== null && minutesBeforeDeparture > 5 && tripStatus === 'in_progress';
  const isDriver = profile?.id === trip?.driver_id;

  const getCurrentStep = () => {
    if (!booking) return 0;
    if (booking.status === 'completed') return 3;
    if (trip?.status === 'in_progress') return 2;
    if (booking.status === 'confirmed') return 1;
    return 0;
  };

  const handleConfirmDeparture = async () => {
    setActing(true);
    try {
      if (isDriver) await tripService.confirmDeparture(trip.id, 'driver');
      else await bookingService.confirmPassengerDeparture(booking.id);
      await load();
    } catch (e: any) { Alert.alert('Erreur', e.message); }
    finally { setActing(false); }
  };

  const handleConfirmArrival = async () => {
    setActing(true);
    try {
      if (isDriver) await tripService.confirmArrival(trip.id, 'driver');
      else await bookingService.confirmPassengerArrival(booking.id);
      await load();
      const updated = await bookingService.getBooking(booking.id);
      if ((updated as any).passenger_arrival_confirmed && (updated.trip as any)?.driver_arrival_confirmed_at && updated.payment_id) {
        await paymentService.releasePayment(updated.payment_id, updated.id).catch(() => {});
      }
      if (updated.status === 'completed') {
        Alert.alert(
          'Trajet terminé !',
          isPassenger ? 'Souhaitez-vous évaluer votre conducteur ?' : 'Paiement en cours de traitement.',
          isPassenger ? [
            { text: 'Plus tard', onPress: () => router.replace('/(tabs)/home') },
            { text: 'Évaluer', onPress: () => router.replace(`/review/${booking.id}`) },
          ] : [{ text: 'OK', onPress: () => router.replace('/(tabs)/home') }]
        );
      }
    } catch (e: any) { Alert.alert('Erreur', e.message); }
    finally { setActing(false); }
  };

  if (loading) return <View style={s.center}><Ionicons name="car-sport" size={48} color={Colors.primary} /><Text style={s.loadingText}>Chargement...</Text></View>;
  if (!booking) return <View style={s.center}><Text style={{ color: Colors.textSecondary }}>Trajet introuvable</Text></View>;

  const currentStep = getCurrentStep();
  const tripStatus = trip?.status;

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Suivi en direct</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Alerte départ anticipé */}
        {isEarlyDeparture && (
          <View style={{ backgroundColor:'#FFFBEB', borderRadius:12, padding:12, marginBottom:12, flexDirection:'row', alignItems:'center', borderWidth:1, borderColor:'#FCD34D' }}>
            <Ionicons name="warning-outline" size={18} color="#D97706" />
            <View style={{ marginLeft:10, flex:1 }}>
              <Text style={{ fontSize:13, fontWeight:'700', color:'#92400E' }}>Départ anticipé</Text>
              <Text style={{ fontSize:11, color:'#B45309', marginTop:2 }}>
                Le trajet a démarré {minutesBeforeDeparture} min avant l'heure prévue ({departureTime?.toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})})
              </Text>
            </View>
          </View>
        )}

        {/* Heure de départ prévue */}
        {departureTime && tripStatus === 'scheduled' && minutesBeforeDeparture !== null && minutesBeforeDeparture > 0 && (
          <View style={{ backgroundColor:'#EEF0FF', borderRadius:12, padding:12, marginBottom:12, flexDirection:'row', alignItems:'center' }}>
            <Ionicons name="time-outline" size={18} color={Colors.primary} />
            <Text style={{ marginLeft:10, fontSize:12, color:Colors.primary, fontWeight:'600' }}>
              Départ prévu dans {minutesBeforeDeparture >= 60 ? `${Math.floor(minutesBeforeDeparture/60)}h${minutesBeforeDeparture%60}min` : `${minutesBeforeDeparture} min`}
            </Text>
          </View>
        )}

        {/* Carte status */}
        <View style={[s.statusCard, tripStatus === 'in_progress' && { backgroundColor: '#4F46E5' }]}>
          <View style={s.liveRow}>
            {tripStatus === 'in_progress' ? (
              <Animated.View style={[s.liveDot, { transform: [{ scale: pulseAnim }] }]} />
            ) : (
              <Ionicons name={tripStatus === 'completed' ? 'checkmark-circle' : 'time-outline'} size={12} color="white" />
            )}
            <Text style={s.liveLabel}>
              {tripStatus === 'in_progress' ? 'TRAJET EN COURS' : tripStatus === 'completed' ? 'TRAJET TERMINÉ' : 'EN ATTENTE'}
            </Text>
          </View>
          <Text style={s.routeText} numberOfLines={2}>{trip?.origin_address}</Text>
          <Text style={s.routeArrow}>↓</Text>
          <Text style={s.routeText} numberOfLines={2}>{trip?.destination_address}</Text>
        </View>

        {/* Conducteur */}
        <View style={s.driverCard}>
          <View style={s.driverAvatar}>
            <Text style={s.driverAvatarText}>{driver?.first_name?.[0]?.toUpperCase() ?? '?'}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.driverName}>{driver?.first_name} {driver?.last_name}</Text>
            <Text style={s.driverSub}>Votre conducteur</Text>
          </View>
          <TouchableOpacity style={s.chatBtn} onPress={() => router.push(`/bookings/${bookingId}`)}>
            <Ionicons name="chatbubble-outline" size={20} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Timeline */}
        <View style={s.timeline}>
          {STEPS.map((step, i) => {
            const done = i < currentStep;
            const current = i === currentStep;
            const pending = i > currentStep;
            return (
              <View key={step.key} style={s.timelineRow}>
                <View style={s.tlLeft}>
                  <View style={[s.tlIcon, done && { backgroundColor: step.color, borderColor: step.color }, current && { borderColor: step.color, borderWidth: 3 }, pending && { backgroundColor: Colors.gray100, borderColor: Colors.gray200 }]}>
                    <Ionicons name={done ? 'checkmark' : step.icon as any} size={16} color={done ? 'white' : current ? step.color : Colors.gray400} />
                  </View>
                  {i < STEPS.length - 1 && <View style={[s.tlLine, done && { backgroundColor: step.color }]} />}
                </View>
                <View style={s.tlContent}>
                  <Text style={[s.tlLabel, current && { color: step.color, fontWeight: '800' }, pending && { color: Colors.gray400 }]}>{step.label}</Text>
                  {current && <Text style={[s.tlSub, { color: step.color }]}>Étape en cours</Text>}
                </View>
              </View>
            );
          })}
        </View>

        {/* Infos */}
        <View style={s.infoCard}>
          {[
            ['time-outline', 'Départ prévu', trip?.departure_time ? new Date(trip.departure_time).toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' }) : '—'],
            ['location-outline', 'Point de RDV', trip?.meeting_point ?? '—'],
            ['people-outline', 'Places', `${booking.seats_booked} place(s)`],
            ['wallet-outline', 'Montant', formatPrice(booking.total_price)],
          ].map(([icon, label, value]) => (
            <View key={label} style={s.infoRow}>
              <Ionicons name={icon as any} size={16} color={Colors.primary} />
              <Text style={s.infoLabel}>{label}</Text>
              <Text style={s.infoValue}>{value}</Text>
            </View>
          ))}
        </View>

        {/* Boutons actions */}
        {booking.status === 'confirmed' && (
          <TouchableOpacity style={[s.actionBtn, { backgroundColor: Colors.primary }]} onPress={handleConfirmDeparture} disabled={acting}>
            <Ionicons name="navigate" size={18} color="white" />
            <Text style={s.actionBtnText}>{acting ? 'Traitement...' : isDriver ? 'Démarrer le trajet' : 'Je suis au point de RDV'}</Text>
          </TouchableOpacity>
        )}

        {tripStatus === 'in_progress' && booking.status !== 'completed' && (
          <TouchableOpacity style={[s.actionBtn, { backgroundColor: '#10B981' }]} onPress={handleConfirmArrival} disabled={acting}>
            <Ionicons name="flag" size={18} color="white" />
            <Text style={s.actionBtnText}>{acting ? 'Traitement...' : isDriver ? 'Confirmer arrivée' : 'Je suis arrivé !'}</Text>
          </TouchableOpacity>
        )}

        {booking.status === 'completed' && isPassenger && (
          <TouchableOpacity style={[s.actionBtn, { backgroundColor: '#F59E0B' }]} onPress={() => router.push(`/review/${bookingId}`)}>
            <Ionicons name="star" size={18} color="white" />
            <Text style={s.actionBtnText}>Évaluer le conducteur</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 16, fontSize: 14, color: Colors.textSecondary },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.gray100, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.textPrimary },
  content: { padding: Spacing.xl, paddingBottom: 40 },
  statusCard: { backgroundColor: Colors.primary, borderRadius: BorderRadius.xl, padding: Spacing.xl, alignItems: 'center', marginBottom: Spacing.base },
  liveRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#EF4444', marginRight: 8 },
  liveLabel: { fontSize: 11, fontWeight: '900', color: 'white', letterSpacing: 2 },
  routeText: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.9)', textAlign: 'center', maxWidth: 280 },
  routeArrow: { fontSize: 22, color: 'rgba(255,255,255,0.5)', marginVertical: 6 },
  driverCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white, borderRadius: BorderRadius.xl, padding: Spacing.base, marginBottom: Spacing.base, borderWidth: 1, borderColor: Colors.border },
  driverAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  driverAvatarText: { color: 'white', fontSize: 20, fontWeight: '800' },
  driverName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  driverSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  chatBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' },
  timeline: { backgroundColor: Colors.white, borderRadius: BorderRadius.xl, padding: Spacing.base, marginBottom: Spacing.base, borderWidth: 1, borderColor: Colors.border },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 },
  tlLeft: { alignItems: 'center', width: 40 },
  tlIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.white, borderWidth: 2, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  tlLine: { width: 2, height: 28, backgroundColor: Colors.border, marginVertical: 3 },
  tlContent: { flex: 1, paddingLeft: 12, paddingTop: 8, paddingBottom: 12 },
  tlLabel: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  tlSub: { fontSize: 11, marginTop: 2, fontWeight: '600' },
  infoCard: { backgroundColor: Colors.white, borderRadius: BorderRadius.xl, padding: Spacing.base, marginBottom: Spacing.xl, borderWidth: 1, borderColor: Colors.border },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.gray50 },
  infoLabel: { flex: 1, fontSize: 13, color: Colors.textSecondary, marginLeft: 10 },
  infoValue: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },
  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: BorderRadius.xl, paddingVertical: 15, marginBottom: Spacing.sm },
  actionBtnText: { color: 'white', fontSize: 15, fontWeight: '700', marginLeft: 8 },
});
