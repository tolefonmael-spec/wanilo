import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, Linking, Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { bookingService } from '@/services/bookingService';
import { paymentService } from '@/services/paymentService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Booking, PaymentProvider } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatPrice } from '@/utils';
import { WANILO_PAYMENT } from '@/constants';

const PROVIDERS = [
  {
    id: 'mtn_momo' as PaymentProvider,
    name: 'MTN MoMo',
    color: '#FFC107',
    bgColor: '#FFFDE7',
    borderColor: '#FFD54F',
    textColor: '#795548',
    ussd: '*880#',
    desc: 'MTN Mobile Money',
    emoji: '🟡',
  },
  {
    id: 'moov_money' as PaymentProvider,
    name: 'Moov Money',
    color: '#1565C0',
    bgColor: '#E3F2FD',
    borderColor: '#90CAF9',
    textColor: '#0D47A1',
    ussd: '*155#',
    desc: 'Moov Africa Bénin',
    emoji: '🔵',
  },
  {
    id: 'celtis_cash' as PaymentProvider,
    name: 'Celtis Cash',
    color: '#7B1FA2',
    bgColor: '#F3E5F5',
    borderColor: '#CE93D8',
    textColor: '#4A148C',
    ussd: '*125#',
    desc: 'Celtis Telecom Bénin',
    emoji: '🟣',
  },
];

