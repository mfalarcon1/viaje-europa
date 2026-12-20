import { haversineKm, normalizeText } from '@/lib/utils';

/** Forma mínima de un address component de Places API (New) en JS. */
export interface AddressComponentLike {
  longText?: string | null;
  shortText?: string | null;
  types: string[];
}

const CITY_TYPES = ['locality', 'postal_town', 'administrative_area_level_3', 'administrative_area_level_2'];
const CITY_PLACE_TYPES = new Set(['locality', 'postal_town', 'administrative_area_level_3', 'colloquial_area']);

export function extractCity(components: AddressComponentLike[] | null | undefined): {
  city: string | null;
  countryCode: string | null;
  countryName: string | null;
} {
  const list = components ?? [];
  let city: string | null = null;
  for (const t of CITY_TYPES) {
    const c = list.find((x) => x.types.includes(t));
    if (c?.longText) {
      city = c.longText;
      break;
    }
  }
  const country = list.find((x) => x.types.includes('country'));
  return {
    city,
    countryCode: country?.shortText ? country.shortText.toUpperCase().slice(0, 2) : null,
    countryName: country?.longText ?? null,
  };
}

/** ¿El lugar elegido es una ciudad en sí (y no un punto dentro de ella)? */
export function isCityType(types: string[] | null | undefined): boolean {
  return (types ?? []).some((t) => CITY_PLACE_TYPES.has(t));
}

export interface CityLike {
  id: string;
  title: string;
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
}

/** Busca la ciudad del viaje que coincide por nombre (y país, si ambos lo tienen). */
export function findCityByName<T extends CityLike>(cities: T[], name: string, countryCode: string | null): T | null {
  const n = normalizeText(name);
  if (!n) return null;
  return (
    cities.find(
      (c) => normalizeText(c.title) === n && (!countryCode || !c.countryCode || c.countryCode === countryCode),
    ) ?? null
  );
}

/** Ciudad del viaje más cercana a un punto, si está a menos de `maxKm`. */
export function nearestCity<T extends CityLike>(cities: T[], point: { lat: number; lng: number }, maxKm = 40): T | null {
  let best: T | null = null;
  let bestKm = Infinity;
  for (const c of cities) {
    if (c.lat == null || c.lng == null) continue;
    const km = haversineKm(point, { lat: c.lat, lng: c.lng });
    if (km < bestKm) {
      bestKm = km;
      best = c;
    }
  }
  return bestKm <= maxKm ? best : null;
}
