import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Image, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState } from '@/components/common/EmptyState';
import { Conversation } from '@/types';
import { chatService } from '@/services/chatService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatRelative, getInitials, truncate } from '@/utils';

export default function MessagesScreen() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    if (!profile) return;
    try {
      const data = await chatService.getUserConversations(profile.id);
      setConversations(data);
    } catch { /* silent */ }
    finally { setIsLoading(false); }
  };

  useFocusEffect(useCallback(() => { load(); }, [profile?.id]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (isLoading) {
    return <View style={styles.center}><ActivityIndicator color={Colors.primary} size="large" /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Messages</Text>
      </View>

      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        renderItem={({ item }) => {
          const other = item.other_participant;
          const lastMsg = item.last_message;
          const hasUnread = (item.unread_count ?? 0) > 0;

          return (
            <TouchableOpacity
              style={styles.row}
              onPress={() => router.push(`/messages/${item.id}`)}
              activeOpacity={0.85}
            >
              {other?.avatar_url ? (
                <Image source={{ uri: other.avatar_url }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarText}>
                    {other ? getInitials(other.first_name, other.last_name) : '?'}
                  </Text>
                </View>
              )}
              <View style={styles.rowContent}>
                <View style={styles.rowTop}>
                  <Text style={[styles.name, hasUnread && styles.nameBold]}>
                    {other ? `${other.first_name} ${other.last_name}` : 'Utilisateur'}
                  </Text>
                  {lastMsg && (
                    <Text style={styles.time}>{formatRelative(lastMsg.created_at)}</Text>
                  )}
                </View>
                <View style={styles.rowBottom}>
                  <Text style={[styles.preview, hasUnread && styles.previewBold]} numberOfLines={1}>
                    {lastMsg ? truncate(lastMsg.content, 50) : 'Démarrer la conversation'}
                  </Text>
                  {hasUnread && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{item.unread_count}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <EmptyState
            icon="chatbubbles-outline"
            title="Aucun message"
            description="Vos conversations avec les conducteurs apparaîtront ici."
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base, borderBottomWidth: 1, borderBottomColor: Colors.border },
  title: { fontSize: Typography.fontSize['2xl'], fontWeight: Typography.fontWeight.bold, color: Colors.textPrimary },
  list: { flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md },
  avatar: { width: 50, height: 50, borderRadius: 25 },
  avatarFallback: {
    width: 50, height: 50, borderRadius: 25,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: Colors.white, fontWeight: '700', fontSize: 16 },
  rowContent: { flex: 1, marginLeft: Spacing.md },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  name: { fontSize: Typography.fontSize.base, color: Colors.textPrimary },
  nameBold: { fontWeight: Typography.fontWeight.bold },
  time: { fontSize: 11, color: Colors.textSecondary },
  rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  preview: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, flex: 1 },
  previewBold: { color: Colors.textPrimary, fontWeight: '500' },
  badge: {
    minWidth: 20, height: 20, borderRadius: 10,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: Colors.white, fontSize: 11, fontWeight: '700' },
  separator: { height: 1, backgroundColor: Colors.border, marginLeft: 80 } });
