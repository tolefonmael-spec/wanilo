import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from '@/components/common/Button';
import { StarRating } from '@/components/common/StarRating';
import { Trip } from '@/types';
import { tripService } from '@/services/tripService';
import { bookingService } from '@/services/bookingService';
import { chatService } from '@/services/chatService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatDateTime, formatPrice, formatSeats, getInitials } from '@/utils';

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { profile } = useAuthStore();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBooking, setIsBooking] = useState(false);
  const [seats, setSeats] = useState(1);
  const [existingBooking, setExistingBooking] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !profile) return;
    // Vérifier si l'utilisateur a déjà une réservation sur ce trajet
    import('@/services/supabase').then(({ supabase }) => {
      supabase.from('bookings')
        .select('id, status')
        .eq('trip_id', id)
        .eq('passenger_id', profile.id)
        .not('status', 'in', '("rejected","cancelled")')
        .maybeSingle()
        .then(({ data }) => {
          if (data) setExistingBooking(data.id);
        });
    });
  }, [id, profile?.id]);

  useEffect(() => {
    if (!id) return;
    tripService.getTripById(id).then(setTrip).finally(() => setIsLoading(false));
  }, [id]);

  const handleMessage = async () => {
    if (!trip || !profile) return;
    try {
      const conv = await chatService.getOrCreateDirectConversation(
        trip.id, profile.id, trip.driver_id
      );
      router.push(`/messages/${conv.id}`);
    } catch (e) {
      Alert.alert('Erreur', 'Impossible d\'ouvrir la conversation.');
    }
  };

  const handleBook = async () => {
    if (!trip || !profile) return;
    if (profile.id === trip.driver_id) {
      Alert.alert('Erreur', 'Vous ne pouvez pas réserver votre propre trajet.');
      return;
    }
    setIsBooking(true);
    try {
      const booking = await bookingService.createBooking(profile.id, trip.id, seats);
      Alert.alert(
        'Demande envoyée !',
        'Le conducteur va examiner votre demande. Vous serez notifié.',
        [{ text: 'OK', onPress: () => router.push(`/bookings/${booking.id}`) }]
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      // Messages d'erreur lisibles
      if (msg.includes('duplicate') || msg.includes('unique') || msg.includes('23505')) {
        Alert.alert(
          'Déjà réservé',
          'Vous avez déjà une réservation en cours sur ce trajet.',
          [{ text: 'Voir ma réservation', onPress: () => router.push('/(tabs)/bookings') }]
        );
      } else if (msg.includes('Places insuffisantes') || msg.includes('available')) {
        Alert.alert('Plus de places', 'Il ne reste plus assez de places disponibles.');
      } else if (msg.includes('plus disponible') || msg.includes('scheduled')) {
        Alert.alert("Trajet indisponible", "Ce trajet n'est plus disponible à la réservation.");
      } else {
        Alert.alert('Réservation impossible', msg || 'Une erreur est survenue. Réessayez.');
      }
    } finally {
      setIsBooking(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!trip) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={{ color: Colors.textSecondary }}>Trajet introuvable</Text>
      </View>
    );
  }

  const driver = trip.driver;
  const seatsLeft = trip.available_seats - trip.booked_seats;
  const isOwnTrip = profile?.id === trip.driver_id;

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header gradient */}
        <LinearGradient colors={['#1A1E9E', '#2B2FDE']} style={styles.headerGradient}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={Colors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Détail du trajet</Text>
        </LinearGradient>

        <View style={styles.content}>
          {/* Route card */}
          <View style={styles.card}>
            <View style={styles.routeRow}>
              <View style={styles.routeMarkers}>
                <View style={[styles.marker, { backgroundColor: Colors.primary }]} />
                <View style={styles.markerLine} />
                <View style={[styles.marker, { backgroundColor: Colors.secondary }]} />
              </View>
              <View style={styles.routeAddresses}>
                <View style={styles.addressBlock}>
                  <Text style={styles.addressLabel}>Départ</Text>
                  <Text style={styles.addressText}>{trip.origin_address}</Text>
                </View>
                <View style={styles.addressBlock}>
                  <Text style={styles.addressLabel}>Arrivée</Text>
                  <Text style={styles.addressText}>{trip.destination_address}</Text>
                </View>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
                <View>
                  <Text style={styles.infoLabel}>Départ</Text>
                  <Text style={styles.infoValue}>{formatDateTime(trip.departure_time)}</Text>
                </View>
              </View>
              <View style={styles.infoItem}>
                <Ionicons name="location-outline" size={16} color={Colors.primary} />
                <View>
                  <Text style={styles.infoLabel}>Point de RDV</Text>
                  <Text style={styles.infoValue}>{trip.meeting_point}</Text>
                </View>
              </View>
              <View style={styles.infoItem}>
                <Ionicons name="people-outline" size={16} color={Colors.primary} />
                <View>
                  <Text style={styles.infoLabel}>Places disponibles</Text>
                  <Text style={[styles.infoValue, seatsLeft <= 1 && { color: Colors.error }]}>
                    {formatSeats(seatsLeft)}
                  </Text>
                </View>
              </View>
              <View style={styles.infoItem}>
                <Ionicons name="wallet-outline" size={16} color={Colors.primary} />
                <View>
                  <Text style={styles.infoLabel}>Prix / place</Text>
                  <Text style={[styles.infoValue, { color: Colors.primary }]}>
                    {formatPrice(trip.price_per_seat)}
                  </Text>
                </View>
              </View>
            </View>

            {trip.description && (
              <>
                <View style={styles.divider} />
                <Text style={styles.description}>{trip.description}</Text>
              </>
            )}
          </View>

          {/* Driver card */}
          {driver && (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push(`/users/${driver.id}`)}
              activeOpacity={0.85}
            >
              <View style={styles.driverRow}>
                {driver.avatar_url ? (
                  <Image source={{ uri: driver.avatar_url }} style={styles.driverAvatar} />
                ) : (
                  <View style={styles.driverAvatarFallback}>
                    <Text style={styles.driverAvatarText}>
                      {getInitials(driver.first_name, driver.last_name)}
                    </Text>
                  </View>
                )}
                <View style={styles.driverInfo}>
                  <View style={styles.driverNameRow}>
                    <Text style={styles.driverName}>
                      {driver.first_name} {driver.last_name}
                    </Text>
                    {driver.is_driver_verified && (
                      <View style={styles.verifiedBadge}>
                        <Ionicons name="checkmark-circle" size={14} color={Colors.primary} />
                        <Text style={styles.verifiedText}>Vérifié</Text>
                      </View>
                    )}
                  </View>
                  <StarRating value={Math.round(driver.average_rating)} size={14} readonly />
                  <Text style={styles.driverTrips}>{driver.total_trips} trajets effectués</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.gray400} />
              </View>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Bottom booking bar */}
      {/* Bouton écrire au conducteur - toujours visible si pas son propre trajet */}
      {!isOwnTrip && (
        <TouchableOpacity style={styles.msgDriverBtn} onPress={handleMessage}>
          <Ionicons name="chatbubble-outline" size={18} color={Colors.primary} />
          <Text style={styles.msgDriverText}>Écrire au conducteur</Text>
        </TouchableOpacity>
      )}

      {!isOwnTrip && existingBooking && (
        <TouchableOpacity
          style={styles.alreadyBookedBar}
          onPress={() => router.push(`/bookings/${existingBooking}`)}>
          <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
          <Text style={styles.alreadyBookedText}>Vous avez déjà réservé ce trajet</Text>
          <Text style={styles.alreadyBookedLink}>Voir →</Text>
        </TouchableOpacity>
      )}

      {!isOwnTrip && !existingBooking && trip.status === 'scheduled' && seatsLeft > 0 && (
        <View style={styles.bottomBar}>
          <View style={styles.seatsSelector}>
            <TouchableOpacity
              onPress={() => setSeats((s) => Math.max(1, s - 1))}
              style={styles.seatsBtn}
            >
              <Ionicons name="remove" size={18} color={Colors.primary} />
            </TouchableOpacity>
            <Text style={styles.seatsValue}>{seats} place{seats > 1 ? 's' : ''}</Text>
            <TouchableOpacity
              onPress={() => setSeats((s) => Math.min(seatsLeft, s + 1))}
              style={styles.seatsBtn}
            >
              <Ionicons name="add" size={18} color={Colors.primary} />
            </TouchableOpacity>
          </View>
          <View style={styles.bookingRight}>
            <Text style={styles.totalPrice}>{formatPrice(trip.price_per_seat * seats)}</Text>
            <Button
              label="Réserver"
              onPress={handleBook}
              loading={isBooking}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      )}

      {!isOwnTrip && !existingBooking && (trip.status !== 'scheduled' || seatsLeft === 0) && (
        <View style={styles.noSeatBar}>
          <Ionicons name="close-circle-outline" size={18} color={Colors.error} />
          <Text style={styles.noSeatText}>
            {seatsLeft === 0 ? 'Complet - plus de places' : "Ce trajet n'est plus disponible"}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  alreadyBookedBar: {
    flexDirection: 'row', alignItems: 'center', 
    backgroundColor: Colors.successLight, borderTopWidth: 1, borderTopColor: '#6EE7B7',
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.base },
  alreadyBookedText: { flex: 1, fontSize: Typography.fontSize.sm, fontWeight: '600', color: '#065F46' },
  alreadyBookedLink: { fontSize: Typography.fontSize.sm, fontWeight: '700', color: Colors.success },
  noSeatBar: {
    flexDirection: 'row', alignItems: 'center', 
    backgroundColor: Colors.errorLight, borderTopWidth: 1, borderTopColor: '#FCA5A5',
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.base },
  noSeatText: { flex: 1, fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.error },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerGradient: {
    paddingTop: 56, paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.xl, flexDirection: 'row', alignItems: 'center' },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: Typography.fontSize.lg, fontWeight: Typography.fontWeight.bold, color: Colors.white },
  content: { padding: Spacing.xl },
  card: {
    backgroundColor: Colors.white, borderRadius: BorderRadius.xl,
    padding: Spacing.base, marginBottom: Spacing.md, shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 4 },
  routeRow: { flexDirection: 'row' },
  routeMarkers: { alignItems: 'center', paddingTop: 6, paddingRight: Spacing.md },
  marker: { width: 10, height: 10, borderRadius: 5 },
  markerLine: { width: 2, flex: 1, backgroundColor: Colors.border, marginVertical: 4 },
  routeAddresses: { flex: 1 },
  addressBlock: {},
  addressLabel: { fontSize: 11, color: Colors.textSecondary, marginBottom: 2 },
  addressText: { fontSize: Typography.fontSize.base, fontWeight: Typography.fontWeight.semiBold, color: Colors.textPrimary },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: Spacing.md },
  infoGrid: { },
  infoItem: { flexDirection: 'row', alignItems: 'flex-start' },
  infoLabel: { fontSize: 11, color: Colors.textSecondary },
  infoValue: { fontSize: Typography.fontSize.sm, fontWeight: Typography.fontWeight.medium, color: Colors.textPrimary, marginTop: 1 },
  description: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, lineHeight: 20 },
  driverRow: { flexDirection: 'row', alignItems: 'center' },
  driverAvatar: { width: 52, height: 52, borderRadius: 26 },
  driverAvatarFallback: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  driverAvatarText: { color: Colors.white, fontWeight: '700', fontSize: 18 },
  driverInfo: { flex: 1, marginLeft: Spacing.md },
  driverNameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  driverName: { fontSize: Typography.fontSize.base, fontWeight: Typography.fontWeight.semiBold, color: Colors.textPrimary },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center' },
  verifiedText: { fontSize: 11, color: Colors.primary },
  driverTrips: { fontSize: 11, color: Colors.textSecondary, marginTop: 4 },
  bottomBar: {
    backgroundColor: Colors.white, paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md, paddingBottom: 32,
    borderTopWidth: 1, borderTopColor: Colors.border,
    flexDirection: 'row', alignItems: 'center' },
  seatsSelector: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.border, borderRadius: BorderRadius.md,
    padding: 4 },
  seatsBtn: { padding: 8 },
  seatsValue: { fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.textPrimary, minWidth: 60, textAlign: 'center' },
  msgDriverBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', 
    backgroundColor: '#EEF0FF', borderTopWidth: 1, borderTopColor: Colors.border,
    paddingVertical: 12, paddingHorizontal: Spacing.xl },
  msgDriverText: { color: Colors.primary, fontWeight: '600', fontSize: Typography.fontSize.sm },
  bookingRight: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  totalPrice: { fontSize: Typography.fontSize.base, fontWeight: Typography.fontWeight.bold, color: Colors.primary } });
