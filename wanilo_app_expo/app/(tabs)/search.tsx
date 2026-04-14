import React, { useEffect, useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, KeyboardAvoidingView, Platform, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AddressInput } from '@/components/common/AddressInput';
import { DatePicker } from '@/components/common/DatePicker';
import { Button } from '@/components/common/Button';
import { TripCard } from '@/components/trips/TripCard';
import { EmptyState } from '@/components/common/EmptyState';
import { useTrips } from '@/hooks/useTrips';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';

export default function SearchScreen() {
  const router = useRouter();
  const { trips, isLoading, error, hasMore, search, loadAll, loadMore } = useTrips();
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');
  const [seats, setSeats] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [])
  );

  const handleSearch = () => {
    search({ origin, destination, date, seats_needed: seats });
  };

  const handleReset = () => {
    setOrigin(''); setDestination(''); setDate(''); setSeats(1);
    loadAll();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.container}>
        <View style={s.header}>
          <Text style={s.title}>Trajets disponibles</Text>
        </View>

        <View style={s.form}>
            <AddressInput
              label="Départ"
              placeholder="Ville, quartier, rue..."
              value={origin}
              onSelect={(addr) => setOrigin(addr)}
              leftIcon="radio-button-on-outline"
            />
            <AddressInput
              label="Destination"
              placeholder="Ville, quartier, rue..."
              value={destination}
              onSelect={(addr) => setDestination(addr)}
              leftIcon="location-outline"
            />

          <View style={s.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <DatePicker label="" value={date} onChange={setDate}
                minYear={new Date().getFullYear()}
                maxYear={new Date().getFullYear() + 1} />
            </View>
            <View style={s.seatsBox}>
              <Text style={s.seatsLabel}>Places</Text>
              <View style={s.seatsRow}>
                <TouchableOpacity onPress={() => setSeats((v) => Math.max(1, v - 1))} style={s.seatsBtn}>
                  <Ionicons name="remove" size={18} color={Colors.primary} />
                </TouchableOpacity>
                <Text style={s.seatsVal}>{seats}</Text>
                <TouchableOpacity onPress={() => setSeats((v) => Math.min(8, v + 1))} style={s.seatsBtn}>
                  <Ionicons name="add" size={18} color={Colors.primary} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={s.btnRow}>
            <Button label="Rechercher" onPress={handleSearch} loading={isLoading} style={{ flex: 1 }} />
            {(origin || destination || date) && (
              <TouchableOpacity style={s.resetBtn} onPress={handleReset}>
                <Ionicons name="close-circle" size={22} color={Colors.gray400} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {error ? (
          <View style={s.errorBox}>
            <Ionicons name="alert-circle-outline" size={18} color={Colors.error} />
            <Text style={s.errorText}>{error}</Text>
          </View>
        ) : null}

        <FlatList
          data={trips}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          renderItem={({ item }) => (
            <TripCard trip={item} onPress={() => router.push(`/trips/${item.id}`)} />
          )}
          ListHeaderComponent={trips.length > 0 ? (
            <Text style={s.count}>{trips.length} trajet{trips.length > 1 ? 's' : ''} disponible{trips.length > 1 ? 's' : ''}</Text>
          ) : null}
          ListEmptyComponent={!isLoading ? (
            <EmptyState icon="car-outline" title="Aucun trajet disponible"
              description="Aucun trajet ne correspond à votre recherche." />
          ) : <View style={s.loadingCenter}><ActivityIndicator color={Colors.primary} size="large" /></View>}
          ListFooterComponent={hasMore ? (
            <TouchableOpacity style={s.loadMore} onPress={loadMore}>
              {isLoading ? <ActivityIndicator color={Colors.primary} size="small" /> : <Text style={s.loadMoreText}>Charger plus</Text>}
            </TouchableOpacity>
          ) : null}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base, backgroundColor: Colors.white },
  title: { fontSize: Typography.fontSize['2xl'], fontWeight: '800', color: Colors.textPrimary },
  form: { backgroundColor: Colors.white, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base, borderBottomWidth: 1, borderBottomColor: Colors.border },
  row: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: Spacing.sm },
  seatsBox: { paddingLeft: 8 },
  seatsLabel: { fontSize: 12, color: Colors.textSecondary, marginBottom: 6 },
  seatsRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.gray50, borderRadius: BorderRadius.md, borderWidth: 1.5, borderColor: Colors.border, height: 52, paddingHorizontal: 4 },
  seatsBtn: { padding: 8 },
  seatsVal: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.textPrimary, minWidth: 28, textAlign: 'center' },
  btnRow: { flexDirection: 'row', alignItems: 'center' },
  resetBtn: { padding: 4 },
  errorBox: { flexDirection: 'row', alignItems: 'center', margin: Spacing.md, backgroundColor: Colors.errorLight, borderRadius: BorderRadius.md, padding: Spacing.md },
  errorText: { color: Colors.error, fontSize: Typography.fontSize.sm, flex: 1 },
  list: { paddingHorizontal: Spacing.md, paddingTop: Spacing.sm, paddingBottom: 40, flexGrow: 1 },
  count: { fontSize: 12, color: Colors.textSecondary, marginBottom: Spacing.sm, paddingHorizontal: 4 },
  loadingCenter: { paddingVertical: 60, alignItems: 'center' },
  loadMore: { alignItems: 'center', paddingVertical: Spacing.base },
  loadMoreText: { color: Colors.primary, fontWeight: '600' } });
