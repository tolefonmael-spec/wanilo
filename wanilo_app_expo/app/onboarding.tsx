import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, FlatList, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { WaniloLogo } from '@/components/common/WaniloLogo';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1', icon: 'car-sport-outline' as const,
    title: 'Voyagez ensemble,\néconomisez plus',
    description: 'Wanilo connecte passagers et conducteurs pour des trajets partagés sécurisés et abordables partout au Bénin.' },
  {
    id: '2', icon: 'shield-checkmark-outline' as const,
    title: 'Sécurité avant\ntout',
    description: 'Chaque utilisateur est vérifié par pièce d\'identité officielle. Voyagez en confiance avec des profils validés.' },
  {
    id: '3', icon: 'wallet-outline' as const,
    title: 'Paiement sécurisé\net simple',
    description: 'Payez via Flooz, MTN MoMo ou Celtis Money. Votre argent est sécurisé jusqu\'à la fin du trajet.' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const flatListRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showRoleChoice, setShowRoleChoice] = useState(false);

  const goNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
      setCurrentIndex((i) => i + 1);
    } else {
      setShowRoleChoice(true);
    }
  };

  if (showRoleChoice) {
    return (
      <LinearGradient colors={['#1A1E9E', '#2B2FDE', '#5558F0']} style={styles.container}>
        <View style={styles.roleContainer}>
          <WaniloLogo size={44} variant="white" />
          <Text style={styles.roleTitle}>Qui êtes-vous ?</Text>
          <Text style={styles.roleSubtitle}>Choisissez votre profil pour commencer</Text>

          <TouchableOpacity style={styles.roleCard} onPress={() => router.replace('/auth/register?role=passenger')} activeOpacity={0.85}>
            <View style={[styles.roleIcon, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
              <Ionicons name="person-outline" size={32} color={Colors.white} />
            </View>
            <View style={styles.roleInfo}>
              <Text style={styles.roleCardTitle}>Passager</Text>
              <Text style={styles.roleCardDesc}>Trouvez des trajets et voyagez en toute sécurité</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.6)" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.roleCard} onPress={() => router.replace('/auth/register?role=driver')} activeOpacity={0.85}>
            <View style={[styles.roleIcon, { backgroundColor: 'rgba(0,200,150,0.25)' }]}>
              <Ionicons name="car-sport-outline" size={32} color="#00C896" />
            </View>
            <View style={styles.roleInfo}>
              <Text style={styles.roleCardTitle}>Conducteur</Text>
              <Text style={styles.roleCardDesc}>Proposez des trajets et gagnez de l'argent</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.6)" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.loginRow} onPress={() => router.replace('/auth/login')}>
            <Text style={styles.loginRowText}>Déjà un compte ? <Text style={{ fontWeight: '700' }}>Se connecter</Text></Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#1A1E9E', '#2B2FDE', '#5558F0']} style={styles.container}>
      <View style={styles.logoContainer}>
        <WaniloLogo size={40} variant="white" />
      </View>

      <FlatList
        ref={flatListRef}
        data={SLIDES}
        horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEnabled={false}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <View style={styles.iconCircle}>
              <Ionicons name={item.icon} size={56} color={Colors.white} />
            </View>
            <Text style={styles.slideTitle}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        )}
      />

      <View style={styles.dots}>
        {SLIDES.map((_, i) => (
          <View key={i} style={[styles.dot, i === currentIndex && styles.dotActive]} />
        ))}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.btnPrimary} onPress={goNext} activeOpacity={0.85}>
          <Text style={styles.btnPrimaryText}>
            {currentIndex === SLIDES.length - 1 ? 'Commencer' : 'Suivant'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setShowRoleChoice(true)} style={styles.skipBtn}>
          <Text style={styles.skipText}>Passer</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  logoContainer: { paddingTop: 60, paddingHorizontal: Spacing.xl },
  slide: { width, paddingHorizontal: Spacing['2xl'], paddingTop: 60, alignItems: 'center' },
  iconCircle: {
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center', marginBottom: Spacing['2xl'] },
  slideTitle: { fontSize: Typography.fontSize['3xl'], fontWeight: Typography.fontWeight.bold, color: Colors.white, textAlign: 'center', lineHeight: 36, marginBottom: Spacing.base },
  description: { fontSize: Typography.fontSize.base, color: 'rgba(255,255,255,0.8)', textAlign: 'center', lineHeight: 24 },
  dots: { flexDirection: 'row', justifyContent: 'center', marginVertical: Spacing.xl },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)' },
  dotActive: { width: 24, backgroundColor: Colors.white },
  actions: { paddingHorizontal: Spacing.xl, paddingBottom: 48 },
  btnPrimary: {
    backgroundColor: Colors.white, borderRadius: BorderRadius.lg,
    paddingVertical: 14, alignItems: 'center' },
  btnPrimaryText: { color: Colors.primary, fontWeight: '700', fontSize: Typography.fontSize.base },
  skipBtn: { alignItems: 'center', paddingVertical: Spacing.sm },
  skipText: { color: 'rgba(255,255,255,0.6)', fontSize: Typography.fontSize.sm },

  // Role choice
  roleContainer: { flex: 1, paddingHorizontal: Spacing.xl, paddingTop: 70, paddingBottom: 40 },
  roleTitle: { fontSize: Typography.fontSize['3xl'], fontWeight: '800', color: Colors.white, marginTop: Spacing.xl, marginBottom: Spacing.sm },
  roleSubtitle: { fontSize: Typography.fontSize.base, color: 'rgba(255,255,255,0.7)', marginBottom: Spacing['2xl'] },
  roleCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: BorderRadius.xl, padding: Spacing.base,
    marginBottom: Spacing.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  roleIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md },
  roleInfo: { flex: 1 },
  roleCardTitle: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.white, marginBottom: 3 },
  roleCardDesc: { fontSize: Typography.fontSize.sm, color: 'rgba(255,255,255,0.65)', lineHeight: 18 },
  loginRow: { alignItems: 'center', marginTop: Spacing.xl },
  loginRowText: { color: 'rgba(255,255,255,0.7)', fontSize: Typography.fontSize.sm } });
