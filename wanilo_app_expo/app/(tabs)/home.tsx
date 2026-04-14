import React, { useEffect, useState, useCallback } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Image, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/hooks/useAuthStore';
import { supabase } from '@/services/supabase';
import { TripCard } from '@/components/trips/TripCard';
import { WaniloLogo } from '@/components/common/WaniloLogo';
import { tripService } from '@/services/tripService';
import { profileService } from '@/services/profileService';
import { Trip } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { getInitials, formatDate } from '@/utils';

export default function HomeScreen() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [upcomingTrips, setUpcomingTrips] = useState<Trip[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const isTrialActive = profile ? profileService.isTrialActive(profile) : false;
  const isDriver = profile?.is_driver_verified && profile?.role === 'driver';
  const [pendingBookings, setPendingBookings] = React.useState(0);
  React.useEffect(() => {
    if (!isDriver || !profile) return;
    supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      .then(({ count }) => setPendingBookings(count ?? 0));
  }, [isDriver, profile?.id]);

  // Animation main qui salue 👋
  const waveAnim = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    const wave = () => Animated.sequence([
      Animated.timing(waveAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.timing(waveAnim, { toValue: -1, duration: 200, useNativeDriver: true }),
      Animated.timing(waveAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.timing(waveAnim, { toValue: -1, duration: 200, useNativeDriver: true }),
      Animated.timing(waveAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start();
    wave();
    const timer = setInterval(wave, 4000);
    return () => clearInterval(timer);
  }, []);
  const waveRotate = waveAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-25deg', '0deg', '25deg'] });
  const trialDaysLeft = profile?.trial_end_at
    ? Math.max(0, Math.ceil((new Date(profile.trial_end_at).getTime() - Date.now()) / 86400000))
    : 0;

  const loadTrips = async () => {
    try {
      const trips = await tripService.searchTrips({}, 0);
      setUpcomingTrips(trips.slice(0, 5));
    } catch { /* silent */ }
  };

  // Recharge les trajets à chaque fois que l'écran redevient actif
  useFocusEffect(
    useCallback(() => {
      loadTrips();
    }, [])
  );

  const onRefresh = async () => { setRefreshing(true); await loadTrips(); setRefreshing(false); };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Header gradient */}
      <LinearGradient colors={['#1A1E9E', '#2B2FDE']} style={styles.header}>
        <View style={styles.headerTop}>
          <WaniloLogo size={32} variant="white" />
          <TouchableOpacity onPress={() => router.push('/notifications')}>
            <Ionicons name="notifications-outline" size={24} color={Colors.white} />
          </TouchableOpacity>
        </View>

        <View style={styles.greeting}>
          <View>
            <Text style={styles.greetingHello}>Bonjour,</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.greetingName}>{profile?.first_name ?? 'Utilisateur'}</Text>
              <Animated.View style={{ transform: [{ rotate: waveRotate }] }}>
                <Text style={styles.greetingName}>👋</Text>
              </Animated.View>
            </View>
          </View>
          {profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={styles.headerAvatar} />
          ) : (
            <View style={styles.headerAvatarFallback}>
              <Text style={styles.headerAvatarText}>
                {profile ? getInitials(profile.first_name, profile.last_name) : 'W'}
              </Text>
            </View>
          )}
        </View>

        {/* Bannière période d'essai — conforme au cahier des charges */}
        {isTrialActive && (
          <View style={styles.trialBanner}>
            <Ionicons name="time-outline" size={14} color={Colors.warning} />
            <Text style={[styles.trialText, { marginLeft: 6 }]}>
              Période d'essai : {trialDaysLeft} jour{trialDaysLeft > 1 ? 's' : ''} restant{trialDaysLeft > 1 ? 's' : ''}
              {' '}— Complétez votre inscription pour accéder à toutes les fonctionnalités
            </Text>
          </View>
        )}

        {/* Search bar */}
        <TouchableOpacity
          style={styles.searchBar}
          onPress={() => router.push('/(tabs)/search')}
          activeOpacity={0.9}
        >
          <Ionicons name="search-outline" size={18} color={Colors.gray400} />
          <Text style={[styles.searchPlaceholder, { marginLeft: 8 }]}>Où voulez-vous aller ?</Text>
        </TouchableOpacity>
      </LinearGradient>

      {/* Quick actions */}
      <View style={styles.section}>
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/(tabs)/search')}>
            <View style={[styles.actionIcon, { backgroundColor: '#EEF0FF' }]}>
              <Ionicons name="search" size={22} color={Colors.primary} />
            </View>
            <Text style={styles.actionLabel}>Chercher</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() =>
              profile?.is_driver_verified
                ? router.push('/(driver)/create-trip')
                : router.push('/driver/apply')
            }
          >
            <View style={[styles.actionIcon, { backgroundColor: '#E6FAF5' }]}>
              <Ionicons name="car-sport" size={22} color={Colors.success} />
            </View>
            <Text style={styles.actionLabel}>Proposer</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/(tabs)/bookings')}>
            <View style={[styles.actionIcon, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="receipt" size={22} color={Colors.warning} />
            </View>
            <Text style={styles.actionLabel}>Réservations</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/(tabs)/messages')}>
            <View style={[styles.actionIcon, { backgroundColor: '#F0FDF4' }]}>
              <Ionicons name="chatbubbles" size={22} color={Colors.success} />
            </View>
            <Text style={styles.actionLabel}>Messages</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Alerte réservations en attente pour conducteur */}
      {isDriver && pendingBookings > 0 && (
        <TouchableOpacity
          style={styles.pendingAlert}
          onPress={() => router.push('/driver/bookings')}
          activeOpacity={0.8}>
          <View style={styles.pendingAlertLeft}>
            <Ionicons name="time-outline" size={22} color="#D97706" />
            <View style={{ marginLeft: 10 }}>
              <Text style={styles.pendingAlertTitle}>
                {pendingBookings} réservation{pendingBookings > 1 ? 's' : ''} en attente
              </Text>
              <Text style={styles.pendingAlertSub}>Approuvez ou refusez les demandes</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#D97706" />
        </TouchableOpacity>
      )}

      {/* CTA devenir conducteur si passager non vérifié */}
      {profile?.role === 'passenger' && !profile?.is_driver_verified && (
        <TouchableOpacity
          style={styles.driverCta}
          onPress={() => router.push(
            profile?.driver_application_status === 'pending' ? '/driver/status' : '/driver/apply'
          )}
        >
          <View style={styles.driverCtaLeft}>
            <Ionicons name="shield-checkmark-outline" size={28} color={Colors.primary} />
            <View style={[styles.driverCtaText, { marginLeft: 12 }]}>
              <Text style={styles.driverCtaTitle}>
                {profile?.driver_application_status === 'pending' ? 'Dossier en cours' : 'Devenir conducteur'}
              </Text>
              <Text style={styles.driverCtaSubtitle}>
                {profile?.driver_application_status === 'pending'
                  ? 'Votre demande est en cours de validation'
                  : 'Gagnez de l\'argent en partageant vos trajets'}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
        </TouchableOpacity>
      )}

      {/* Trajets disponibles */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Trajets disponibles</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/search')}>
            <Text style={styles.seeAll}>Voir tout</Text>
          </TouchableOpacity>
        </View>
        {upcomingTrips.length === 0 ? (
          <View style={styles.emptyTrips}>
            <Ionicons name="car-outline" size={32} color={Colors.gray300} />
            <Text style={styles.emptyText}>Aucun trajet disponible pour le moment</Text>
          </View>
        ) : (
          upcomingTrips.map((trip) => (
            <TripCard key={trip.id} trip={trip} onPress={() => router.push(`/trips/${trip.id}`)} />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingBottom: 40 },
  header: { paddingTop: 56, paddingBottom: Spacing.xl, paddingHorizontal: Spacing.xl },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  greeting: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.base },
  greetingHello: { fontSize: Typography.fontSize.sm, color: 'rgba(255,255,255,0.7)' },
  greetingName: { fontSize: Typography.fontSize.xl, fontWeight: '700', color: Colors.white },
  headerAvatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)' },
  headerAvatarFallback: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)' },
  headerAvatarText: { color: Colors.white, fontWeight: '700', fontSize: 16 },
  trialBanner: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: 'rgba(245,158,11,0.2)', borderRadius: BorderRadius.md, paddingHorizontal: 10, paddingVertical: 8, marginBottom: Spacing.md },
  trialText: { fontSize: 11, color: Colors.warning, flex: 1, lineHeight: 16 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white, borderRadius: BorderRadius.lg, paddingHorizontal: Spacing.base, height: 48, marginTop: Spacing.sm },
  searchPlaceholder: { fontSize: Typography.fontSize.sm, color: Colors.gray400 },
  section: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.xl },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  sectionTitle: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.textPrimary },
  seeAll: { fontSize: Typography.fontSize.sm, color: Colors.primary, fontWeight: '500' },
  quickActions: { flexDirection: 'row', justifyContent: 'space-between' },
  actionCard: { flex: 1, backgroundColor: Colors.white, marginHorizontal: 4, borderRadius: BorderRadius.lg, padding: Spacing.md, alignItems: 'center', shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  actionIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 10, color: Colors.textPrimary, fontWeight: '500', textAlign: 'center' },
  driverCta: { marginHorizontal: Spacing.xl, marginTop: Spacing.lg, backgroundColor: Colors.white, borderRadius: BorderRadius.xl, padding: Spacing.base, flexDirection: 'row', alignItems: 'center', shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 4 },
  driverCtaLeft: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  driverCtaText: { flex: 1 },
  driverCtaTitle: { fontSize: Typography.fontSize.base, fontWeight: '600', color: Colors.textPrimary },
  driverCtaSubtitle: { fontSize: Typography.fontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  emptyTrips: { alignItems: 'center', paddingVertical: Spacing['2xl'] },
  emptyText: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary },
  pendingAlert: {
    marginHorizontal: Spacing.xl, marginTop: Spacing.lg,
    backgroundColor: '#FFFBEB', borderRadius: BorderRadius.xl,
    padding: Spacing.base, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#FCD34D' },
  pendingAlertLeft: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  pendingAlertTitle: { fontSize: 14, fontWeight: '700', color: '#92400E' },
  pendingAlertSub: { fontSize: 11, color: '#B45309', marginTop: 1 } });
