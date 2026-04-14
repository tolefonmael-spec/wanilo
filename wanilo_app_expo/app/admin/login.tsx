import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';

const ADMIN_CODE = 'djaougloria1247895@';

export default function AdminLoginScreen() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = () => {
    if (!code.trim()) {
      Alert.alert('Erreur', 'Entrez le code administrateur.');
      return;
    }
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      if (code === ADMIN_CODE) {
        router.replace('/admin/dashboard');
      } else {
        Alert.alert('Accès refusé', 'Code administrateur incorrect.');
        setCode('');
      }
    }, 600);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.container}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.white} />
        </TouchableOpacity>

        <View style={s.logoBox}>
          <Svg width={72} height={72} viewBox="0 0 100 100">
            <Circle cx="50" cy="50" r="50" fill="rgba(255,255,255,0.15)" />
            <G fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
              <Path d="M18 28 L32 68 L50 42 L68 68 L82 28" />
            </G>
          </Svg>
          <Text style={s.logoText}>wanilo.</Text>
        </View>

        <View style={s.card}>
          <View style={s.cardHeader}>
            <View style={s.shieldBox}>
              <Ionicons name="shield-checkmark" size={28} color={Colors.primary} />
            </View>
            <Text style={s.cardTitle}>Espace Administrateur</Text>
            <Text style={s.cardSubtitle}>Accès réservé à l'équipe Wanilo</Text>
          </View>

          <Input
            label="Code d'accès"
            placeholder="Entrez le code secret"
            isPassword
            leftIcon="lock-closed-outline"
            value={code}
            onChangeText={setCode}
          />

          <Button
            label="Accéder au dashboard"
            onPress={handleLogin}
            loading={isLoading}
            fullWidth
            style={{ marginTop: Spacing.sm }}
          />

          <TouchableOpacity style={s.backLink} onPress={() => router.replace('/onboarding')}>
            <Text style={s.backLinkText}>← Retour à l'accueil</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: '#1A1E9E',
    paddingHorizontal: Spacing.xl, justifyContent: 'center' },
  backBtn: { position: 'absolute', top: 56, left: Spacing.xl, padding: 4 },
  logoBox: { alignItems: 'center', marginBottom: Spacing['2xl'] },
  logoText: { color: Colors.white, fontSize: 28, fontWeight: '800', marginTop: 10, letterSpacing: -0.5 },
  card: {
    backgroundColor: Colors.white, borderRadius: 24,
    padding: Spacing.xl, shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2,
    shadowRadius: 20, elevation: 10 },
  cardHeader: { alignItems: 'center', marginBottom: Spacing.xl },
  shieldBox: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.md },
  cardTitle: { fontSize: Typography.fontSize.xl, fontWeight: '800', color: Colors.textPrimary, marginBottom: 4 },
  cardSubtitle: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary },
  backLink: { alignItems: 'center', marginTop: Spacing.lg },
  backLinkText: { color: Colors.textSecondary, fontSize: Typography.fontSize.sm } });
