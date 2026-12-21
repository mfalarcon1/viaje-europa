import { addDays, fromDayNumber, maxISO, minISO, toDayNumber, weekStart, type ISODate } from '@/lib/dates';

/** Lo mínimo de un ítem del calendario que necesita la lógica (destino o actividad). */
export interface PlanLike {
  kind: 'destination' | 'activity';
  title: string;
  startDate: ISODate;
  endDate: ISODate;
  /** 'HH:MM' o null */
  startTime: string | null;
  createdAt: string;
}

export interface DayPlan<T> {
  destinations: T[];
  activities: T[];
}

/** Destinos: primero el que empieza antes; a igual inicio, el que se agregó primero. */
export function compareDestinations(a: PlanLike, b: PlanLike): number {
  if (a.startDate !== b.startDate) return a.startDate < b.startDate ? -1 : 1;
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
}

/** Actividades de un día: por hora (las sin hora al final) y luego por orden de creación. */
export function compareActivities(a: PlanLike, b: PlanLike): number {
  if (a.startTime && b.startTime && a.startTime !== b.startTime) return a.startTime < b.startTime ? -1 : 1;
  if (!a.startTime !== !b.startTime) return a.startTime ? -1 : 1;
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
}

/**
 * Plan de cada día dentro de [from, to]: un destino aparece en todos los días de su rango (recortado al
 * período) y una actividad en su día. Solo trae los días que tienen algo.
 */
export function planByDay<T extends PlanLike>(items: T[], from: ISODate, to: ISODate): Map<ISODate, DayPlan<T>> {
  const map = new Map<ISODate, DayPlan<T>>();
  for (const item of items) {
    const a = maxISO(item.startDate, from);
    const b = minISO(item.endDate, to);
    if (a > b) continue;
    for (let n = toDayNumber(a), end = toDayNumber(b); n <= end; n++) {
      const date = fromDayNumber(n);
      let day = map.get(date);
      if (!day) {
        day = { destinations: [], activities: [] };
        map.set(date, day);
      }
      (item.kind === 'destination' ? day.destinations : day.activities).push(item);
    }
  }
  for (const day of map.values()) {
    day.destinations.sort(compareDestinations);
    day.activities.sort(compareActivities);
  }
  return map;
}

/** Ítems que quedan fuera del período del viaje (por ejemplo, si después se acortó). */
export function outsidePeriod<T extends PlanLike>(items: T[], from: ISODate, to: ISODate): T[] {
  return items.filter((i) => i.endDate < from || i.startDate > to);
}

/**
 * Colores para los destinos (sin verdes, que ya usa el "quién puede"), ordenados para que dos seguidos
 * se distingan bien: azul, naranjo, violeta, cian, rojo, pizarra, magenta, ámbar, rosado.
 */
export const DESTINATION_COLORS = [
  '#1D4ED8',
  '#C2410C',
  '#6D28D9',
  '#0E7490',
  '#BE123C',
  '#334155',
  '#A21CAF',
  '#B45309',
  '#BE185D',
] as const;

/** Clave para comparar nombres de destino: "París" = "paris ". */
export function destinationKey(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Color fijo según el nombre (respaldo cuando el nombre no está en el mapa de colores del viaje). */
export function destinationColor(title: string): string {
  const key = destinationKey(title);
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return DESTINATION_COLORS[h % DESTINATION_COLORS.length];
}

/**
 * Colores de los destinos de un viaje: cada nombre distinto, en el orden dado (primero las ciudades del
 * mapa según se agregaron, después los destinos escritos a mano), recibe el siguiente color de la lista.
 * Así no se repiten colores mientras haya menos de 10 destinos distintos.
 */
export function buildDestinationColors(titles: string[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const t of titles) {
    const key = destinationKey(t);
    if (!key || map.has(key)) continue;
    map.set(key, DESTINATION_COLORS[map.size % DESTINATION_COLORS.length]);
  }
  return map;
}

/**
 * Fila ("carril") de cada destino en cada semana del calendario, para dibujarlos como bandas continuas:
 * dentro de una semana un destino mantiene su carril todos sus días, y dos destinos que se cruzan (un día
 * de viaje entre ciudades) van en carriles distintos. Cada semana se reparte de nuevo desde el carril 0.
 * Clave: `${lunes de la semana}|${id}`.
 */
export function destinationLanes<T extends PlanLike & { id: string }>(
  items: T[],
  from: ISODate,
  to: ISODate,
): Map<string, number> {
  const lanes = new Map<string, number>();
  const dests = items.filter((i) => i.kind === 'destination' && i.startDate <= to && i.endDate >= from);
  if (!dests.length || from > to) return lanes;
  for (let monday = weekStart(from); monday <= to; monday = addDays(monday, 7)) {
    const a = maxISO(monday, from);
    const b = minISO(addDays(monday, 6), to);
    const segments = dests
      .filter((d) => d.startDate <= b && d.endDate >= a)
      .map((d) => ({ d, start: maxISO(d.startDate, a), end: minISO(d.endDate, b) }))
      .sort((x, y) => (x.start !== y.start ? (x.start < y.start ? -1 : 1) : compareDestinations(x.d, y.d)));
    const laneEnds: ISODate[] = [];
    for (const s of segments) {
      let lane = laneEnds.findIndex((end) => end < s.start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = s.end;
      lanes.set(`${monday}|${s.d.id}`, lane);
    }
  }
  return lanes;
}

/** 'HH:MM:SS' (Postgres) → 'HH:MM' */
export function shortTime(t: string | null | undefined): string | null {
  return t ? t.slice(0, 5) : null;
}
