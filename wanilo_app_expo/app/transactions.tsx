import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { paymentService } from '@/services/paymentService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Payment } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatDate, formatPrice } from '@/utils';
import { EmptyState } from '@/components/common/EmptyState';

const STATUS_COLOR: Record<string, string> = {
  pending: Colors.warning, processing: Colors.info, held: Colors.primary,
  released: Colors.success, refunded: Colors.warning, failed: Colors.error };
const STATUS_LABEL: Record<string, string> = {
  pending: 'En attente', processing: 'En cours', held: 'Sécurisé',
  released: 'Versé', refunded: 'Remboursé', failed: 'Échoué' };

export default function TransactionsScreen() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    if (!profile) return;
    try { setPayments(await paymentService.getPassengerTransactions(profile.id)); }
    catch { /* silent */ }
  };

  useEffect(() => { load(); }, [profile?.id]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Transactions</Text>
      </View>
      <FlatList
        data={payments}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        renderItem={({ item }) => {
          const color = STATUS_COLOR[item.status] ?? Colors.gray400;
          return (
            <View style={s.card}>
              <View style={s.cardTop}>
                <View>
                  <Text style={s.provider}>{item.provider.replace('_', ' ').toUpperCase()}</Text>
                  <Text style={s.date}>{formatDate(item.created_at)}</Text>
                </View>
                <View>
                  <Text style={s.amount}>{formatPrice(item.amount)}</Text>
                  <View style={[s.badge, { backgroundColor: `${color}20` }]}>
                    <Text style={[s.badgeText, { color }]}>{STATUS_LABEL[item.status] ?? item.status}</Text>
                  </View>
                </View>
              </View>
              {item.platform_fee > 0 && (
                <Text style={s.feeText}>Commission plateforme : {formatPrice(item.platform_fee)}</Text>
              )}
            </View>
          );
        }}
        ListEmptyComponent={<EmptyState icon="wallet-outline" title="Aucune transaction" />}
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
  title: { fontSize: Typography.fontSize.xl, fontWeight: Typography.fontWeight.bold, color: Colors.textPrimary },
  list: { padding: Spacing.xl, paddingBottom: 40 },
  card: { backgroundColor: Colors.white, borderRadius: BorderRadius.xl, padding: Spacing.base, marginBottom: Spacing.md, shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  provider: { fontSize: Typography.fontSize.sm, fontWeight: '700', color: Colors.textPrimary },
  date: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  amount: { fontSize: Typography.fontSize.base, fontWeight: Typography.fontWeight.bold, color: Colors.textPrimary, textAlign: 'right' },
  badge: { borderRadius: BorderRadius.full, paddingHorizontal: 8, paddingVertical: 3, marginTop: 4, alignSelf: 'flex-end' },
  badgeText: { fontSize: 11, fontWeight: '600' },
  feeText: { fontSize: 11, color: Colors.textSecondary, marginTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.sm } });
