import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Alert, TouchableOpacity, KeyboardAvoidingView, Platform
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { authService } from '@/services/authService';
import { Colors, Typography, Spacing } from '@/theme';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    if (!email.trim()) {
      Alert.alert('Erreur', 'Entrez votre adresse email.');
      return;
    }
    setIsLoading(true);
    try {
      await authService.resetPassword(email.trim());
      setSent(true);
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>

        {!sent ? (
          <>
            <View style={styles.iconBox}>
              <Ionicons name="lock-open-outline" size={48} color={Colors.primary} />
            </View>
            <Text style={styles.title}>Mot de passe oublié ?</Text>
            <Text style={styles.subtitle}>
              Entrez votre email et nous vous enverrons un lien de réinitialisation.
            </Text>
            <Input
              label="Adresse email"
              placeholder="votre@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon="mail-outline"
              value={email}
              onChangeText={setEmail}
            />
            <Button
              label="Envoyer le lien"
              onPress={handleReset}
              loading={isLoading}
              fullWidth
              style={{ marginTop: Spacing.md }}
            />
          </>
        ) : (
          <View style={styles.successBox}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark-circle" size={64} color={Colors.success} />
            </View>
            <Text style={styles.title}>Email envoyé !</Text>
            <Text style={styles.subtitle}>
              Vérifiez votre boîte mail et cliquez sur le lien pour réinitialiser votre mot de passe.
            </Text>
            <Button
              label="Retour à la connexion"
              onPress={() => router.replace('/auth/login')}
              fullWidth
              style={{ marginTop: Spacing['2xl'] }}
            />
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white, paddingHorizontal: Spacing.xl, paddingTop: 60 },
  backBtn: { marginBottom: Spacing.xl, alignSelf: 'flex-start' },
  iconBox: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: Colors.gray100,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.xl },
  title: {
    fontSize: Typography.fontSize['2xl'],
    fontWeight: Typography.fontWeight.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm },
  subtitle: {
    fontSize: Typography.fontSize.base,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.xl },
  successBox: { flex: 1, alignItems: 'center', paddingTop: Spacing['3xl'] },
  successIcon: { marginBottom: Spacing.xl } });
