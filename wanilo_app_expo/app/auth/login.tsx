import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { WaniloLogo } from '@/components/common/WaniloLogo';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing } from '@/theme';

const schema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(6, 'Minimum 6 caractères') });

type FormData = z.infer<typeof schema>;

export default function LoginScreen() {
  const router = useRouter();
  const { login, isLoading } = useAuthStore();

  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    try {
      await login(data.email, data.password);
      router.replace('/');
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      const isNotConfirmed = msg.toLowerCase().includes('email not confirmed');
      Alert.alert(
        'Connexion échouée',
        isNotConfirmed
          ? 'Confirmez d\'abord votre email en cliquant sur le lien reçu dans votre boîte mail.'
          : msg || 'Email ou mot de passe incorrect.'
      );
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.container} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.logoSection}>
          <WaniloLogo size={52} variant="full" />
          <Text style={s.tagline}>Covoiturage sécurisé au Bénin</Text>
        </View>

        <Text style={s.title}>Bon retour 👋</Text>
        <Text style={s.subtitle}>Connectez-vous à votre compte</Text>

        <Controller control={control} name="email"
          render={({ field: { onChange, value } }) => (
            <Input label="Email" placeholder="votre@email.com" keyboardType="email-address"
              autoCapitalize="none" leftIcon="mail-outline"
              value={value} onChangeText={onChange} error={errors.email?.message} />
          )} />

        <Controller control={control} name="password"
          render={({ field: { onChange, value } }) => (
            <Input label="Mot de passe" placeholder="••••••••" isPassword
              leftIcon="lock-closed-outline"
              value={value} onChangeText={onChange} error={errors.password?.message} />
          )} />

        <TouchableOpacity onPress={() => router.push('/auth/forgot-password')} style={s.forgotLink}>
          <Text style={s.forgotText}>Mot de passe oublié ?</Text>
        </TouchableOpacity>

        <Button label="Se connecter" onPress={handleSubmit(onSubmit)} loading={isLoading} fullWidth style={s.submitBtn} />

        <View style={s.registerSection}>
          <Text style={s.registerText}>Pas encore de compte ? </Text>
          <TouchableOpacity onPress={() => router.replace('/onboarding')}>
            <Text style={s.registerLink}>S'inscrire</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  content: { flexGrow: 1, paddingHorizontal: Spacing.xl },
  logoSection: { alignItems: 'center', paddingTop: 80, paddingBottom: Spacing['2xl'] },
  tagline: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, marginTop: Spacing.sm },
  title: { fontSize: Typography.fontSize['3xl'], fontWeight: Typography.fontWeight.bold, color: Colors.textPrimary, marginBottom: 6 },
  subtitle: { fontSize: Typography.fontSize.base, color: Colors.textSecondary, marginBottom: Spacing.xl },
  forgotLink: { alignSelf: 'flex-end', marginBottom: Spacing.lg, marginTop: -4 },
  forgotText: { fontSize: Typography.fontSize.sm, color: Colors.primary, fontWeight: '500' },
  submitBtn: { marginTop: Spacing.sm },
  registerSection: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: Spacing.xl },
  registerText: { color: Colors.textSecondary, fontSize: Typography.fontSize.sm },
  registerLink: { color: Colors.primary, fontSize: Typography.fontSize.sm, fontWeight: '600' } });
