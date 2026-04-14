import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WaniloLogo } from '@/components/common/WaniloLogo';
import { StarRating } from '@/components/common/StarRating';
import { useAuthStore } from '@/hooks/useAuthStore';
import { supabase } from '@/services/supabase';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { getInitials } from '@/utils';

interface MenuItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  value?: string;
  danger?: boolean;
  badge?: string;
  badgeColor?: string;
}

const MenuItem: React.FC<MenuItemProps> = ({ icon, label, onPress, value, danger, badge, badgeColor }) => (
  <TouchableOpacity style={s.menuItem} onPress={onPress} activeOpacity={0.7}>
    <View style={[s.menuIcon, danger ? s.menuIconDanger : null]}>
      <Ionicons name={icon} size={18} color={danger ? Colors.error : Colors.primary} />
    </View>
    <Text style={[s.menuLabel, danger ? s.menuLabelDanger : null]}>{label}</Text>
    <View style={s.menuRight}>
      {badge ? (
        <View style={[s.menuBadge, { backgroundColor: badgeColor ?? Colors.warning }]}>
          <Text style={s.menuBadgeText}>{badge}</Text>
        </View>
      ) : null}
      {value ? <Text style={s.menuValue}>{value}</Text> : null}
      <Ionicons name="chevron-forward" size={16} color={Colors.gray400} />
    </View>
  </TouchableOpacity>
);

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, logout } = useAuthStore();
  const [pendingBookings, setPendingBookings] = React.useState(0);

  const isDriver = !!(profile?.is_driver_verified && profile?.role === 'driver');

  React.useEffect(() => {
    if (!isDriver || !profile) return;
    supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
      .then(({ count }) => setPendingBookings(count ?? 0));
  }, [isDriver, profile?.id]);

  const handleLogout = () => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Se déconnecter', style: 'destructive',
        onPress: async () => {
          try {
            await logout();
          } catch {}
          router.replace('/onboarding');
        },
      },
    ]);
  };

  if (!profile) return null;

  const hasPendingApp = profile.driver_application_status === 'pending';
  const hasRejectedApp = profile.driver_application_status === 'rejected';
  const isPassenger = profile.role === 'passenger';

  return (
    <ScrollView style={s.container} showsVerticalScrollIndicator={false}>

      {/* Header */}
      <View style={s.header}>
        <View style={s.avatarContainer}>
          {profile.avatar_url
            ? <Image source={{ uri: profile.avatar_url }} style={s.avatar} />
            : <View style={s.avatarFallback}>
                <Text style={s.avatarText}>{getInitials(profile.first_name, profile.last_name)}</Text>
              </View>
          }
          {isDriver ? (
            <View style={s.verifiedBadge}>
              <Ionicons name="checkmark" size={12} color={Colors.white} />
            </View>
          ) : null}
        </View>

        <Text style={s.name}>{profile.first_name} {profile.last_name}</Text>
        <Text style={s.email}>{profile.email}</Text>

        <View style={[s.roleBadge, isDriver ? s.roleBadgeDriver : s.roleBadgePassenger]}>
          <Ionicons
            name={isDriver ? 'car-sport-outline' : 'person-outline'}
            size={12}
            color={isDriver ? '#00C896' : Colors.primary}
          />
          <Text style={[s.roleBadgeText, { color: isDriver ? '#00C896' : Colors.primary, marginLeft: 5 }]}>
            {isDriver ? 'Conducteur vérifié' : 'Passager'}
          </Text>
        </View>

        {profile.average_rating > 0 ? (
          <View style={s.ratingRow}>
            <StarRating value={Math.round(profile.average_rating)} size={16} readonly />
            <Text style={[s.ratingValue, { marginLeft: 6 }]}>{profile.average_rating.toFixed(1)}</Text>
            <Text style={[s.ratingCount, { marginLeft: 4 }]}>• {profile.total_trips} trajets</Text>
          </View>
        ) : null}

        <TouchableOpacity style={s.editBtn} onPress={() => router.push('/settings')}>
          <Ionicons name="pencil-outline" size={14} color={Colors.primary} />
          <Text style={[s.editBtnText, { marginLeft: 6 }]}>Modifier le profil</Text>
        </TouchableOpacity>
      </View>

      {/* CTA Devenir conducteur */}
      {isPassenger && !hasPendingApp && !isDriver ? (
        <TouchableOpacity
          style={[s.driverCard, hasRejectedApp ? { borderColor: Colors.error } : null]}
          onPress={() => router.push(hasRejectedApp ? '/driver/status' : '/driver/apply')}
          activeOpacity={0.85}>
          <Ionicons
            name="car-sport-outline"
            size={24}
            color={hasRejectedApp ? Colors.error : Colors.primary}
          />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[s.driverCardTitle, hasRejectedApp ? { color: Colors.error } : null]}>
              {hasRejectedApp ? 'Dossier refusé — Re-soumettre' : 'Devenir conducteur'}
            </Text>
            <Text style={s.driverCardSub}>
              {hasRejectedApp
                ? 'Consultez le motif et corrigez votre dossier'
                : "Partagez vos trajets et gagnez de l'argent"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={hasRejectedApp ? Colors.error : Colors.primary} />
        </TouchableOpacity>
      ) : null}

      {/* Demande en attente */}
      {hasPendingApp && !isDriver ? (
        <TouchableOpacity style={s.pendingCard} onPress={() => router.push('/driver/status')} activeOpacity={0.85}>
          <Ionicons name="time-outline" size={22} color={Colors.warning} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.pendingTitle}>Demande conducteur en cours</Text>
            <Text style={s.pendingDesc}>Votre dossier est en cours d'examen</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.warning} />
        </TouchableOpacity>
      ) : null}

      {/* Mon compte */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Mon compte</Text>
        <View style={s.menuCard}>
          <MenuItem icon="receipt-outline" label="Mes réservations" onPress={() => router.push('/(tabs)/bookings')} />
          {isDriver ? (
            <MenuItem
              icon="car-outline"
              label="Réservations à gérer"
              onPress={() => router.push('/driver/bookings')}
              badge={pendingBookings > 0 ? String(pendingBookings) : undefined}
              badgeColor={Colors.error}
            />
          ) : null}
          <MenuItem icon="wallet-outline" label="Historique transactions" onPress={() => router.push('/transactions')} />
          <MenuItem icon="star-outline" label="Mes avis" onPress={() => router.push(`/users/${profile.id}`)} />
          <MenuItem icon="notifications-outline" label="Notifications" onPress={() => router.push('/notifications')} />
        </View>
      </View>

      {/* Conducteur */}
      {isDriver ? (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Conducteur</Text>
          <View style={s.menuCard}>
            <MenuItem icon="car-outline" label="Mes trajets" onPress={() => router.push('/(driver)/trips')} />
            <MenuItem icon="add-circle-outline" label="Publier un trajet" onPress={() => router.push('/(driver)/create-trip')} />
          </View>
        </View>
      ) : null}

      {/* Application */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Application</Text>
        <View style={s.menuCard}>
          <MenuItem icon="settings-outline" label="Paramètres" onPress={() => router.push('/settings')} />
          <MenuItem icon="document-text-outline" label="Politique de confidentialité" onPress={() => router.push('/privacy-policy')} />
          <MenuItem icon="reader-outline" label="Conditions d'utilisation" onPress={() => router.push('/terms')} />
        </View>
      </View>

      {/* Déconnexion */}
      <View style={[s.section, { marginBottom: 40 }]}>
        <View style={s.menuCard}>
          <MenuItem icon="log-out-outline" label="Se déconnecter" onPress={handleLogout} danger />
        </View>
      </View>

      <View style={s.footer}>
        <WaniloLogo size={24} />
        <Text style={s.footerVersion}>Wanilo v1.0.0</Text>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.white,
    alignItems: 'center',
    paddingTop: 60,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.xl,
  },
  avatarContainer: { position: 'relative', marginBottom: Spacing.md },
  avatar: { width: 88, height: 88, borderRadius: 44 },
  avatarFallback: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: Colors.white, fontWeight: '800', fontSize: 28 },
  verifiedBadge: {
    position: 'absolute', bottom: 0, right: 0,
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: Colors.success, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.white,
  },
  name: { fontSize: Typography.fontSize.xl, fontWeight: '800', color: Colors.textPrimary, marginBottom: 2 },
  email: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.sm },
  roleBadge: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: BorderRadius.full, paddingHorizontal: 12, paddingVertical: 5,
    marginTop: Spacing.sm, borderWidth: 1,
  },
  roleBadgePassenger: { backgroundColor: '#EEF0FF', borderColor: Colors.primary },
  roleBadgeDriver: { backgroundColor: '#E6FAF5', borderColor: '#00C896' },
  roleBadgeText: { fontSize: 12, fontWeight: '700' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm },
  ratingValue: { fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.textPrimary },
  ratingCount: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary },
  editBtn: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.primary,
    borderRadius: BorderRadius.full, paddingHorizontal: Spacing.base, paddingVertical: 7,
    marginTop: Spacing.md,
  },
  editBtnText: { fontSize: Typography.fontSize.sm, color: Colors.primary, fontWeight: '600' },
  driverCard: {
    marginHorizontal: Spacing.xl, marginTop: Spacing.base,
    backgroundColor: Colors.white, borderRadius: BorderRadius.xl,
    padding: Spacing.base, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: Colors.border,
    shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  driverCardTitle: { fontSize: Typography.fontSize.base, fontWeight: '600', color: Colors.textPrimary },
  driverCardSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  pendingCard: {
    marginHorizontal: Spacing.xl, marginTop: Spacing.base,
    backgroundColor: Colors.warningLight, borderRadius: BorderRadius.xl,
    padding: Spacing.base, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: Colors.warning,
  },
  pendingTitle: { fontSize: Typography.fontSize.base, fontWeight: '600', color: Colors.warning },
  pendingDesc: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  section: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.xl },
  sectionTitle: {
    fontSize: 12, fontWeight: '700', color: Colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: Spacing.sm,
  },
  menuCard: {
    backgroundColor: Colors.white, borderRadius: BorderRadius.xl, overflow: 'hidden',
    shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  menuItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  menuIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: Colors.gray100, alignItems: 'center', justifyContent: 'center',
    marginRight: Spacing.md,
  },
  menuIconDanger: { backgroundColor: Colors.errorLight },
  menuLabel: { flex: 1, fontSize: Typography.fontSize.base, color: Colors.textPrimary },
  menuLabelDanger: { color: Colors.error },
  menuRight: { flexDirection: 'row', alignItems: 'center' },
  menuValue: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, marginRight: 4 },
  menuBadge: { borderRadius: BorderRadius.full, paddingHorizontal: 7, paddingVertical: 2, marginRight: 6 },
  menuBadgeText: { color: Colors.white, fontSize: 10, fontWeight: '700' },
  footer: { alignItems: 'center', paddingBottom: 30, paddingTop: Spacing.md },
  footerVersion: { fontSize: 11, color: Colors.gray400, marginTop: 4 },
});
