import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useAuthStore } from '@/hooks/useAuthStore';
import { profileService } from '@/services/profileService';

function WaniloSplash() {
  return (
    <View style={s.container}>
      <Svg width={90} height={90} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="50" fill="#FFFFFF" />
        <G fill="none" stroke="#2B2FDE" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <Path d="M18 28 L32 68 L50 42 L68 68 L82 28" />
          <Path d="M26 22 L30 26" strokeWidth="3" />
          <Path d="M70 22 L74 26" strokeWidth="3" />
        </G>
      </Svg>
    </View>
  );
}

export default function IndexScreen() {
  const { user, profile, isInitialized } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isInitialized) return;
    const timer = setTimeout(() => {
      // Pas connecté → onboarding
      if (!user) { router.replace('/onboarding'); return; }
      // Pas de profil → login
      if (!profile) { router.replace('/auth/login'); return; }
      // Compte suspendu
      if (profile.account_status === 'suspended') { router.replace('/auth/suspended'); return; }
      // Compte en attente de validation admin
      if (profile.account_status === 'pending_validation') { router.replace('/auth/pending'); return; }
      // Profil incomplet → compléter
      if (!profileService.isProfileComplete(profile)) { router.replace('/auth/complete-profile'); return; }
      // Tout bon → app principale
      // La période d'essai est gérée dans chaque écran via profileService.isTrialActive()
      router.replace('/(tabs)/home');
    }, 150);
    return () => clearTimeout(timer);
  }, [isInitialized, user, profile]);

  return <WaniloSplash />;
}

const s = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2B2FDE' } });
