import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '@/theme';

export default function PrivacyPolicyScreen() {
  const router = useRouter();
  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={22} color={Colors.textPrimary}/></TouchableOpacity>
        <Text style={s.title}>Politique de confidentialité</Text>
        <View style={{ width: 22 }}/>
      </View>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.date}>Dernière mise à jour : 1er avril 2026</Text>

        {[
          { title: '1. Responsable du traitement', content: 'Wanilo SARL, société de covoiturage basée à Cotonou, Bénin. Contact : privacy@wanilo.com' },
          { title: '2. Données collectées', content: '• Données d\'identité : nom, prénom, date de naissance, lieu de naissance\n• Données de contact : email, numéro de téléphone, adresse\n• Documents d\'identité : photo de CIP/CNI (chiffrement AES-256)\n• Photo de profil\n• Données de trajet : origines, destinations, historique\n• Données de paiement : numéro mobile money (jamais stocké en clair)\n• Messages échangés entre utilisateurs\n• Données de localisation (uniquement pendant les trajets actifs)' },
          { title: '3. Base légale (RGPD Art. 6)', content: '• Exécution du contrat de service (Art. 6.1.b) : traitement des réservations et paiements\n• Intérêt légitime (Art. 6.1.f) : sécurité, prévention de la fraude\n• Obligation légale (Art. 6.1.c) : conservation des transactions financières' },
          { title: '4. Finalités du traitement', content: '• Permettre la mise en relation conducteurs/passagers\n• Traitement sécurisé des paiements (système escrow)\n• Vérification d\'identité pour la sécurité\n• Amélioration des services\n• Respect des obligations légales' },
          { title: '5. Durée de conservation', content: '• Données de compte : 3 ans après dernière connexion\n• Documents d\'identité : durée du compte + 1 an\n• Historique des transactions : 10 ans (obligation comptable)\n• Messages : 2 ans\n• Données de localisation : 90 jours' },
          { title: '6. Vos droits (RGPD Art. 15-22)', content: 'Vous disposez des droits suivants :\n• Accès à vos données (Art. 15)\n• Rectification (Art. 16)\n• Effacement / "droit à l\'oubli" (Art. 17)\n• Limitation du traitement (Art. 18)\n• Portabilité (Art. 20)\n• Opposition (Art. 21)\n\nPour exercer ces droits : privacy@wanilo.com\nRéponse sous 30 jours.' },
          { title: '7. Sécurité des données', content: '• Chiffrement TLS 1.3 en transit\n• Chiffrement AES-256 au repos\n• Authentification à deux facteurs disponible\n• Contrôles d\'accès stricts\n• Audits de sécurité réguliers\n• Hébergement : Supabase (UE/US avec clauses contractuelles types)' },
          { title: '8. Partage des données', content: 'Vos données ne sont jamais vendues. Elles peuvent être partagées avec :\n• Les autres utilisateurs (nom, photo, note — uniquement ce qui est nécessaire au trajet)\n• Nos prestataires techniques (Supabase, Google Maps)\n• Les autorités compétentes sur demande légale' },
          { title: '9. Contact & réclamations', content: 'DPO Wanilo : privacy@wanilo.com\nVous pouvez également introduire une réclamation auprès de l\'autorité de contrôle compétente.' },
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
