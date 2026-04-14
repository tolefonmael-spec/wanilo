import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Alert, ScrollView, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StarRating } from '@/components/common/StarRating';
import { reviewService } from '@/services/reviewService';
import { bookingService } from '@/services/bookingService';
import { paymentService } from '@/services/paymentService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Booking, PaymentProvider } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatPrice } from '@/utils';
import { WANILO_PAYMENT } from '@/constants';

const TIP_AMOUNTS = [500, 1000, 2000, 5000];
const TIP_PROVIDERS: { id: PaymentProvider; name: string; color: string; emoji: string }[] = [
  { id: 'mtn_momo', name: 'MTN MoMo', color: '#FFC107', emoji: '🟡' },
  { id: 'moov_money', name: 'Moov Money', color: '#1565C0', emoji: '🔵' },
  { id: 'celtis_cash', name: 'Celtis Cash', color: '#7B1FA2', emoji: '🟣' },
];

const RATING_LABELS = ['', 'Très mauvais 😞', 'Mauvais 😐', 'Correct 🙂', 'Bien 😊', 'Excellent ⭐'];
const QUICK_COMMENTS = [
  'Très ponctuel', 'Conduite agréable', 'Très sympa', 'Voiture propre',
  'Bon communicant', 'Je recommande', 'Parfait !',
];

