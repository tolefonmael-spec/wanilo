import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, KeyboardAvoidingView, Platform, Image } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { DatePicker } from '@/components/common/DatePicker';
import { useAuthStore } from '@/hooks/useAuthStore';
import { profileService } from '@/services/profileService';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { Gender } from '@/types';

// Validation téléphone béninois : 229XXXXXXXXX ou 0XXXXXXXXX
const beninPhone = z.string().min(1, 'Numéro requis').refine((v) => {
  const clean = v.replace(/[\s\-\+\(\)]/g, '');
  return /^229[0-9]{8,10}$/.test(clean) || /^[0-9]{8,10}$/.test(clean);
}, 'Format invalide. Ex: 2290150082388');

const schema = z.object({
  phone: beninPhone,
  place_of_birth: z.string().min(2, 'Lieu de naissance requis'),
  address: z.string().min(5, 'Adresse complète requise (min. 5 caractères)'),
  city: z.string().min(2, 'Ville requise'),
  occupation: z.string().min(2, 'Activité / Fonction requise') });

type FormData = z.infer<typeof schema>;
const GENDERS: { label: string; value: Gender }[] = [
  { label: 'Homme', value: 'male' },
  { label: 'Femme', value: 'female' },
  { label: 'Autre', value: 'other' },
];

