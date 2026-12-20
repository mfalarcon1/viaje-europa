/** 12 colores con contraste AA sobre texto blanco. Cada miembro de un viaje tiene uno distinto. */
export const MEMBER_COLORS = [
  '#1D4ED8', // azul
  '#BE123C', // rosa
  '#15803D', // verde
  '#B45309', // ámbar
  '#6D28D9', // violeta
  '#0E7490', // cian
  '#BE185D', // fucsia
  '#4D7C0F', // lima
  '#C2410C', // naranja
  '#334155', // pizarra
  '#0F766E', // turquesa
  '#A21CAF', // magenta
] as const;

export const MAX_MEMBERS = MEMBER_COLORS.length;

export function nextFreeColor(taken: readonly string[]): string | null {
  const used = new Set(taken.map((c) => c.toUpperCase()));
  return MEMBER_COLORS.find((c) => !used.has(c)) ?? null;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const PLACE_CATEGORIES = {
  attraction: { label: 'Atracción', emoji: '📍' },
  museum: { label: 'Museo', emoji: '🏛️' },
  food: { label: 'Comida', emoji: '🍽️' },
  nightlife: { label: 'Bar o vida nocturna', emoji: '🍸' },
  nature: { label: 'Naturaleza', emoji: '🌳' },
  shopping: { label: 'Compras', emoji: '🛍️' },
  event: { label: 'Evento', emoji: '🎟️' },
  lodging: { label: 'Alojamiento', emoji: '🛏️' },
  other: { label: 'Otro', emoji: '⭐' },
} as const;
export type PlaceCategory = keyof typeof PLACE_CATEGORIES;
export const PLACE_CATEGORY_KEYS = Object.keys(PLACE_CATEGORIES) as PlaceCategory[];

export const WISH_KINDS = {
  city: 'Ciudad',
  place: 'Lugar',
  activity: 'Actividad',
  experience: 'Experiencia',
} as const;
export type WishKind = keyof typeof WISH_KINDS;
export const WISH_KIND_KEYS = Object.keys(WISH_KINDS) as WishKind[];

export const WISH_PRIORITIES = {
  must: { label: 'Imprescindible', emoji: '🔥' },
  would_like: { label: 'Me gustaría', emoji: '🙂' },
  if_possible: { label: 'Si se da', emoji: '🤷' },
} as const;
export type WishPriority = keyof typeof WISH_PRIORITIES;
export const WISH_PRIORITY_KEYS = Object.keys(WISH_PRIORITIES) as WishPriority[];

export const CURRENCIES = ['EUR', 'GBP', 'CHF', 'CZK', 'USD', 'CLP'] as const;

export const AVAILABILITY_LABELS = { available: 'Disponible', maybe: 'Tal vez' } as const;

/** Sesgo de búsqueda del autocompletado hacia Europa (no restringe: igual encuentra Santiago). */
export const EUROPE_BOUNDS = { north: 71.5, south: 34, west: -25, east: 45 };
export const EUROPE_CENTER = { lat: 48.5, lng: 10 };