export default function ReviewScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const { profile } = useAuthStore();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loadingBooking, setLoadingBooking] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<'review' | 'tip' | 'done'>('review');
  const [tipAmount, setTipAmount] = useState(0);
  const [customTip, setCustomTip] = useState('');
  const [tipProvider, setTipProvider] = useState(TIP_PROVIDERS[0]);
  const [sendingTip, setSendingTip] = useState(false);

  useEffect(() => {
    if (!bookingId) return;
    bookingService.getBooking(bookingId).then(setBooking).finally(() => setLoadingBooking(false));
  }, [bookingId]);

  const isPassenger = profile?.id === booking?.passenger_id;
  const reviewedId = isPassenger ? (booking?.trip as any)?.driver_id : booking?.passenger_id;
  const driver = (booking?.trip as any)?.driver;

  const handleSubmitReview = async () => {
    if (!profile || !bookingId || !reviewedId || !booking?.trip_id) {
      Alert.alert('Erreur', 'Informations manquantes.');
      return;
    }
    setIsLoading(true);
    try {
      await reviewService.submitReview(profile.id, {
        booking_id: bookingId,
        trip_id: booking.trip_id,
        reviewed_id: reviewedId,
        rating,
        comment: comment.trim() || undefined,
      });
      setStep('tip');
    } catch (e: any) {
      if (e.message?.includes('déjà noté')) {
        setStep('tip');
      } else {
        Alert.alert('Erreur', e.message || 'Soumission échouée');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendTip = async () => {
    const amount = tipAmount > 0 ? tipAmount : parseInt(customTip) || 0;
    if (amount < 100) { Alert.alert('Montant invalide', 'Minimum 100 FCFA'); return; }
    if (!profile || !booking) return;
    setSendingTip(true);
    try {
      await paymentService.sendTip(
        profile.id,
        reviewedId!,
        bookingId!,
        amount,
        tipProvider.id,
        comment || undefined,
      );
      setStep('done');
    } catch {}
    finally { setSendingTip(false); }
  };

  const skipTip = () => setStep('done');

  if (loadingBooking) return (
    <View style={s.center}><ActivityIndicator color={Colors.primary} size="large" /></View>
  );

  if (!booking || booking.status !== 'completed') return (
    <View style={s.center}>
      <Text style={s.errorText}>Trajet non terminé.</Text>
      <TouchableOpacity onPress={() => router.back()} style={s.errorBtn}>
        <Text style={s.errorBtnText}>Retour</Text>
      </TouchableOpacity>
    </View>
  );

  // Écran terminé
  if (step === 'done') return (
    <View style={s.doneContainer}>
      <Ionicons name="checkmark-circle" size={80} color="#10B981" />
      <Text style={s.doneTitle}>Merci !</Text>
      <Text style={s.doneSub}>Votre avis aide la communauté Wanilo.</Text>
      <TouchableOpacity style={s.doneBtn} onPress={() => router.replace('/(tabs)/home')}>
        <Text style={s.doneBtnText}>Retour à l'accueil</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.closeBtn}>
          <Ionicons name="close" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>
          {step === 'review' ? 'Laisser un avis' : 'Laisser un pourboire'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {step === 'review' && (
          <>
            <View style={s.driverCard}>
              <View style={s.driverAvatar}>
                <Text style={s.driverAvatarText}>
                  {driver?.first_name?.[0]?.toUpperCase() ?? '?'}
                </Text>
              </View>
              <View style={{ marginLeft: 12 }}>
                <Text style={s.driverName}>{driver?.first_name} {driver?.last_name}</Text>
                <Text style={s.driverSub}>Votre conducteur</Text>
              </View>
            </View>

            <View style={s.ratingSection}>
              <Text style={s.ratingQuestion}>Comment s'est passé le trajet ?</Text>
              <View style={s.starsRow}>
                {[1,2,3,4,5].map(v => (
                  <TouchableOpacity key={v} onPress={() => setRating(v)} style={s.starBtn}>
                    <Ionicons
                      name={v <= rating ? 'star' : 'star-outline'}
                      size={44}
                      color={v <= rating ? '#F59E0B' : Colors.gray300}
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={s.ratingLabel}>{RATING_LABELS[rating]}</Text>
            </View>

            <Text style={s.sectionLabel}>Commentaire rapide</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.base }}>
              <View style={{ flexDirection: 'row', paddingBottom: 4 }}>
                {QUICK_COMMENTS.map(q => (
                  <TouchableOpacity
                    key={q}
                    style={[s.quickChip, comment.includes(q) && s.quickChipActive]}
                    onPress={() => setComment(prev => prev.includes(q) ? prev.replace(q, '').trim() : (prev + ' ' + q).trim())}>
                    <Text style={[s.quickChipText, comment.includes(q) && s.quickChipTextActive]}>{q}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text style={s.sectionLabel}>Commentaire détaillé (optionnel)</Text>
            <TextInput
              style={s.commentInput}
              placeholder="Partagez votre expérience..."
              placeholderTextColor={Colors.gray400}
              multiline maxLength={300}
              value={comment} onChangeText={setComment}
              textAlignVertical="top"
            />
            <Text style={s.charCount}>{comment.length}/300</Text>

            <TouchableOpacity
              style={[s.submitBtn, isLoading && { opacity: 0.7 }]}
              onPress={handleSubmitReview}
              disabled={isLoading}>
              {isLoading
                ? <ActivityIndicator color="white" />
                : <><Ionicons name="send" size={18} color="white" /><Text style={s.submitBtnText}>Publier l'avis</Text></>
              }
            </TouchableOpacity>

            <TouchableOpacity style={s.skipBtn} onPress={() => setStep('tip')}>
              <Text style={s.skipBtnText}>Passer cette étape</Text>
            </TouchableOpacity>
          </>
        )}

        {step === 'tip' && (
          <>
            <View style={s.tipHeader}>
              <Text style={s.tipEmoji}>💝</Text>
              <Text style={s.tipTitle}>Laisser un pourboire ?</Text>
              <Text style={s.tipSub}>
                {driver?.first_name} a assuré un bon trajet.{'\n'}
                Un petit geste est toujours apprécié !
              </Text>
            </View>

            <Text style={s.sectionLabel}>Montant du pourboire</Text>
            <View style={s.tipAmounts}>
              {TIP_AMOUNTS.map(a => (
                <TouchableOpacity
                  key={a}
                  style={[s.tipAmountBtn, tipAmount === a && s.tipAmountBtnActive]}
                  onPress={() => { setTipAmount(a); setCustomTip(''); }}>
                  <Text style={[s.tipAmountText, tipAmount === a && s.tipAmountTextActive]}>
                    {formatPrice(a)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.sectionLabel}>Ou montant libre</Text>
            <View style={s.customTipRow}>
              <TextInput
                style={s.customTipInput}
                placeholder="Ex: 3000"
                keyboardType="numeric"
                value={customTip}
                onChangeText={v => { setCustomTip(v); setTipAmount(0); }}
                placeholderTextColor={Colors.gray400}
              />
              <Text style={s.customTipCurrency}>FCFA</Text>
            </View>

            <Text style={s.sectionLabel}>Mode de paiement</Text>
            {TIP_PROVIDERS.map(p => (
              <TouchableOpacity
                key={p.id}
                style={[s.tipProviderBtn, tipProvider.id === p.id && { borderColor: p.color, borderWidth: 2 }]}
                onPress={() => setTipProvider(p)}>
                <Text style={{ fontSize: 22, marginRight: 10 }}>{p.emoji}</Text>
                <Text style={[s.tipProviderName, tipProvider.id === p.id && { color: p.color }]}>{p.name}</Text>
                <View style={{ flex: 1 }} />
                {tipProvider.id === p.id && <Ionicons name="checkmark-circle" size={20} color={p.color} />}
              </TouchableOpacity>
            ))}

            <View style={s.tipInfoBox}>
              <Ionicons name="information-circle-outline" size={16} color={Colors.primary} />
              <Text style={s.tipInfoText}>
                Le pourboire est envoyé sur le numéro Wanilo ({WANILO_PAYMENT.DISPLAY}).
                Wanilo s'occupe de le transmettre au conducteur.
              </Text>
            </View>

            <TouchableOpacity
              style={[s.submitBtn, { backgroundColor: '#F59E0B' }, sendingTip && { opacity: 0.7 }]}
              onPress={handleSendTip}
              disabled={sendingTip}>
              {sendingTip
                ? <ActivityIndicator color="white" />
                : <><Ionicons name="gift-outline" size={18} color="white" /><Text style={s.submitBtnText}>Envoyer le pourboire</Text></>
              }
            </TouchableOpacity>

            <TouchableOpacity style={s.skipBtn} onPress={skipTip}>
              <Text style={s.skipBtnText}>Non merci, passer</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.gray100, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.textPrimary },
  content: { padding: Spacing.xl, paddingBottom: 40 },
  errorText: { color: Colors.textSecondary, textAlign: 'center', marginBottom: 12 },
  errorBtn: { padding: Spacing.md },
  errorBtnText: { color: Colors.primary, fontWeight: '600' },

  driverCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: BorderRadius.xl,
    padding: Spacing.base, marginBottom: Spacing.xl,
    borderWidth: 1, borderColor: Colors.border,
  },
  driverAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  driverAvatarText: { color: 'white', fontSize: 20, fontWeight: '800' },
  driverName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  driverSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },

  ratingSection: { alignItems: 'center', marginBottom: Spacing.xl },
  ratingQuestion: { fontSize: Typography.fontSize.xl, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center', marginBottom: Spacing.xl },
  starsRow: { flexDirection: 'row', marginBottom: Spacing.md },
  starBtn: { padding: 4 },
  ratingLabel: { fontSize: Typography.fontSize.base, color: Colors.primary, fontWeight: '700', minHeight: 24 },

  sectionLabel: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.sm },

  quickChip: { backgroundColor: Colors.white, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, marginRight: 8, borderWidth: 1.5, borderColor: Colors.border },
  quickChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  quickChipText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  quickChipTextActive: { color: 'white' },

  commentInput: {
    backgroundColor: Colors.white, borderRadius: BorderRadius.lg,
    borderWidth: 1.5, borderColor: Colors.border,
    padding: Spacing.md, height: 120,
    fontSize: Typography.fontSize.base, color: Colors.textPrimary,
  },
  charCount: { fontSize: 11, color: Colors.gray400, alignSelf: 'flex-end', marginTop: 4, marginBottom: Spacing.xl },

  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primary, borderRadius: BorderRadius.xl,
    paddingVertical: 15, marginBottom: Spacing.sm,
  },
  submitBtnText: { color: 'white', fontSize: 15, fontWeight: '700', marginLeft: 8 },
  skipBtn: { alignItems: 'center', paddingVertical: 12 },
  skipBtnText: { color: Colors.textSecondary, fontSize: 13 },

  // Tip
  tipHeader: { alignItems: 'center', marginBottom: Spacing.xl },
  tipEmoji: { fontSize: 56, marginBottom: Spacing.md },
  tipTitle: { fontSize: 22, fontWeight: '900', color: Colors.textPrimary, marginBottom: 8, textAlign: 'center' },
  tipSub: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },

  tipAmounts: { flexDirection: 'row', marginBottom: Spacing.base, justifyContent: 'space-between' },
  tipAmountBtn: {
    flex: 1, marginHorizontal: 4,
    backgroundColor: Colors.white, borderRadius: BorderRadius.md,
    paddingVertical: 12, alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.border,
  },
  tipAmountBtnActive: { backgroundColor: '#FFF7ED', borderColor: '#F59E0B' },
  tipAmountText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  tipAmountTextActive: { color: '#D97706' },

  customTipRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: BorderRadius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, marginBottom: Spacing.xl,
  },
  customTipInput: { flex: 1, fontSize: 18, fontWeight: '700', paddingVertical: 12, color: Colors.textPrimary },
  customTipCurrency: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },

  tipProviderBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: BorderRadius.md,
    padding: Spacing.base, marginBottom: Spacing.sm,
    borderWidth: 1.5, borderColor: Colors.border,
  },
  tipProviderName: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },

  tipInfoBox: {
    flexDirection: 'row', backgroundColor: '#EEF0FF',
    borderRadius: BorderRadius.md, padding: Spacing.md,
    marginTop: Spacing.sm, marginBottom: Spacing.xl,
    borderWidth: 1, borderColor: '#C7D2FE',
  },
  tipInfoText: { flex: 1, fontSize: 11, color: '#3730A3', lineHeight: 16, marginLeft: 8 },

  // Done
  doneContainer: { flex: 1, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  doneTitle: { fontSize: 28, fontWeight: '900', color: Colors.textPrimary, marginTop: Spacing.xl, marginBottom: Spacing.md },
  doneSub: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: Spacing.xl },
  doneBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.xl, paddingVertical: 15, paddingHorizontal: 48 },
  doneBtnText: { color: 'white', fontSize: 15, fontWeight: '700' },
});
