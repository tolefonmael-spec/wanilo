import { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';

export default function PendingScreen() {
  const router = useRouter();
  const { profile, logout, refreshProfile } = useAuthStore();

  // Écouter en temps réel si l'admin valide le compte
  useEffect(() => {
    const interval = setInterval(async () => {
      await refreshProfile();
    }, 10000); // poll toutes les 10s en fallback
    return () => clearInterval(interval);
  }, []);

  // Dès que le profil passe à 'active', rediriger
  useEffect(() => {
    if (profile?.account_status === 'active') {
      router.replace('/');
    }
  }, [profile?.account_status]);

  const handleLogout = async () => {
    await logout();
    router.replace('/onboarding');
  };

  return (
    <View style={s.container}>
      <View style={s.logoBox}>
        <Svg width={64} height={64} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="50" fill="#2B2FDE" />
          <G fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
            <Path d="M18 28 L32 68 L50 42 L68 68 L82 28" />
          </G>
        </Svg>
        <Text style={s.logo}>wanilo.</Text>
      </View>

      <View style={s.card}>
        <View style={s.iconBox}>
          <Ionicons name="time-outline" size={52} color={Colors.warning} />
        </View>
        <Text style={s.title}>Compte en attente</Text>
        <Text style={s.desc}>
          Votre compte est en cours de vérification par notre équipe.{'\n\n'}
          Vous recevrez une notification dès que votre accès sera activé.{'\n\n'}
          Ce processus prend généralement moins de 24h.
        </Text>

        <View style={s.steps}>
          <View style={s.step}>
            <View style={[s.stepDot, { backgroundColor: Colors.success }]}>
              <Ionicons name="checkmark" size={14} color={Colors.white} />
            </View>
            <Text style={s.stepText}>Compte créé</Text>
          </View>
          <View style={s.stepLine} />
          <View style={s.step}>
            <ActivityIndicator size="small" color={Colors.warning} style={s.stepDot} />
            <Text style={[s.stepText, { color: Colors.warning, fontWeight: '600' }]}>Vérification admin</Text>
          </View>
          <View style={s.stepLine} />
          <View style={s.step}>
            <View style={[s.stepDot, { backgroundColor: Colors.gray300 }]} />
            <Text style={[s.stepText, { color: Colors.gray400 }]}>Accès complet</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity style={s.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={18} color={Colors.textSecondary} />
        <Text style={s.logoutText}>Se déconnecter</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F2FF', alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  logoBox: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing['2xl'] },
  logo: { fontSize: 28, fontWeight: '800', color: Colors.primary, letterSpacing: -0.5 },
  card: { backgroundColor: Colors.white, borderRadius: 24, padding: Spacing.xl, width: '100%', alignItems: 'center', shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 4 },
  iconBox: { width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.warningLight, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.lg },
  title: { fontSize: Typography.fontSize.xl, fontWeight: '800', color: Colors.textPrimary, marginBottom: Spacing.md, textAlign: 'center' },
  desc: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: Spacing.xl },
  steps: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  step: { alignItems: 'center' },
  stepDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepLine: { flex: 1, height: 2, backgroundColor: Colors.border, marginHorizontal: 4, marginBottom: 20 },
  stepText: { fontSize: 11, color: Colors.textSecondary, textAlign: 'center', maxWidth: 70 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.xl, padding: Spacing.md },
  logoutText: { color: Colors.textSecondary, fontSize: Typography.fontSize.sm } });
