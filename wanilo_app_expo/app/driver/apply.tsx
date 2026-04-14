import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, Image, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { driverService } from '@/services/driverService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { VehicleType } from '@/types';

const schema = z.object({
  vehicle_plate: z.string()
    .min(3, 'Numéro de plaque requis')
    .regex(/^[A-Z0-9\s\-]{3,12}$/, 'Format de plaque invalide (ex: ABC 1234 ou 1234 AB)'),
  vehicle_description: z.string().optional() });

type FormData = z.infer<typeof schema>;

const VEHICLE_TYPES: { label: string; value: VehicleType; icon: string }[] = [
  { label: 'Moto', value: 'moto', icon: '🏍️' },
  { label: 'Voiture', value: 'voiture', icon: '🚗' },
  { label: 'Camionnette', value: 'camionnette', icon: '🚐' },
  { label: 'Autre', value: 'autre', icon: '🚌' },
];

export default function DriverApplyScreen() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuthStore();

  const [vehicleType, setVehicleType] = useState<VehicleType>('voiture');
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [idDocUri, setIdDocUri] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema) });

  const pickImage = async (setter: (uri: string) => void, crop: [number, number] = [4, 3]) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true, aspect: crop, quality: 0.85 });
    if (!result.canceled) setter(result.assets[0].uri);
  };

  const takeSelfie = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true, aspect: [1, 1], quality: 0.85 });
    if (!result.canceled) setSelfieUri(result.assets[0].uri);
  };

  const onSubmit = async (data: FormData) => {
    if (!profile) return;

    if (!selfieUri) {
      Alert.alert('Selfie requis', 'Prenez un selfie avec votre pièce d\'identité visible dans la main.');
      return;
    }
    if (!idDocUri) {
      Alert.alert('Pièce d\'identité requise', 'Fournissez une photo claire de votre CIP ou CNI.');
      return;
    }

    setIsLoading(true);
    try {
      await driverService.submitApplication(profile.id, {
        idDocumentUri: idDocUri,
        selfieUri,
        vehicleType,
        vehiclePlate: data.vehicle_plate,
        vehicleDescription: data.vehicle_description });
      await refreshProfile();
      Alert.alert(
        'Dossier soumis ✅',
        'Votre demande est en cours d\'examen par notre équipe. Vous serez notifié sous 24-48h.',
        [{ text: 'OK', onPress: () => router.replace('/driver/status') }]
      );
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Soumission échouée');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.container} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>

        <Text style={s.title}>Devenir conducteur</Text>
        <Text style={s.subtitle}>Étape 2/2 — Informations de votre véhicule et vérification d'identité</Text>

        {/* Type de véhicule */}
        <Text style={s.fieldLabel}>Type de véhicule <Text style={s.req}>*</Text></Text>
        <View style={s.vehicleRow}>
          {VEHICLE_TYPES.map((v) => (
            <TouchableOpacity key={v.value}
              style={[s.vehicleBtn, vehicleType === v.value && s.vehicleBtnActive]}
              onPress={() => setVehicleType(v.value)}>
              <Text style={s.vehicleEmoji}>{v.icon}</Text>
              <Text style={[s.vehicleLabel, vehicleType === v.value && s.vehicleLabelActive]}>{v.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Plaque d'immatriculation */}
        <Controller control={control} name="vehicle_plate"
          render={({ field: { onChange, value } }) => (
            <Input label="Numéro de plaque *" placeholder="Ex: 1234 AB ou ABC 1234"
              leftIcon="card-outline" autoCapitalize="characters"
              value={value} onChangeText={(t) => onChange(t.toUpperCase())}
              error={errors.vehicle_plate?.message} />
          )} />

        <Controller control={control} name="vehicle_description"
          render={({ field: { onChange, value } }) => (
            <Input label="Description du véhicule (optionnel)" placeholder="Ex: Toyota Corolla blanche 2019"
              leftIcon="information-circle-outline"
              value={value ?? ''} onChangeText={onChange} />
          )} />

        {/* Selfie avec CNI */}
        <View style={s.sectionBox}>
          <View style={s.sectionHeader}>
            <Ionicons name="person-circle-outline" size={18} color={Colors.primary} />
            <Text style={s.sectionTitle}>Selfie avec pièce d'identité <Text style={s.req}>*</Text></Text>
          </View>
          <Text style={s.sectionDesc}>
            Tenez votre CIP ou CNI à côté de votre visage. Les deux doivent être clairement visibles.
          </Text>
          <View style={s.photoActions}>
            <TouchableOpacity style={s.photoBtn} onPress={takeSelfie} activeOpacity={0.8}>
              <Ionicons name="camera-outline" size={22} color={Colors.primary} />
              <Text style={s.photoBtnText}>Caméra</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.photoBtn} onPress={() => pickImage(setSelfieUri, [1, 1])} activeOpacity={0.8}>
              <Ionicons name="images-outline" size={22} color={Colors.primary} />
              <Text style={s.photoBtnText}>Galerie</Text>
            </TouchableOpacity>
          </View>
          {selfieUri
            ? <Image source={{ uri: selfieUri }} style={s.docPreview} />
            : <Text style={s.missingHint}>⚠️ Obligatoire</Text>}
          {selfieUri && (
            <TouchableOpacity onPress={() => setSelfieUri(null)} style={s.changeBtn}>
              <Text style={s.changeBtnText}>Changer</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* CIP / CNI recto */}
        <View style={s.sectionBox}>
          <View style={s.sectionHeader}>
            <Ionicons name="card-outline" size={18} color={Colors.primary} />
            <Text style={s.sectionTitle}>CIP / CNI (recto) <Text style={s.req}>*</Text></Text>
          </View>
          <Text style={s.sectionDesc}>Photo nette de votre pièce d'identité béninoise valide.</Text>
          <TouchableOpacity style={s.uploadBox} onPress={() => pickImage(setIdDocUri, [4, 3])} activeOpacity={0.8}>
            {idDocUri
              ? <Image source={{ uri: idDocUri }} style={s.docPreview} />
              : <>
                  <Ionicons name="cloud-upload-outline" size={32} color={Colors.primary} />
                  <Text style={s.uploadLabel}>Appuyer pour uploader</Text>
                </>}
          </TouchableOpacity>
          {!idDocUri && <Text style={s.missingHint}>⚠️ Obligatoire</Text>}
          {idDocUri && (
            <TouchableOpacity onPress={() => setIdDocUri(null)} style={s.changeBtn}>
              <Text style={s.changeBtnText}>Changer</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={s.infoBox}>
          <Ionicons name="shield-checkmark-outline" size={18} color={Colors.primary} />
          <Text style={s.infoText}>
            Vos documents sont traités de façon confidentielle et ne sont utilisés qu'à des fins de vérification d'identité.
          </Text>
        </View>

        <Button label="Soumettre ma demande" onPress={handleSubmit(onSubmit)}
          loading={isLoading} fullWidth style={{ marginTop: Spacing.md, marginBottom: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  content: { paddingHorizontal: Spacing.xl, paddingTop: 56, flexGrow: 1 },
  backBtn: { marginBottom: Spacing.lg, alignSelf: 'flex-start' },
  title: { fontSize: Typography.fontSize['2xl'], fontWeight: '800', color: Colors.textPrimary, marginBottom: 6 },
  subtitle: { fontSize: 13, color: Colors.textSecondary, marginBottom: Spacing.xl, lineHeight: 18 },
  req: { color: Colors.error },
  fieldLabel: { fontSize: Typography.fontSize.sm, fontWeight: '500', color: Colors.textSecondary, marginBottom: 8 },
  vehicleRow: { flexDirection: 'row', marginBottom: Spacing.base },
  vehicleBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 10,
    borderRadius: BorderRadius.md, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.gray50 },
  vehicleBtnActive: { borderColor: Colors.primary, backgroundColor: '#EEF0FF' },
  vehicleEmoji: { fontSize: 22 },
  vehicleLabel: { fontSize: 11, color: Colors.textSecondary, marginTop: 3 },
  vehicleLabelActive: { color: Colors.primary, fontWeight: '700' },
  sectionBox: {
    backgroundColor: Colors.gray50, borderRadius: BorderRadius.xl,
    padding: Spacing.base, marginBottom: Spacing.base,
    borderWidth: 1, borderColor: Colors.border },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  sectionTitle: { fontSize: Typography.fontSize.base, fontWeight: '600', color: Colors.textPrimary },
  sectionDesc: { fontSize: 12, color: Colors.textSecondary, marginBottom: Spacing.md, lineHeight: 17 },
  photoActions: { flexDirection: 'row', marginBottom: Spacing.sm },
  photoBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.white, borderRadius: BorderRadius.md,
    borderWidth: 1.5, borderColor: Colors.primary, paddingVertical: 10 },
  photoBtnText: { fontSize: 12, color: Colors.primary, fontWeight: '600' },
  docPreview: { width: '100%', height: 180, borderRadius: BorderRadius.md, resizeMode: 'cover', marginTop: 4 },
  uploadBox: {
    borderWidth: 2, borderColor: Colors.border, borderStyle: 'dashed',
    borderRadius: BorderRadius.lg, padding: Spacing.xl,
    alignItems: 'center', justifyContent: 'center' },
  uploadLabel: { fontSize: Typography.fontSize.sm, color: Colors.primary, fontWeight: '600' },
  missingHint: { fontSize: 11, color: Colors.warning, marginTop: 6 },
  changeBtn: { alignSelf: 'center', marginTop: 6 },
  changeBtnText: { color: Colors.primary, fontSize: 13 },
  infoBox: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: Colors.gray100, borderRadius: BorderRadius.md, padding: Spacing.md },
  infoText: { flex: 1, fontSize: 12, color: Colors.textSecondary, lineHeight: 18 } });
