import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Trip } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatDateTime, formatPrice, formatSeats, getInitials } from '@/utils';

interface TripCardProps {
  trip: Trip;
  onPress: () => void;
}

export const TripCard: React.FC<TripCardProps> = ({ trip, onPress }) => {
  const seatsLeft = trip.available_seats - trip.booked_seats;
  const driver = trip.driver;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.85}
    >
      {/* Header: driver info + price */}
      <View style={styles.header}>
        <View style={styles.driverRow}>
          {driver?.avatar_url ? (
            <Image source={{ uri: driver.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarText}>
                {driver ? getInitials(driver.first_name, driver.last_name) : 'W'}
              </Text>
            </View>
          )}
          <View style={styles.driverInfo}>
            <View style={styles.driverNameRow}>
              <Text style={styles.driverName}>
                {driver ? `${driver.first_name} ${driver.last_name}` : 'Conducteur'}
              </Text>
              {driver?.is_driver_verified && (
                <Ionicons name="checkmark-circle" size={14} color={Colors.primary} style={{ marginLeft: 4 }} />
              )}
            </View>
            {driver && driver.average_rating > 0 && (
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={11} color="#F59E0B" />
                <Text style={styles.rating}>{driver.average_rating.toFixed(1)}</Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.priceBox}>
          <Text style={styles.price}>{formatPrice(trip.price_per_seat)}</Text>
          <Text style={styles.priceLabel}>/ place</Text>
        </View>
      </View>

      {/* Route */}
      <View style={styles.route}>
        <View style={styles.routeLeft}>
          <View style={styles.dot} />
          <View style={styles.line} />
          <View style={[styles.dot, styles.dotDestination]} />
        </View>
        <View style={styles.routeRight}>
          <View style={styles.routeStop}>
            <Text style={styles.stopLabel} numberOfLines={1}>{trip.origin_address}</Text>
          </View>
          <View style={styles.routeStop}>
            <Text style={styles.stopLabel} numberOfLines={1}>{trip.destination_address}</Text>
          </View>
        </View>
      </View>

      {/* Footer: date + seats */}
      <View style={styles.footer}>
        <View style={styles.footerItem}>
          <Ionicons name="calendar-outline" size={13} color={Colors.gray400} />
          <Text style={styles.footerText}>{formatDateTime(trip.departure_time)}</Text>
        </View>
        <View style={[styles.seatsBox, seatsLeft <= 1 && styles.seatsLow]}>
          <Ionicons
            name="people-outline"
            size={12}
            color={seatsLeft <= 1 ? Colors.error : Colors.primary}
          />
          <Text style={[styles.seatsText, seatsLeft <= 1 && styles.seatsTextLow]}>
            {formatSeats(seatsLeft)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.xl,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 4 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md },
  driverRow: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  avatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center' },
  avatarText: { color: Colors.white, fontSize: 14, fontWeight: '700' },
  driverInfo: { marginLeft: 10, flex: 1 },
  driverNameRow: { flexDirection: 'row', alignItems: 'center' },
  driverName: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.textPrimary },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  rating: { fontSize: 11, color: Colors.gray500, marginLeft: 3 },
  priceBox: { alignItems: 'flex-end' },
  price: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.primary },
  priceLabel: { fontSize: 10, color: Colors.gray400 },

  // Route
  route: { flexDirection: 'row', marginBottom: Spacing.md },
  routeLeft: { width: 20, alignItems: 'center', paddingTop: 4 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary },
  dotDestination: { backgroundColor: Colors.secondary },
  line: { width: 2, flex: 1, backgroundColor: Colors.border, marginVertical: 3 },
  routeRight: { flex: 1, paddingLeft: 10 },
  routeStop: { paddingVertical: 2 },
  stopLabel: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textPrimary,
    fontWeight: Typography.fontWeight.medium },

  // Footer
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border },
  footerItem: { flexDirection: 'row', alignItems: 'center' },
  footerText: { fontSize: 11, color: Colors.gray500 },
  seatsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    
    backgroundColor: Colors.gray100,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.full },
  seatsLow: { backgroundColor: Colors.errorLight },
  seatsText: { fontSize: 11, color: Colors.primary, fontWeight: '600' },
  seatsTextLow: { color: Colors.error } });