export default function CompleteProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const isDriver = params.role === 'driver';
  const { user, profile, refreshProfile } = useAuthStore();

  const [gender, setGender] = useState<Gender>('male');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [idDocUri, setIdDocUri] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      phone: profile?.phone ?? '',
      city: 'Cotonou',
      address: '', place_of_birth: '', occupation: '' } });

  const pickImage = async (setter: (uri: string) => void, crop: [number, number] = [1, 1]) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true, aspect: crop, quality: 0.85 });
    if (!result.canceled) setter(result.assets[0].uri);
  };

  const takePhoto = async (setter: (uri: string) => void) => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true, aspect: [1, 1], quality: 0.85 });
    if (!result.canceled) setter(result.assets[0].uri);
  };

  const onSubmit = async (data: FormData) => {
    if (!user) return;

    if (!avatarUri) {
      Alert.alert('Photo requise', 'Ajoutez une photo réelle de votre visage.');
      return;
    }
    if (!idDocUri) {
      Alert.alert('Pièce d\'identité requise', 'Fournissez une photo de votre CIP ou CNI valide.');
      return;
    }
    if (!dateOfBirth) {
      Alert.alert('Date de naissance requise', 'Sélectionnez votre date de naissance.');
      return;
    }

    setIsLoading(true);
    try {
      const avatarUrl = await profileService.uploadAvatar(user.id, avatarUri);
      const idDocUrl = await profileService.uploadIdDocument(user.id, idDocUri);

      await profileService.updateProfile(user.id, {
        ...data,
        date_of_birth: dateOfBirth,
        gender,
        country: 'Bénin',
        avatar_url: avatarUrl,
        id_document_url: idDocUrl });
      await refreshProfile();

      router.replace(isDriver ? '/driver/apply' : '/(tabs)/home');
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Mise à jour échouée');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.container} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Compléter votre profil</Text>
        <Text style={s.subtitle}>
          {isDriver
            ? 'Étape 1/2 — Identité personnelle'
            : 'Ces informations sont obligatoires pour garantir la sécurité de tous.'}
        </Text>

        {/* Photo de profil */}
        <View style={s.sectionBox}>
          <View style={s.sectionHeader}>
            <Ionicons name="camera" size={18} color={Colors.primary} />
            <Text style={s.sectionTitle}>Photo de profil réelle <Text style={s.req}>*</Text></Text>
          </View>
          <Text style={s.sectionDesc}>Votre vrai visage, clairement visible. Pas de filtre ni lunettes de soleil.</Text>
          <View style={s.photoActions}>
            <TouchableOpacity style={s.photoBtn} onPress={() => takePhoto(setAvatarUri)} activeOpacity={0.8}>
              <Ionicons name="camera-outline" size={22} color={Colors.primary} />
              <Text style={s.photoBtnText}>Caméra</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.photoBtn} onPress={() => pickImage(setAvatarUri)} activeOpacity={0.8}>
              <Ionicons name="images-outline" size={22} color={Colors.primary} />
              <Text style={s.photoBtnText}>Galerie</Text>
            </TouchableOpacity>
          </View>
          {avatarUri
            ? <View style={s.previewRow}>
                <Image source={{ uri: avatarUri }} style={s.avatarPreview} />
                <TouchableOpacity style={s.removeBtn} onPress={() => setAvatarUri(null)}>
                  <Ionicons name="close-circle" size={24} color={Colors.error} />
                </TouchableOpacity>
              </View>
            : <Text style={s.missingHint}>⚠️ Obligatoire</Text>
          }
        </View>

        {/* CIP / CNI */}
        <View style={s.sectionBox}>
          <View style={s.sectionHeader}>
            <Ionicons name="card" size={18} color={Colors.primary} />
            <Text style={s.sectionTitle}>CIP / CNI valide <Text style={s.req}>*</Text></Text>
          </View>
          <Text style={s.sectionDesc}>Photo nette de votre pièce d'identité béninoise en cours de validité.</Text>
          <TouchableOpacity style={s.uploadBox} onPress={() => pickImage(setIdDocUri, [4, 3])} activeOpacity={0.8}>
            {idDocUri
              ? <Image source={{ uri: idDocUri }} style={s.docPreview} />
              : <>
                  <Ionicons name="cloud-upload-outline" size={32} color={Colors.primary} />
                  <Text style={s.uploadLabel}>Appuyer pour uploader</Text>
                  <Text style={s.uploadSub}>JPEG ou PNG — photo nette et lisible</Text>
                </>}
          </TouchableOpacity>
          {idDocUri && (
            <TouchableOpacity onPress={() => setIdDocUri(null)} style={{ alignSelf: 'center', marginTop: 6 }}>
              <Text style={{ color: Colors.primary, fontSize: 13 }}>Changer le document</Text>
            </TouchableOpacity>
          )}
          {!idDocUri && <Text style={s.missingHint}>⚠️ Obligatoire</Text>}
        </View>

        {/* Genre */}
        <Text style={s.fieldLabel}>Sexe <Text style={s.req}>*</Text></Text>
        <View style={s.genderRow}>
          {GENDERS.map((g) => (
            <TouchableOpacity key={g.value}
              style={[s.genderBtn, gender === g.value && s.genderBtnActive]}
              onPress={() => setGender(g.value)}>
              <Text style={[s.genderText, gender === g.value && s.genderTextActive]}>{g.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Date de naissance avec DatePicker */}
        <DatePicker
          label="Date de naissance *"
          value={dateOfBirth}
          onChange={setDateOfBirth}
          maxYear={new Date().getFullYear() - 16}
          minYear={1940}
          error={!dateOfBirth && isLoading ? 'Date requise' : undefined}
        />

        <Controller control={control} name="place_of_birth"
          render={({ field: { onChange, value } }) => (
            <Input label="Lieu de naissance *" placeholder="Cotonou, Bénin"
              leftIcon="location-outline" value={value} onChangeText={onChange}
              error={errors.place_of_birth?.message} />
          )} />

        <Controller control={control} name="phone"
          render={({ field: { onChange, value } }) => (
            <Input label="Téléphone béninois *" placeholder="Ex: 2290150082388"
              keyboardType="phone-pad" leftIcon="call-outline"
              value={value} onChangeText={onChange} error={errors.phone?.message} />
          )} />

        <Controller control={control} name="address"
          render={({ field: { onChange, value } }) => (
            <Input label="Adresse réelle complète *" placeholder="N° résidence, quartier, arrondissement"
              leftIcon="home-outline" value={value} onChangeText={onChange}
              error={errors.address?.message} />
          )} />

        <Controller control={control} name="city"
          render={({ field: { onChange, value } }) => (
            <Input label="Ville *" placeholder="Cotonou"
              leftIcon="business-outline" value={value} onChangeText={onChange}
              error={errors.city?.message} />
          )} />

        <Controller control={control} name="occupation"
          render={({ field: { onChange, value } }) => (
            <Input label="Fonction / Activité *" placeholder="Étudiant, Ingénieur, Commerçant..."
              leftIcon="briefcase-outline" value={value} onChangeText={onChange}
              error={errors.occupation?.message} />
          )} />

        <Button
          label={isDriver ? 'Continuer — Infos véhicule →' : 'Enregistrer mon profil'}
          onPress={handleSubmit(onSubmit)}
          loading={isLoading} fullWidth
          style={{ marginTop: Spacing.lg, marginBottom: 40 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  content: { paddingHorizontal: Spacing.xl, paddingTop: 60, flexGrow: 1 },
  title: { fontSize: Typography.fontSize['2xl'], fontWeight: '800', color: Colors.textPrimary, marginBottom: 6 },
  subtitle: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.xl, lineHeight: 18 },
  req: { color: Colors.error },
  sectionBox: { backgroundColor: Colors.gray50, borderRadius: BorderRadius.xl, padding: Spacing.base, marginBottom: Spacing.base, borderWidth: 1, borderColor: Colors.border },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  sectionTitle: { fontSize: Typography.fontSize.base, fontWeight: '600', color: Colors.textPrimary },
  sectionDesc: { fontSize: 12, color: Colors.textSecondary, marginBottom: Spacing.md, lineHeight: 17 },
  photoActions: { flexDirection: 'row' },
  photoBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.white, borderRadius: BorderRadius.md, borderWidth: 1.5, borderColor: Colors.primary, paddingVertical: 10 },
  photoBtnText: { fontSize: 12, color: Colors.primary, fontWeight: '600' },
  previewRow: { marginTop: Spacing.sm, alignItems: 'center', alignSelf: 'center', position: 'relative' },
  avatarPreview: { width: 90, height: 90, borderRadius: 45, borderWidth: 2, borderColor: Colors.primary },
  removeBtn: { position: 'absolute', top: -6, right: -6 },
  missingHint: { fontSize: 11, color: Colors.warning, marginTop: 6 },
  uploadBox: { borderWidth: 2, borderColor: Colors.border, borderStyle: 'dashed', borderRadius: BorderRadius.lg, padding: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  uploadLabel: { fontSize: Typography.fontSize.sm, color: Colors.primary, fontWeight: '600' },
  uploadSub: { fontSize: 11, color: Colors.gray400 },
  docPreview: { width: '100%', height: 180, borderRadius: BorderRadius.md, resizeMode: 'cover' },
  fieldLabel: { fontSize: Typography.fontSize.sm, fontWeight: '500', color: Colors.textSecondary, marginBottom: 8 },
  genderRow: { flexDirection: 'row', marginBottom: Spacing.base },
  genderBtn: { flex: 1, paddingVertical: 10, borderRadius: BorderRadius.md, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center' },
  genderBtnActive: { borderColor: Colors.primary, backgroundColor: '#EEF0FF' },
  genderText: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary },
  genderTextActive: { color: Colors.primary, fontWeight: '600' } });
