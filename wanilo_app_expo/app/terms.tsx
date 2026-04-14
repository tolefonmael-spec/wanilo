import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '@/theme';

export default function TermsScreen() {
  const router = useRouter();
  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={22} color={Colors.textPrimary}/></TouchableOpacity>
        <Text style={s.title}>Conditions d'utilisation</Text>
        <View style={{ width: 22 }}/>
      </View>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.date}>En vigueur depuis le 1er avril 2026</Text>
        {[
          { title: '1. Objet', content: 'Wanilo est une plateforme de mise en relation entre conducteurs et passagers pour le covoiturage au Bénin. Wanilo n\'est pas un service de transport, mais un intermédiaire facilitant les trajets entre particuliers.' },
          { title: '2. Inscription', content: '• L\'inscription est gratuite\n• Vous devez avoir au moins 18 ans\n• Une période d\'essai gratuite de 14 jours est accordée\n• La validation du compte par notre équipe est requise\n• Vous êtes responsable de l\'exactitude des informations fournies' },
          { title: '3. Conducteurs', content: '• Doivent posséder un permis de conduire valide\n• Doivent soumettre leur dossier pour validation\n• Ne peuvent proposer qu\'un prix couvrant les frais réels (pas de profit)\n• Sont responsables de l\'entretien de leur véhicule\n• Peuvent être évalués par les passagers' },
          { title: '4. Paiements et commission', content: '• Le paiement s\'effectue via Flooz, MTN MoMo ou Celtis Money\n• Les fonds sont conservés par Wanilo jusqu\'à confirmation du trajet (escrow)\n• Une commission de 10% est prélevée sur chaque transaction\n• En cas d\'annulation avant le trajet : remboursement intégral\n• En cas de litige : Wanilo arbitre et peut rembourser partiellement' },
          { title: '5. Responsabilités', content: '• Wanilo n\'est pas responsable des accidents, retards ou litiges entre utilisateurs\n• Les conducteurs sont responsables de leur conduite\n• Les passagers sont responsables de leurs comportements\n• En cas de no-show conducteur : remboursement intégral au passager' },
          { title: '6. Interdictions', content: '• Utilisation commerciale non autorisée\n• Transport de marchandises illégales\n• Harcèlement ou discrimination\n• Faux profils ou usurpation d\'identité\n• Contournement du système de paiement' },
          { title: '7. Résiliation', content: 'Wanilo se réserve le droit de suspendre ou supprimer tout compte en cas de violation des présentes conditions, sans préavis ni remboursement des frais éventuels.' },
          { title: '8. Droit applicable', content: 'Les présentes conditions sont régies par le droit béninois. Tout litige sera soumis aux tribunaux compétents de Cotonou, Bénin.' },
        ].map(({ title, content }) => (
          <View key={title} style={s.section}>
            <Text style={s.sectionTitle}>{title}</Text>
            <Text style={s.sectionContent}>{content}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base, borderBottomWidth: 1, borderBottomColor: Colors.border },
  title: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.textPrimary },
  content: { padding: Spacing.xl, paddingBottom: 40 },
  date: { fontSize: 12, color: Colors.textSecondary, marginBottom: Spacing.xl, fontStyle: 'italic' },
  section: { marginBottom: Spacing.xl },
  sectionTitle: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.sm },
  sectionContent: { fontSize: 13, color: Colors.textSecondary, lineHeight: 22 } });
