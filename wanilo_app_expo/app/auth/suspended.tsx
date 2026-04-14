import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing } from '@/theme';

export default function SuspendedScreen() {
  const router = useRouter();
  const { logout } = useAuthStore();

  return (
    <View style={s.container}>
      <Ionicons name="ban-outline" size={72} color={Colors.error} />
      <Text style={s.title}>Compte suspendu</Text>
      <Text style={s.desc}>
        Votre compte Wanilo a été suspendu.{'\n'}
        Contactez notre support pour plus d'informations.
      </Text>
      <TouchableOpacity style={s.btn} onPress={async () => { await logout(); router.replace('/onboarding'); }}>
        <Text style={s.btnText}>Se déconnecter</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  title: { fontSize: Typography.fontSize['2xl'], fontWeight: '800', color: Colors.error, marginTop: Spacing.xl, marginBottom: Spacing.md },
  desc: { fontSize: Typography.fontSize.base, color: Colors.textSecondary, textAlign: 'center', lineHeight: 24, marginBottom: Spacing['2xl'] },
  btn: { backgroundColor: Colors.error, borderRadius: 12, paddingHorizontal: 32, paddingVertical: 14 },
  btnText: { color: Colors.white, fontWeight: '700', fontSize: Typography.fontSize.base } });
