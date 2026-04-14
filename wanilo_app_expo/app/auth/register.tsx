import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod';
import { Ionicons } from '@expo/vector-icons';
import { WaniloLogo } from '@/components/common/WaniloLogo';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';

// Validation téléphone Bénin : 229 + 01XXXXXXXX (10 chiffres après 229 ou 8 chiffres direct)
const beninPhone = z.string().min(1, 'Numéro requis').refine((v) => {
  const clean = v.replace(/[\s\-\+\(\)]/g, '');
  return /^229[0-9]{8,10}$/.test(clean) || /^[0-9]{8,10}$/.test(clean);
}, 'Format invalide. Ex: 2290150082388');


const schema = z.object({
  first_name: z.string().min(2, 'Prénom requis (min. 2 caractères)'),
  last_name: z.string().min(2, 'Nom requis (min. 2 caractères)'),
  email: z.string().email('Email invalide'),
  phone: beninPhone,
  password: z.string().min(8, 'Minimum 8 caractères'),
  confirm_password: z.string() }).refine((d) => d.password === d.confirm_password, {
  message: 'Les mots de passe ne correspondent pas',
  path: ['confirm_password'] });

type FormData = z.infer<typeof schema>;

export default function RegisterScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const role = params.role === 'driver' ? 'driver' : 'passenger';
  const { register, isLoading } = useAuthStore();

  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    try {
      await register({
        email: data.email,
        password: data.password,
        first_name: data.first_name,
        last_name: data.last_name,
        phone: data.phone,
        intended_role: role });
      Alert.alert(
        'Compte créé !',
        'Complétez maintenant votre profil avec vos justificatifs.',
        [{
          text: 'Continuer',
          onPress: () => router.replace(
            role === 'driver'
              ? '/auth/complete-profile?role=driver'
              : '/auth/complete-profile?role=passenger'
          ) }]
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      Alert.alert(
        'Inscription échouée',
        msg.toLowerCase().includes('already registered')
          ? 'Un compte existe déjà avec cet email.'
          : msg || 'Une erreur est survenue.'
      );
    }
  };

  const isDriver = role === 'driver';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.header}>
          <WaniloLogo size={36} />
          <View style={[styles.roleBadge, isDriver ? styles.roleBadgeDriver : styles.roleBadgePassenger]}>
            <Ionicons name={isDriver ? 'car-sport-outline' : 'person-outline'} size={14} color={isDriver ? '#00C896' : Colors.primary} />
            <Text style={[styles.roleBadgeText, { color: isDriver ? '#00C896' : Colors.primary }]}>
              {isDriver ? 'Conducteur' : 'Passager'}
            </Text>
          </View>
          <Text style={styles.title}>Créer un compte</Text>
          <Text style={styles.subtitle}>Rejoignez Wanilo — Covoiturage sécurisé au Bénin</Text>
        </View>

        <Controller control={control} name="first_name"
          render={({ field: { onChange, value } }) => (
            <Input label="Prénom *" placeholder="Jean" leftIcon="person-outline"
              value={value} onChangeText={onChange} error={errors.first_name?.message} />
          )} />

        <Controller control={control} name="last_name"
          render={({ field: { onChange, value } }) => (
            <Input label="Nom *" placeholder="Dupont" leftIcon="person-outline"
              value={value} onChangeText={onChange} error={errors.last_name?.message} />
          )} />

        <Controller control={control} name="email"
          render={({ field: { onChange, value } }) => (
            <Input label="Email *" placeholder="votre@email.com" keyboardType="email-address"
              autoCapitalize="none" leftIcon="mail-outline"
              value={value} onChangeText={onChange} error={errors.email?.message} />
          )} />

        <Controller control={control} name="phone"
          render={({ field: { onChange, value } }) => (
            <Input label="Téléphone béninois *" placeholder="229 01 00 00 00"
              keyboardType="phone-pad" leftIcon="call-outline"
              value={value} onChangeText={onChange} error={errors.phone?.message} />
          )} />

        <Controller control={control} name="password"
          render={({ field: { onChange, value } }) => (
            <Input label="Mot de passe *" placeholder="••••••••" isPassword
              leftIcon="lock-closed-outline"
              value={value} onChangeText={onChange} error={errors.password?.message} />
          )} />

        <Controller control={control} name="confirm_password"
          render={({ field: { onChange, value } }) => (
            <Input label="Confirmer le mot de passe *" placeholder="••••••••" isPassword
              leftIcon="lock-closed-outline"
              value={value} onChangeText={onChange} error={errors.confirm_password?.message} />
          )} />

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={16} color={Colors.info} />
          <Text style={styles.infoText}>
            {isDriver
              ? 'En tant que conducteur, vous devrez fournir vos justificatifs d\'identité, une photo selfie, votre adresse réelle et les informations de votre véhicule.'
              : 'En tant que passager, vous devrez fournir une pièce d\'identité valide (CIP/CNI) et une photo réelle de vous.'}
          </Text>
        </View>

        <Button label="Créer mon compte" onPress={handleSubmit(onSubmit)}
          loading={isLoading} fullWidth style={{ marginTop: Spacing.md }} />

        <View style={styles.loginRow}>
          <Text style={styles.loginText}>Déjà un compte ? </Text>
          <TouchableOpacity onPress={() => router.replace('/auth/login')}>
            <Text style={styles.loginLink}>Se connecter</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.terms}>
          En vous inscrivant, vous acceptez nos Conditions d'utilisation.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  content: { flexGrow: 1, paddingHorizontal: Spacing.xl, paddingBottom: 40 },
  backBtn: { marginTop: 56, marginBottom: Spacing.base, alignSelf: 'flex-start' },
  header: { paddingBottom: Spacing.xl },
  roleBadge: {
    flexDirection: 'row', alignItems: 'center', 
    alignSelf: 'flex-start', borderRadius: BorderRadius.full,
    paddingHorizontal: 12, paddingVertical: 5, marginTop: Spacing.md, marginBottom: Spacing.sm,
    borderWidth: 1 },
  roleBadgePassenger: { backgroundColor: '#EEF0FF', borderColor: Colors.primary },
  roleBadgeDriver: { backgroundColor: '#E6FAF5', borderColor: '#00C896' },
  roleBadgeText: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: Typography.fontSize['2xl'], fontWeight: Typography.fontWeight.bold, color: Colors.textPrimary, marginBottom: 4 },
  subtitle: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary },
  infoBox: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: Colors.infoLight, borderRadius: BorderRadius.md,
    padding: Spacing.md, marginBottom: Spacing.base },
  infoText: { flex: 1, fontSize: 12, color: Colors.info, lineHeight: 17 },
  loginRow: { flexDirection: 'row', justifyContent: 'center', paddingVertical: Spacing.lg },
  loginText: { color: Colors.textSecondary, fontSize: Typography.fontSize.sm },
  loginLink: { color: Colors.primary, fontSize: Typography.fontSize.sm, fontWeight: '600' },
  terms: { fontSize: 11, color: Colors.gray400, textAlign: 'center', lineHeight: 16, paddingBottom: Spacing.base } });
