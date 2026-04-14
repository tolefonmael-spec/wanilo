// ============================================================
// WANILO - Service Google Maps
// ============================================================

const MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';

export interface PlaceSuggestion {
  place_id: string;
  description: string;
  main_text: string;
  secondary_text: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface RouteInfo {
  distance_km: number;
  duration_min: number;
  polyline: string;
}

export const mapsService = {
  // Autocomplétion d'adresses — Places API
  async autocomplete(input: string, country = 'BJ'): Promise<PlaceSuggestion[]> {
    if (!MAPS_API_KEY || input.trim().length < 2) return [];
    try {
      // Utiliser un proxy CORS-safe : pas de restriction d'origine sur React Native
      const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json`
        + `?input=${encodeURIComponent(input)}`
        + `&components=country:${country}`
        + `&language=fr`
        + `&types=geocode`
        + `&key=${MAPS_API_KEY}`;

      const res = await fetch(url);
      const json = await res.json();

      // Log pour debug
      if (json.status !== 'OK' && json.status !== 'ZERO_RESULTS') {
        console.warn('[Maps] autocomplete status:', json.status, json.error_message ?? '');
      }

      if (json.status !== 'OK') return [];

      return (json.predictions ?? []).map((p: any) => ({
        place_id: p.place_id,
        description: p.description,
        main_text: p.structured_formatting?.main_text ?? p.description,
        secondary_text: p.structured_formatting?.secondary_text ?? '' }));
    } catch (e) {
      console.warn('[Maps] autocomplete error:', e);
      return [];
    }
  },

  // Coordonnées GPS d'un lieu
  async getCoordinates(placeId: string): Promise<Coordinates | null> {
    if (!MAPS_API_KEY) return null;
    try {
      const url = `https://maps.googleapis.com/maps/api/place/details/json`
        + `?place_id=${placeId}`
        + `&fields=geometry`
        + `&key=${MAPS_API_KEY}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.status !== 'OK') return null;
      const loc = json.result?.geometry?.location;
      if (!loc) return null;
      return { lat: loc.lat, lng: loc.lng };
    } catch {
      return null;
    }
  },

  // Géocoder une adresse texte → GPS
  async geocode(address: string): Promise<Coordinates | null> {
    if (!MAPS_API_KEY) return null;
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json`
        + `?address=${encodeURIComponent(address)}`
        + `&region=BJ`
        + `&key=${MAPS_API_KEY}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.status !== 'OK' || !json.results?.[0]) return null;
      const loc = json.results[0].geometry.location;
      return { lat: loc.lat, lng: loc.lng };
    } catch {
      return null;
    }
  },

  // Distance et durée — Directions API
  async getRoute(origin: Coordinates, destination: Coordinates): Promise<RouteInfo | null> {
    if (!MAPS_API_KEY) return null;
    try {
      const url = `https://maps.googleapis.com/maps/api/directions/json`
        + `?origin=${origin.lat},${origin.lng}`
        + `&destination=${destination.lat},${destination.lng}`
        + `&mode=driving`
        + `&language=fr`
        + `&key=${MAPS_API_KEY}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.status !== 'OK' || !json.routes?.[0]) return null;
      const leg = json.routes[0].legs[0];
      return {
        distance_km: Math.round((leg.distance.value / 1000) * 10) / 10,
        duration_min: Math.round(leg.duration.value / 60),
        polyline: json.routes[0].overview_polyline.points };
    } catch {
      return null;
    }
  },

  // Prix suggéré selon la distance
  calculateSuggestedPrice(distanceKm: number): number {
    const BASE = 500;
    const PER_KM = 150;
    return Math.max(BASE, Math.round((BASE + distanceKm * PER_KM) / 100) * 100);
  } };
