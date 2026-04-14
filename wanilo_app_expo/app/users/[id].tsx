import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Image, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StarRating } from '@/components/common/StarRating';
import { profileService } from '@/services/profileService';
import { reviewService } from '@/services/reviewService';
import { Profile, Review } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { getInitials, formatDate, formatRelative } from '@/utils';

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<Partial<Profile> | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      profileService.getUserPublicProfile(id),
      reviewService.getUserReviews(id).catch(() => []),
    ]).then(([p, r]) => {
      setProfile(p);
      setReviews(Array.isArray(r) ? r : []);
    }).finally(() => setIsLoading(false));
  }, [id]);

  if (isLoading) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={s.center}>
        <Text style={{ color: Colors.textSecondary }}>Profil introuvable</Text>
      </View>
    );
  }

  return (
    <ScrollView style={s.container} showsVerticalScrollIndicator={false}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Profil</Text>
        <View style={{ width: 30 }} />
      </View>

      <View style={s.profileCard}>
        {profile.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={s.avatar} />
        ) : (
          <View style={s.avatarFallback}>
            <Text style={s.avatarText}>
              {profile.first_name && profile.last_name
                ? getInitials(profile.first_name, profile.last_name) : '?'}
            </Text>
          </View>
        )}

        <Text style={s.name}>{profile.first_name} {profile.last_name}</Text>

        {profile.is_driver_verified ? (
          <View style={s.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={14} color={Colors.primary} />
            <Text style={s.verifiedText}>Conducteur verifie</Text>
          </View>
        ) : null}

        {profile.average_rating && profile.average_rating > 0 ? (
          <View style={s.ratingRow}>
            <StarRating value={Math.round(profile.average_rating)} size={16} readonly />
            <Text style={s.ratingValue}>{profile.average_rating.toFixed(1)}</Text>
          </View>
        ) : null}

        <View style={s.statsRow}>
          <View style={s.statItem}>
            <Text style={s.statValue}>{profile.total_trips ?? 0}</Text>
            <Text style={s.statLabel}>Trajets</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.statItem}>
            <Text style={s.statValue}>{reviews.length}</Text>
            <Text style={s.statLabel}>Avis</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.statItem}>
            <Text style={s.statValue}>{profile.average_rating ? profile.average_rating.toFixed(1) : '--'}</Text>
            <Text style={s.statLabel}>Note</Text>
          </View>
        </View>

        {profile.created_at ? (
          <Text style={s.memberSince}>Membre depuis {formatDate(profile.created_at)}</Text>
        ) : null}
      </View>

      <View style={s.section}>
        <Text style={s.sectionTitle}>Avis ({reviews.length})</Text>
        {reviews.length === 0 ? (
          <View style={s.emptyBox}>
            <Ionicons name="star-outline" size={32} color={Colors.gray300} />
            <Text style={s.emptyText}>Aucun avis pour l'instant</Text>
          </View>
        ) : (
          reviews.map((review) => (
            <View key={review.id} style={s.reviewCard}>
              <View style={s.reviewHeader}>
                <View style={s.reviewLeft}>
                  {review.reviewer?.avatar_url ? (
                    <Image source={{ uri: review.reviewer.avatar_url }} style={s.reviewerAvatar} />
                  ) : (
                    <View style={s.reviewerFallback}>
                      <Text style={s.reviewerFallbackText}>
                        {review.reviewer ? getInitials(review.reviewer.first_name, review.reviewer.last_name) : '?'}
                      </Text>
                    </View>
                  )}
                  <View style={s.reviewerInfo}>
                    <Text style={s.reviewerName}>
                      {review.reviewer ? `${review.reviewer.first_name} ${review.reviewer.last_name}` : 'Utilisateur'}
                    </Text>
                    <View style={{ marginTop: 2 }}>
                      <StarRating value={review.rating} size={12} readonly />
                    </View>
                  </View>
                </View>
                <Text style={s.reviewDate}>{formatRelative(review.created_at)}</Text>
              </View>
              {review.comment ? (
                <Text style={s.reviewComment}>{review.comment}</Text>
              ) : null}
            </View>
          ))
        )}
      </View>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.textPrimary },
  profileCard: {
    backgroundColor: Colors.white, alignItems: 'center',
    paddingTop: Spacing.xl, paddingBottom: Spacing.xl, paddingHorizontal: Spacing.xl,
    borderBottomWidth: 1, borderBottomColor: Colors.border },
  avatar: { width: 90, height: 90, borderRadius: 45, marginBottom: 12 },
  avatarFallback: {
    width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { color: Colors.white, fontWeight: '800', fontSize: 30 },
  name: {
    fontSize: Typography.fontSize.xl, fontWeight: '800',
    color: Colors.textPrimary, marginBottom: 6, textAlign: 'center' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  verifiedText: { fontSize: 12, color: Colors.primary, fontWeight: '600', marginLeft: 4 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  ratingValue: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary, marginLeft: 6 },
  statsRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.gray50,
    borderRadius: BorderRadius.xl, paddingVertical: Spacing.md, paddingHorizontal: Spacing.xl,
    width: '100%', justifyContent: 'space-around', marginBottom: 12 },
  statItem: { alignItems: 'center' },
  statValue: { fontSize: Typography.fontSize.xl, fontWeight: '800', color: Colors.textPrimary, marginBottom: 2 },
  statLabel: { fontSize: 11, color: Colors.textSecondary },
  statDivider: { width: 1, height: 32, backgroundColor: Colors.border },
  memberSince: { fontSize: 12, color: Colors.gray400, marginTop: 4 },
  section: { padding: Spacing.xl },
  sectionTitle: {
    fontSize: Typography.fontSize.base, fontWeight: '700',
    color: Colors.textPrimary, marginBottom: Spacing.md },
  emptyBox: {
    alignItems: 'center', paddingVertical: 32,
    backgroundColor: Colors.white, borderRadius: BorderRadius.xl },
  emptyText: { fontSize: 14, color: Colors.textSecondary, marginTop: 10 },
  reviewCard: {
    backgroundColor: Colors.white, borderRadius: BorderRadius.xl,
    padding: Spacing.base, marginBottom: Spacing.md,
    shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  reviewHeader: {
    flexDirection: 'row', alignItems: 'flex-start',
    justifyContent: 'space-between', marginBottom: 8 },
  reviewLeft: { flexDirection: 'row', alignItems: 'flex-start', flex: 1 },
  reviewerAvatar: { width: 36, height: 36, borderRadius: 18, marginRight: 10 },
  reviewerFallback: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  reviewerFallbackText: { color: Colors.white, fontWeight: '700', fontSize: 12 },
  reviewerInfo: { flex: 1 },
  reviewerName: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary, marginBottom: 2 },
  reviewDate: { fontSize: 11, color: Colors.gray400 },
  reviewComment: { fontSize: 13, color: Colors.textSecondary, lineHeight: 20 } });