export default function PaymentScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const { profile } = useAuthStore();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [provider, setProvider] = useState(PROVIDERS[0]);
  const [step, setStep] = useState<'choose' | 'instructions' | 'confirm'>('choose');
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    if (!bookingId) return;
    bookingService.getBooking(bookingId).then(setBooking).finally(() => setLoading(false));
  }, [bookingId]);

  if (loading) return (
    <View style={s.center}><ActivityIndicator color={Colors.primary} size="large" /></View>
  );
  if (!booking) return null;

  const trip = booking.trip as any;
  const amount = booking.total_price;
  const commission = Math.round(amount * 0.1);
  const driverAmount = amount - commission;

  const handleOpenApp = () => {
    paymentService.openPaymentApp(provider.id, amount);
    setTimeout(() => setStep('confirm'), 1500);
  };

  const handleConfirmPayment = async () => {
    if (!profile) return;
    setProcessing(true);
    try {
      await paymentService.initiatePayment(
        profile.id,
        trip?.driver_id,
        { booking_id: booking.id, provider: provider.id, phone_number: profile.phone ?? '' },
        amount,
        'XOF'
      );
      setPaid(true);
    } catch (e: any) {
      Alert.alert('Erreur', e.message || 'Erreur lors de la confirmation');
    } finally {
      setProcessing(false);
    }
  };

  if (paid) return (
    <View style={s.successContainer}>
      <View style={s.successIcon}>
        <Ionicons name="checkmark-circle" size={72} color="#10B981" />
      </View>
      <Text style={s.successTitle}>Paiement confirmé !</Text>
      <Text style={s.successSubtitle}>
        Vos {formatPrice(amount)} sont sécurisés par Wanilo jusqu'à la fin du trajet.
        Vous serez remboursé si le trajet n'a pas lieu.
      </Text>
      <View style={s.successCard}>
        <View style={s.successRow}>
          <Text style={s.successLabel}>Montant payé</Text>
          <Text style={s.successValue}>{formatPrice(amount)}</Text>
        </View>
        <View style={s.successRow}>
          <Text style={s.successLabel}>Mode de paiement</Text>
          <Text style={s.successValue}>{provider.name}</Text>
        </View>
        <View style={s.successRow}>
          <Text style={s.successLabel}>Statut</Text>
          <Text style={[s.successValue, { color: '#10B981' }]}>Fonds sécurisés</Text>
        </View>
      </View>
      <TouchableOpacity
        style={s.successBtn}
        onPress={() => router.replace(`/bookings/${booking.id}`)}>
        <Text style={s.successBtnText}>Voir ma réservation</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => step === 'choose' ? router.back() : setStep(step === 'confirm' ? 'instructions' : 'choose')} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>
          {step === 'choose' ? 'Choisir le paiement' : step === 'instructions' ? 'Instructions' : 'Confirmer'}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Récap montant */}
        <View style={s.amountCard}>
          <Text style={s.amountLabel}>Montant à payer</Text>
          <Text style={s.amountValue}>{formatPrice(amount)}</Text>
          <Text style={s.amountSub}>
            {trip?.origin_address?.substring(0,25)}... → {trip?.destination_address?.substring(0,25)}...
          </Text>
        </View>

        {/* Sécurité */}
        <View style={s.securityBadge}>
          <Ionicons name="shield-checkmark" size={18} color="#10B981" />
          <Text style={s.securityText}>
            Paiement 100% sécurisé. Les fonds sont conservés par Wanilo jusqu'à la fin du trajet.
          </Text>
        </View>

        {/* STEP 1 : Choisir le provider */}
        {step === 'choose' && (
          <>
            <Text style={s.stepTitle}>Choisissez votre opérateur</Text>
            {PROVIDERS.map(p => (
              <TouchableOpacity
                key={p.id}
                style={[s.providerCard, provider.id === p.id && { borderColor: p.color, borderWidth: 2.5, backgroundColor: p.bgColor }]}
                onPress={() => setProvider(p)}
                activeOpacity={0.8}>
                <View style={[s.providerEmoji, { backgroundColor: p.bgColor }]}>
                  <Text style={{ fontSize: 28 }}>{p.emoji}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={[s.providerName, { color: provider.id === p.id ? p.color : Colors.textPrimary }]}>
                    {p.name}
                  </Text>
                  <Text style={s.providerDesc}>{p.desc}</Text>
                  <Text style={[s.providerUssd, { color: p.color }]}>Code : {p.ussd}</Text>
                </View>
                <View style={[s.radioOuter, provider.id === p.id && { borderColor: p.color }]}>
                  {provider.id === p.id && <View style={[s.radioInner, { backgroundColor: p.color }]} />}
                </View>
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={s.primaryBtn} onPress={() => setStep('instructions')}>
              <Text style={s.primaryBtnText}>Continuer avec {provider.name}</Text>
              <Ionicons name="arrow-forward" size={18} color="white" />
            </TouchableOpacity>
          </>
        )}

        {/* STEP 2 : Instructions */}
        {step === 'instructions' && (
          <>
            <Text style={s.stepTitle}>Comment payer ?</Text>
            <View style={[s.instructionCard, { borderColor: provider.borderColor }]}>
              <View style={s.instructionHeader}>
                <Text style={{ fontSize: 32 }}>{provider.emoji}</Text>
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Text style={[s.instructionTitle, { color: provider.color }]}>{provider.name}</Text>
                  <Text style={s.instructionDesc}>Envoyez {formatPrice(amount)} sur :</Text>
                </View>
              </View>

              <View style={s.numberBox}>
                <Text style={s.numberLabel}>Numéro Wanilo</Text>
                <Text style={s.numberValue}>{WANILO_PAYMENT.DISPLAY}</Text>
                <Text style={s.numberSub}>Ce numéro reçoit tous les paiements Wanilo</Text>
              </View>

              <View style={s.stepsBox}>
                {[
                  `Ouvrez ${provider.name} ou composez ${provider.ussd}`,
                  `Choisissez "Envoyer de l'argent"`,
                  `Entrez le numéro : ${WANILO_PAYMENT.DISPLAY}`,
                  `Entrez le montant : ${amount.toLocaleString()} FCFA`,
                  `Validez avec votre code PIN`,
                  'Revenez ici et confirmez',
                ].map((step, i) => (
                  <View key={i} style={s.stepItem}>
                    <View style={[s.stepNum, { backgroundColor: provider.bgColor }]}>
                      <Text style={[s.stepNumText, { color: provider.color }]}>{i + 1}</Text>
                    </View>
                    <Text style={s.stepText}>{step}</Text>
                  </View>
                ))}
              </View>
            </View>

            <TouchableOpacity
              style={[s.openAppBtn, { backgroundColor: provider.color }]}
              onPress={handleOpenApp}>
              <Ionicons name="phone-portrait-outline" size={18} color="white" />
              <Text style={s.openAppText}>Ouvrir {provider.name}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={s.manualBtn} onPress={() => setStep('confirm')}>
              <Text style={s.manualBtnText}>J'ai déjà payé → Confirmer</Text>
            </TouchableOpacity>
          </>
        )}

        {/* STEP 3 : Confirmation */}
        {step === 'confirm' && (
          <>
            <Text style={s.stepTitle}>Confirmer le paiement</Text>
            <View style={s.confirmCard}>
              {[
                ['Opérateur', provider.name],
                ['Numéro destinataire', WANILO_PAYMENT.DISPLAY],
                ['Montant envoyé', formatPrice(amount)],
                ['Commission Wanilo (10%)', formatPrice(commission)],
                ['Part conducteur', formatPrice(driverAmount)],
              ].map(([label, value]) => (
                <View key={label} style={s.confirmRow}>
                  <Text style={s.confirmLabel}>{label}</Text>
                  <Text style={[s.confirmValue,
                    label === 'Part conducteur' ? { color: '#10B981', fontWeight: '700' } :
                    label === 'Commission Wanilo (10%)' ? { color: Colors.textSecondary } : {}
                  ]}>{value}</Text>
                </View>
              ))}
            </View>

            <View style={s.warningBox}>
              <Ionicons name="information-circle-outline" size={16} color="#D97706" />
              <Text style={s.warningText}>
                En confirmant, vous attestez avoir effectué le virement de {formatPrice(amount)} sur le numéro Wanilo.
                Toute fausse déclaration entraînera la suspension de votre compte.
              </Text>
            </View>

            <TouchableOpacity
              style={[s.primaryBtn, processing && { opacity: 0.7 }]}
              onPress={handleConfirmPayment}
              disabled={processing}>
              {processing
                ? <ActivityIndicator color="white" />
                : <>
                    <Ionicons name="checkmark-circle-outline" size={18} color="white" />
                    <Text style={s.primaryBtnText}>Confirmer le paiement</Text>
                  </>
              }
            </TouchableOpacity>

            <TouchableOpacity style={s.manualBtn} onPress={() => setStep('instructions')}>
              <Text style={s.manualBtnText}>Retour aux instructions</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.gray100, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.textPrimary },
  content: { padding: Spacing.xl, paddingBottom: 40 },

  amountCard: {
    backgroundColor: Colors.primary, borderRadius: BorderRadius.xl,
    padding: Spacing.xl, alignItems: 'center', marginBottom: Spacing.base,
  },
  amountLabel: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginBottom: 4 },
  amountValue: { fontSize: 36, fontWeight: '900', color: 'white', letterSpacing: -1 },
  amountSub: { fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 6, textAlign: 'center' },

  securityBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#ECFDF5', borderRadius: BorderRadius.md,
    padding: Spacing.md, marginBottom: Spacing.xl, borderWidth: 1, borderColor: '#6EE7B7',
  },
  securityText: { flex: 1, fontSize: 12, color: '#065F46', marginLeft: 8, lineHeight: 17 },

  stepTitle: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.base },

  providerCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: BorderRadius.lg,
    padding: Spacing.base, marginBottom: Spacing.sm,
    borderWidth: 1.5, borderColor: Colors.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  providerEmoji: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  providerName: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  providerDesc: { fontSize: 11, color: Colors.textSecondary },
  providerUssd: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  radioOuter: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  radioInner: { width: 11, height: 11, borderRadius: 6 },

  instructionCard: {
    backgroundColor: Colors.white, borderRadius: BorderRadius.xl,
    padding: Spacing.base, borderWidth: 2, marginBottom: Spacing.base,
  },
  instructionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.base, paddingBottom: Spacing.base, borderBottomWidth: 1, borderBottomColor: Colors.border },
  instructionTitle: { fontSize: 16, fontWeight: '800' },
  instructionDesc: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  numberBox: {
    backgroundColor: '#F8F9FF', borderRadius: BorderRadius.md,
    padding: Spacing.base, alignItems: 'center', marginBottom: Spacing.base,
    borderWidth: 1, borderColor: '#E0E3FF',
  },
  numberLabel: { fontSize: 11, color: Colors.textSecondary, marginBottom: 4 },
  numberValue: { fontSize: 22, fontWeight: '900', color: Colors.primary, letterSpacing: 1 },
  numberSub: { fontSize: 10, color: Colors.gray400, marginTop: 4, textAlign: 'center' },
  stepsBox: { marginTop: Spacing.sm },
  stepItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  stepNum: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 10, flexShrink: 0 },
  stepNumText: { fontSize: 12, fontWeight: '800' },
  stepText: { flex: 1, fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },

  openAppBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: BorderRadius.xl, padding: 15, marginBottom: Spacing.sm,
  },
  openAppText: { color: 'white', fontSize: 15, fontWeight: '700', marginLeft: 8 },

  manualBtn: { alignItems: 'center', paddingVertical: 12 },
  manualBtnText: { color: Colors.primary, fontWeight: '600', fontSize: 13 },

  confirmCard: {
    backgroundColor: Colors.white, borderRadius: BorderRadius.xl,
    padding: Spacing.base, marginBottom: Spacing.base,
    borderWidth: 1, borderColor: Colors.border,
  },
  confirmRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.gray50 },
  confirmLabel: { fontSize: 13, color: Colors.textSecondary },
  confirmValue: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },

  warningBox: {
    flexDirection: 'row', backgroundColor: '#FFFBEB',
    borderRadius: BorderRadius.md, padding: Spacing.md,
    marginBottom: Spacing.base, borderWidth: 1, borderColor: '#FCD34D',
  },
  warningText: { flex: 1, fontSize: 11, color: '#92400E', lineHeight: 17, marginLeft: 8 },

  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primary, borderRadius: BorderRadius.xl,
    padding: 15, marginBottom: Spacing.sm,
  },
  primaryBtnText: { color: 'white', fontSize: 15, fontWeight: '700', marginLeft: 8 },

  // Succès
  successContainer: { flex: 1, backgroundColor: Colors.white, padding: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  successIcon: { marginBottom: Spacing.xl },
  successTitle: { fontSize: 26, fontWeight: '900', color: Colors.textPrimary, marginBottom: Spacing.md, textAlign: 'center' },
  successSubtitle: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: Spacing.xl },
  successCard: { width: '100%', backgroundColor: Colors.gray50, borderRadius: BorderRadius.xl, padding: Spacing.base, marginBottom: Spacing.xl, borderWidth: 1, borderColor: Colors.border },
  successRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.border },
  successLabel: { fontSize: 13, color: Colors.textSecondary },
  successValue: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },
  successBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.xl, paddingVertical: 15, paddingHorizontal: 40, width: '100%', alignItems: 'center' },
  successBtnText: { color: 'white', fontSize: 15, fontWeight: '700' },
});
