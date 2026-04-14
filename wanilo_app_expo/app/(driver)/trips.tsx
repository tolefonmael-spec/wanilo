import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { TripCard } from '@/components/trips/TripCard';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/common/Button';
import { tripService } from '@/services/tripService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Trip } from '@/types';
import { Colors, Typography, Spacing } from '@/theme';

export default function DriverTripsScreen() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    if (!profile) return;
    try { setTrips(await tripService.getDriverTrips(profile.id)); }
    catch { /* silent */ }
  };

  useFocusEffect(useCallback(() => { load(); }, [profile?.id]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Mes trajets</Text>
        <TouchableOpacity onPress={() => router.push('/(driver)/create-trip')} style={s.addBtn}>
          <Ionicons name="add" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={trips}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        renderItem={({ item }) => (
          <TripCard trip={item} onPress={() => router.push(`/trips/${item.id}`)} />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="car-outline"
            title="Aucun trajet publié"
            description="Publiez votre premier trajet pour commencer à accueillir des passagers."
            actionLabel="Publier un trajet"
            onAction={() => router.push('/(driver)/create-trip')}
          />
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', 
    paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  title: { flex: 1, fontSize: Typography.fontSize.xl, fontWeight: Typography.fontWeight.bold, color: Colors.textPrimary },
  addBtn: { padding: 4 },
  list: { padding: Spacing.xl, paddingBottom: 40 } });
