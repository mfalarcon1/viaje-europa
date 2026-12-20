import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/** Texto sin tildes, en minúsculas y sin signos: para comparar nombres ("Lisboa" = "lisboa"). */
export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function plural(n: number, singular: string, pluralForm?: string): string {
  return `${n} ${n === 1 ? singular : (pluralForm ?? `${singular}s`)}`;
}

/** Distancia en km entre dos coordenadas (haversine). */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Link a Google Maps (Maps URLs, gratis): abre el lugar exacto si hay place_id. */
export function googleMapsUrl(opts: { lat?: number | null; lng?: number | null; placeId?: string | null; title?: string }) {
  const params = new URLSearchParams({ api: '1' });
  if (opts.lat != null && opts.lng != null) params.set('query', `${opts.lat},${opts.lng}`);
  else params.set('query', opts.title ?? '');
  if (opts.placeId) params.set('query_place_id', opts.placeId);
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

/** "jueves 8 de julio" → "Jueves 8 de julio" (solo la primera letra). */
export function capitalizeFirst(s: string): string {
  return s ? s.charAt(0).toLocaleUpperCase('es-CL') + s.slice(1) : s;
}
