import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Ionicons } from '@expo/vector-icons';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { DateTimePicker } from '@/components/common/DateTimePicker';
import { AddressInput } from '@/components/common/AddressInput';
import { tripService } from '@/services/tripService';
import { mapsService, Coordinates } from '@/services/mapsService';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatPrice } from '@/utils';

const schema = z.object({
  meeting_point: z.string().min(3, 'Point de rendez-vous requis'),
  available_seats: z.string().refine((v) => parseInt(v) >= 1 && parseInt(v) <= 8, 'Entre 1 et 8 places'),
  price_per_seat: z.string().refine((v) => parseInt(v) > 0, 'Prix invalide'),
  description: z.string().optional() });

type FormData = z.infer<typeof schema>;

export default function CreateTripScreen() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [departureTime, setDepartureTime] = useState('');

  // Adresses avec coordonnées
  const [originAddress, setOriginAddress] = useState('');
  const [originCoords, setOriginCoords] = useState<Coordinates | null>(null);
  const [destAddress, setDestAddress] = useState('');
  const [destCoords, setDestCoords] = useState<Coordinates | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ distance_km: number; duration_min: number } | null>(null);
  const [suggestedPrice, setSuggestedPrice] = useState<number | null>(null);

  const { control, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { available_seats: '3', price_per_seat: '1000' } });

  const handleOriginSelect = async (address: string, coords: Coordinates | null) => {
    setOriginAddress(address);
    setOriginCoords(coords);
    if (coords && destCoords) await calculateRoute(coords, destCoords);
  };

  const handleDestSelect = async (address: string, coords: Coordinates | null) => {
    setDestAddress(address);
    setDestCoords(coords);
    if (originCoords && coords) await calculateRoute(originCoords, coords);
  };

  const calculateRoute = async (origin: Coordinates, dest: Coordinates) => {
    const route = await mapsService.getRoute(origin, dest);
    if (route) {
      setRouteInfo(route);
      const price = mapsService.calculateSuggestedPrice(route.distance_km);
      setSuggestedPrice(price);
      setValue('price_per_seat', String(price));
    }
  };

  const onSubmit = async (data: FormData) => {
    if (!profile?.is_driver_verified) {
      Alert.alert('Non autorisé', 'Votre compte conducteur n\'est pas encore validé.');
      return;
    }
    if (!originAddress || !destAddress) {
      Alert.alert('Adresses requises', 'Renseignez le point de départ et la destination.');
      return;
    }
    if (!departureTime) {
      Alert.alert('Date requise', 'Sélectionnez la date et l\'heure de départ.');
      return;
    }

    setIsLoading(true);
    try {
      // Géocoder si pas de coords (saisie manuelle)
      let oCoords = originCoords ?? await mapsService.geocode(originAddress);
      let dCoords = destCoords ?? await mapsService.geocode(destAddress);

      const trip = await tripService.createTrip(profile.id, {
        origin_address: originAddress,
        origin_lat: oCoords?.lat ?? 6.3702928,
        origin_lng: oCoords?.lng ?? 2.3912362,
        destination_address: destAddress,
        destination_lat: dCoords?.lat ?? 6.3702928,
        destination_lng: dCoords?.lng ?? 2.3912362,
        meeting_point: data.meeting_point,
        departure_time: departureTime,
        available_seats: parseInt(data.available_seats),
        price_per_seat: parseInt(data.price_per_seat),
        description: data.description });

      Alert.alert(
        'Trajet publié ! 🎉',
        'Votre trajet est maintenant visible par les passagers.',
        [
          {
            text: 'Voir le trajet',
            onPress: () => router.push(`/trips/${trip.id}`) },
          {
            text: "Retour à l'accueil",
            onPress: () => router.replace('/(tabs)/home') },
        ]
      );
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Publication échouée');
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

        <Text style={s.title}>Publier un trajet</Text>
        <Text style={s.subtitle}>Renseignez les détails de votre trajet</Text>

        {/* Adresses avec autocomplétion */}
        <AddressInput
          label="Point de départ *"
          placeholder="Ville, quartier, rue..."
          value={originAddress}
          onSelect={(addr, coords) => handleOriginSelect(addr, coords)}
          leftIcon="radio-button-on-outline"
        />
        <AddressInput
          label="Destination *"
          placeholder="Ville, quartier, rue..."
          value={destAddress}
          onSelect={(addr, coords) => handleDestSelect(addr, coords)}
          leftIcon="location-outline"
        />

        {/* Info de route calculée */}
        {routeInfo && (
          <View style={s.routeInfo}>
            <View style={s.routeInfoItem}>
              <Ionicons name="map-outline" size={16} color={Colors.primary} />
              <Text style={s.routeInfoText}>{routeInfo.distance_km} km</Text>
            </View>
            <View style={s.routeInfoItem}>
              <Ionicons name="time-outline" size={16} color={Colors.primary} />
              <Text style={s.routeInfoText}>~{routeInfo.duration_min} min</Text>
            </View>
            {suggestedPrice && (
              <View style={s.routeInfoItem}>
                <Ionicons name="wallet-outline" size={16} color={Colors.success} />
                <Text style={[s.routeInfoText, { color: Colors.success }]}>
                  Prix suggéré : {formatPrice(suggestedPrice)}
                </Text>
              </View>
            )}
          </View>
        )}

        <Controller control={control} name="meeting_point"
          render={({ field: { onChange, value } }) => (
            <Input label="Point de rendez-vous exact *"
              placeholder="Ex: Devant la pharmacie centrale"
              leftIcon="pin-outline" value={value} onChangeText={onChange}
              error={errors.meeting_point?.message} />
          )} />

        <DateTimePicker
          label="Date et heure de départ *"
          value={departureTime}
          onChange={setDepartureTime}
          minDate={new Date()}
        />

        <View style={s.row}>
          <Controller control={control} name="available_seats"
            render={({ field: { onChange, value } }) => (
              <Input label="Places disponibles *" placeholder="3"
                keyboardType="numeric" leftIcon="people-outline"
                value={value} onChangeText={onChange}
                error={errors.available_seats?.message}
                containerStyle={{ flex: 1, marginRight: 8 }} />
            )} />
          <Controller control={control} name="price_per_seat"
            render={({ field: { onChange, value } }) => (
              <Input label="Prix / place (FCFA) *" placeholder="1000"
                keyboardType="numeric" leftIcon="wallet-outline"
                value={value} onChangeText={onChange}
                error={errors.price_per_seat?.message}
                containerStyle={{ flex: 1 }} />
            )} />
        </View>

        <Controller control={control} name="description"
          render={({ field: { onChange, value } }) => (
            <Input label="Infos complémentaires (optionnel)"
              placeholder="Bagages autorisés, climatisation..."
              leftIcon="information-circle-outline"
              value={value ?? ''} onChangeText={onChange}
              multiline containerStyle={{ marginBottom: Spacing.base }} />
          )} />

        <View style={s.infoBox}>
          <Ionicons name="shield-checkmark-outline" size={16} color={Colors.info} />
          <Text style={s.infoText}>
            Le paiement est conservé par Wanilo et versé au conducteur uniquement après confirmation de fin de trajet par les deux parties.
          </Text>
        </View>

        <Button label="Publier le trajet" onPress={handleSubmit(onSubmit)}
          loading={isLoading} fullWidth style={{ marginTop: Spacing.lg, marginBottom: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  content: { paddingHorizontal: Spacing.xl, paddingTop: 56, flexGrow: 1 },
  backBtn: { marginBottom: Spacing.lg, alignSelf: 'flex-start' },
  title: { fontSize: Typography.fontSize['2xl'], fontWeight: '800', color: Colors.textPrimary, marginBottom: 6 },
  subtitle: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.xl },
  routeCard: { backgroundColor: Colors.gray50, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: Spacing.base, borderWidth: 1, borderColor: Colors.border, zIndex: 10 },
  routeInfo: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: '#EEF0FF', borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: Spacing.base },
  routeInfoItem: { flexDirection: 'row', alignItems: 'center' },
  routeInfoText: { fontSize: Typography.fontSize.sm, color: Colors.primary, fontWeight: '600' },
  row: { flexDirection: 'row' },
  infoBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: Colors.infoLight, borderRadius: BorderRadius.md, padding: Spacing.md },
  infoText: { flex: 1, fontSize: 12, color: Colors.info, lineHeight: 18 } });
