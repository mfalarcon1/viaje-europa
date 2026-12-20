'use client';

import { extractCity, isCityType, type AddressComponentLike } from '@/domain/places/address';
import type { PlaceCategory } from '@/lib/constants';

/** Lugar elegido en el autocompletado o tocando el mapa. Nombre y dirección son SOLO para mostrar. */
export interface PickedPlace {
  googlePlaceId: string | null;
  googleName: string | null;
  address: string | null;
  lat: number;
  lng: number;
  types: string[];
  city: string | null;
  countryCode: string | null;
  countryName: string | null;
  isCity: boolean;
}

/** Campos mínimos pedidos a Places (displayName es lo único "Pro"; se muestra, no se guarda). */
export const PICK_FIELDS = ['id', 'displayName', 'formattedAddress', 'location', 'addressComponents', 'types'];

export function toPicked(place: google.maps.places.Place): PickedPlace | null {
  const loc = place.location;
  if (!loc) return null;
  const components: AddressComponentLike[] = (place.addressComponents ?? []).map((c) => ({
    longText: c.longText,
    shortText: c.shortText,
    types: c.types,
  }));
  const { city, countryCode, countryName } = extractCity(components);
  const types = place.types ?? [];
  return {
    googlePlaceId: place.id ?? null,
    googleName: place.displayName ?? null,
    address: place.formattedAddress ?? null,
    lat: loc.lat(),
    lng: loc.lng(),
    types,
    city,
    countryCode,
    countryName,
    isCity: isCityType(types),
  };
}

export function customPick(lat: number, lng: number): PickedPlace {
  return {
    googlePlaceId: null,
    googleName: null,
    address: null,
    lat,
    lng,
    types: [],
    city: null,
    countryCode: null,
    countryName: null,
    isCity: false,
  };
}

const TYPE_MAP: [string[], PlaceCategory][] = [
  [['museum', 'art_gallery', 'art_museum', 'history_museum'], 'museum'],
  [['bar', 'night_club', 'pub', 'wine_bar', 'cocktail_bar', 'beer_garden'], 'nightlife'],
  [
    ['restaurant', 'cafe', 'bakery', 'coffee_shop', 'ice_cream_shop', 'meal_takeaway', 'food', 'brunch_restaurant', 'tapas_restaurant'],
    'food',
  ],
  [['park', 'national_park', 'beach', 'hiking_area', 'garden', 'botanical_garden', 'natural_feature', 'campground', 'lake'], 'nature'],
  [['shopping_mall', 'store', 'market', 'clothing_store', 'book_store', 'department_store', 'gift_shop'], 'shopping'],
  [['lodging', 'hotel', 'hostel', 'bed_and_breakfast', 'guest_house', 'resort_hotel'], 'lodging'],
  [['stadium', 'event_venue', 'concert_hall', 'performing_arts_theater', 'arena', 'opera_house'], 'event'],
  [
    ['tourist_attraction', 'church', 'monument', 'historical_landmark', 'castle', 'cultural_landmark', 'place_of_worship', 'plaza', 'observation_deck', 'bridge'],
    'attraction',
  ],
];

/** Sugerencia de categoría a partir de los tipos de Google (el grupo puede cambiarla). */
export function categoryFromTypes(types: string[]): PlaceCategory {
  for (const [keys, cat] of TYPE_MAP) if (types.some((t) => keys.includes(t))) return cat;
  return types.includes('point_of_interest') ? 'attraction' : 'other';
}

/**
 * Busca la ciudad de un lugar para crearla en el viaje: autocompletado restringido a ciudades +
 * Place Details solo con `id` y `location` (SKU Essentials). Devuelve null si no se encuentra.
 */
export async function resolveCity(
  lib: google.maps.PlacesLibrary,
  name: string,
  countryName: string | null,
  countryCode: string | null,
): Promise<{ title: string; googlePlaceId: string | null; lat: number; lng: number; countryCode: string | null } | null> {
  try {
    const { suggestions } = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
      input: countryName ? `${name}, ${countryName}` : name,
      includedPrimaryTypes: ['locality', 'postal_town', 'administrative_area_level_3'],
      includedRegionCodes: countryCode ? [countryCode.toLowerCase()] : undefined,
      language: 'es',
    });
    const prediction = suggestions[0]?.placePrediction;
    if (!prediction) return null;
    const place = prediction.toPlace();
    await place.fetchFields({ fields: ['id', 'location'] });
    if (!place.location) return null;
    return { title: name, googlePlaceId: place.id ?? null, lat: place.location.lat(), lng: place.location.lng(), countryCode };
  } catch {
    return null;
  }
}
