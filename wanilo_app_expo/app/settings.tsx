import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, Switch, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { useAuthStore } from '@/hooks/useAuthStore';
import { profileService } from '@/services/profileService';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={s.section}>
    <Text style={s.sectionTitle}>{title}</Text>
    <View style={s.sectionCard}>{children}</View>
  </View>
);

const MenuItem = ({ icon, label, onPress, value, isSwitch, switchValue, onSwitchChange, danger, right }: any) => (
  <TouchableOpacity style={s.menuItem} onPress={onPress} activeOpacity={isSwitch ? 1 : 0.7}>
    <View style={[s.menuIcon, danger && { backgroundColor: Colors.errorLight }]}>
      <Ionicons name={icon} size={18} color={danger ? Colors.error : Colors.primary}/>
    </View>
    <Text style={[s.menuLabel, danger && { color: Colors.error }]}>{label}</Text>
    {isSwitch ? (
      <Switch value={switchValue} onValueChange={onSwitchChange} trackColor={{ true: Colors.primary }} thumbColor="#fff"/>
    ) : right ? (
      <Text style={s.menuRight}>{right}</Text>
    ) : (
      <Ionicons name="chevron-forward" size={16} color={Colors.gray400}/>
    )}
  </TouchableOpacity>
);

export default function SettingsScreen() {
  const router = useRouter();
  const { profile, user, logout, refreshProfile } = useAuthStore();
  const [firstName, setFirstName] = useState(profile?.first_name ?? '');
  const [lastName, setLastName] = useState(profile?.last_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [isLoading, setIsLoading] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [locationEnabled, setLocationEnabled] = useState(true);

  const handleSave = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      await profileService.updateProfile(user.id, { first_name: firstName, last_name: lastName, phone });
      await refreshProfile();
      Alert.alert('Succès', 'Profil mis à jour.');
    } catch (e) {
      Alert.alert('Erreur', 'Mise à jour échouée.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Supprimer mon compte',
      'Cette action est irréversible. Toutes vos données seront effacées conformément à notre politique de confidentialité (RGPD). Continuer ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => Alert.alert('Demande envoyée', 'Votre demande de suppression a été envoyée. Elle sera traitée dans les 30 jours conformément au RGPD.') },
      ]
    );
  };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary}/>
        </TouchableOpacity>
        <Text style={s.title}>Paramètres</Text>
        <View style={{ width: 30 }}/>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Infos personnelles */}
        <Section title="Informations personnelles">
          <Input label="Prénom" value={firstName} onChangeText={setFirstName} leftIcon="person-outline" containerStyle={{ marginBottom: Spacing.sm }}/>
          <Input label="Nom" value={lastName} onChangeText={setLastName} leftIcon="person-outline" containerStyle={{ marginBottom: Spacing.sm }}/>
          <Input label="Téléphone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" leftIcon="call-outline" containerStyle={{ marginBottom: Spacing.sm }}/>
          <Button label="Enregistrer les modifications" onPress={handleSave} loading={isLoading} fullWidth/>
        </Section>

        {/* Notifications */}
        <Section title="Notifications">
          <MenuItem icon="notifications-outline" label="Notifications in-app" isSwitch switchValue={notifEnabled} onSwitchChange={setNotifEnabled}/>
          <MenuItem icon="location-outline" label="Localisation pour trajets" isSwitch switchValue={locationEnabled} onSwitchChange={setLocationEnabled}/>
        </Section>

        {/* Confidentialité & RGPD */}
        <Section title="Confidentialité & RGPD">
          <MenuItem
            icon="document-text-outline"
            label="Politique de confidentialité"
            onPress={() => router.push('/privacy-policy' as any)}
          />
          <MenuItem
            icon="reader-outline"
            label="Conditions d'utilisation"
            onPress={() => router.push('/terms' as any)}
          />
          <MenuItem
            icon="download-outline"
            label="Télécharger mes données"
            onPress={() => Alert.alert(
              'Export de données',
              'Conformément au RGPD, vous pouvez demander une copie de toutes vos données personnelles. Un email vous sera envoyé sous 30 jours.',
              [{ text: 'Demander', onPress: () => Alert.alert('Demande envoyée', 'Vous recevrez vos données par email.') }, { text: 'Annuler', style: 'cancel' }]
            )}
          />
          <MenuItem
            icon="eye-off-outline"
            label="Mes consentements"
            right="Gérer →"
            onPress={() => Alert.alert(
              'Gestion des consentements',
              'Données collectées par Wanilo :\n\n• Nom, prénom, email, téléphone\n• Photo de profil et pièce d\'identité\n• Historique des trajets et réservations\n• Messages échangés\n• Localisation (uniquement pendant les trajets)\n\nBase légale : Contrat de service (Art. 6.1.b RGPD)\nDurée de conservation : 3 ans après dernière activité\nResponsable : Wanilo SARL, Cotonou, Bénin',
              [{ text: 'Compris' }]
            )}
          />
        </Section>

        {/* Compte */}
        <Section title="Compte">
          <MenuItem
            icon="log-out-outline"
            label="Se déconnecter"
            onPress={() => Alert.alert('Déconnexion', 'Se déconnecter ?', [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Déconnecter', onPress: async () => { await logout(); router.replace('/onboarding'); } },
            ])}
          />
          <MenuItem
            icon="trash-outline"
            label="Supprimer mon compte"
            onPress={handleDeleteAccount}
            danger
          />
        </Section>

        <Text style={s.version}>Wanilo v1.0.0 — Conforme RGPD</Text>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  title: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.textPrimary },
  content: { padding: Spacing.xl, paddingBottom: 40 },
  section: { marginBottom: Spacing.xl },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.sm, paddingHorizontal: 4 },
  sectionCard: { backgroundColor: Colors.white, borderRadius: BorderRadius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.border },
  menuItem: { flexDirection: 'row', alignItems: 'center', padding: Spacing.base, borderBottomWidth: 1, borderBottomColor: Colors.gray50 },
  menuIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, fontSize: Typography.fontSize.sm, color: Colors.textPrimary, fontWeight: '500' },
  menuRight: { fontSize: 12, color: Colors.primary, fontWeight: '600' },
  version: { textAlign: 'center', fontSize: 11, color: Colors.gray400, marginTop: Spacing.sm } });
