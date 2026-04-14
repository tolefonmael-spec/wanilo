import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { driverService } from '@/services/driverService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { DriverApplication } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatDate } from '@/utils';

const STATUS_CONFIG = {
  pending: {
    icon: 'time-outline' as const, color: Colors.warning, bg: Colors.warningLight,
    title: 'Dossier en cours d\'examen',
    desc: 'Notre équipe examine votre dossier. Vous serez notifié sous 24 à 48h.' },
  approved: {
    icon: 'checkmark-circle-outline' as const, color: Colors.success, bg: Colors.successLight,
    title: 'Dossier approuvé ! 🎉',
    desc: 'Félicitations ! Votre compte conducteur est actif. Vous pouvez publier des trajets.' },
  rejected: {
    icon: 'close-circle-outline' as const, color: Colors.error, bg: Colors.errorLight,
    title: 'Dossier refusé',
    desc: 'Votre demande n\'a pas été approuvée. Consultez le motif ci-dessous et soumettez un nouveau dossier.' } };

export default function DriverStatusScreen() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuthStore();
  const [application, setApplication] = useState<DriverApplication | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = async () => {
    if (!profile) return;
    const app = await driverService.getApplication(profile.id);
    setApplication(app);
    setIsLoading(false);
    // Rafraîchir le profil aussi
    await refreshProfile();
  };

  useEffect(() => {
    load();
  }, [profile?.id]);

  useEffect(() => {
    if (!profile?.id) return;
    const unsub = driverService.subscribeToMyApplication(profile.id, (updated) => {
      setApplication(updated);
      refreshProfile();
    });
    return () => { unsub(); };
  }, [profile?.id]);

  if (isLoading) return <View style={s.center}><ActivityIndicator color={Colors.primary} size="large" /></View>;

  if (!application) {
    return (
      <View style={s.container}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <View style={s.center}>
          <Ionicons name="document-outline" size={56} color={Colors.gray300} />
          <Text style={s.emptyTitle}>Aucune demande trouvée</Text>
          <Button label="Soumettre une demande" onPress={() => router.push('/driver/apply')}
            style={{ marginTop: Spacing.xl, width: 240 }} />
        </View>
      </View>
    );
  }

  const cfg = STATUS_CONFIG[application.status];

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
        <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
      </TouchableOpacity>

      <Text style={s.pageTitle}>Statut conducteur</Text>

      {/* Status card */}
      <View style={[s.statusCard, { backgroundColor: cfg.bg, borderColor: cfg.color }]}>
        <Ionicons name={cfg.icon} size={52} color={cfg.color} />
        <Text style={[s.statusTitle, { color: cfg.color }]}>{cfg.title}</Text>
        <Text style={s.statusDesc}>{cfg.desc}</Text>
      </View>

      {/* Message de l'admin (correction demandée) */}
      {application.admin_message && (
        <View style={s.adminMessageBox}>
          <View style={s.adminMessageHeader}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color={Colors.primary} />
            <Text style={s.adminMessageTitle}>Message de l'équipe Wanilo</Text>
          </View>
          <Text style={s.adminMessageText}>{application.admin_message}</Text>
          {application.status === 'pending' && (
            <TouchableOpacity style={s.resubmitBtn} onPress={() => router.push('/driver/apply')}>
              <Ionicons name="refresh-outline" size={16} color={Colors.primary} />
              <Text style={s.resubmitText}>Mettre à jour mon dossier</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Motif de refus */}
      {application.rejection_reason && (
        <View style={s.rejectionBox}>
          <Text style={s.rejectionLabel}>Motif du refus :</Text>
          <Text style={s.rejectionText}>{application.rejection_reason}</Text>
        </View>
      )}

      {/* Timeline */}
      <View style={s.timeline}>
        <Text style={s.timelineTitle}>Historique</Text>
        <View style={s.timelineItem}>
          <View style={[s.timelineDot, { backgroundColor: Colors.primary }]} />
          <Text style={s.timelineText}>Dossier soumis le {formatDate(application.created_at)}</Text>
        </View>
        {application.reviewed_at && (
          <View style={s.timelineItem}>
            <View style={[s.timelineDot, { backgroundColor: cfg.color }]} />
            <Text style={s.timelineText}>
              {application.status === 'approved' ? 'Approuvé' : 'Examiné'} le {formatDate(application.reviewed_at)}
            </Text>
          </View>
        )}
      </View>

      {/* Actions */}
      {application.status === 'rejected' && (
        <Button label="Soumettre un nouveau dossier"
          onPress={() => router.push('/driver/apply')} fullWidth style={{ marginTop: Spacing.xl }} />
      )}
      {application.status === 'approved' && (
        <Button label="Publier mon premier trajet"
          onPress={() => router.push('/(driver)/create-trip')} fullWidth style={{ marginTop: Spacing.xl }} />
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  content: { paddingHorizontal: Spacing.xl, paddingTop: 56, paddingBottom: 60 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  backBtn: { marginBottom: Spacing.lg, alignSelf: 'flex-start' },
  pageTitle: { fontSize: Typography.fontSize['2xl'], fontWeight: '800', color: Colors.textPrimary, marginBottom: Spacing.xl },
  statusCard: {
    borderRadius: BorderRadius.xl, borderWidth: 1.5, padding: Spacing.xl,
    alignItems: 'center', marginBottom: Spacing.lg },
  statusTitle: { fontSize: Typography.fontSize.lg, fontWeight: '800', textAlign: 'center' },
  statusDesc: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  adminMessageBox: {
    backgroundColor: '#EEF0FF', borderRadius: BorderRadius.xl, borderWidth: 1.5,
    borderColor: Colors.primary, padding: Spacing.base, marginBottom: Spacing.lg },
  adminMessageHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  adminMessageTitle: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.primary },
  adminMessageText: { fontSize: Typography.fontSize.sm, color: Colors.textPrimary, lineHeight: 20 },
  resubmitBtn: {
    flexDirection: 'row', alignItems: 'center', 
    marginTop: Spacing.md, alignSelf: 'flex-start',
    backgroundColor: Colors.white, borderRadius: BorderRadius.full,
    paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: Colors.primary },
  resubmitText: { fontSize: 13, color: Colors.primary, fontWeight: '600' },
  rejectionBox: {
    backgroundColor: Colors.errorLight, borderRadius: BorderRadius.md,
    padding: Spacing.md, marginBottom: Spacing.lg },
  rejectionLabel: { fontSize: 12, fontWeight: '700', color: Colors.error, marginBottom: 4 },
  rejectionText: { fontSize: Typography.fontSize.sm, color: Colors.textPrimary },
  timeline: { marginTop: Spacing.sm },
  timelineTitle: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 },
  timelineItem: { flexDirection: 'row', alignItems: 'center' },
  timelineDot: { width: 10, height: 10, borderRadius: 5 },
  timelineText: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary },
  emptyTitle: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.textPrimary, marginTop: Spacing.md } });
