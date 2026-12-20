import { fromDayNumber, toDayNumber, type ISODate } from '@/lib/dates';
import type { PersonRanges } from './types';

/**
 * Buscador de ventanas: "periodos de al menos N días con al menos K personas" (o con personas
 * específicas). Cada persona es un bit; por día se calcula la máscara de quién puede. Para cada día
 * de inicio se alarga la ventana mientras el grupo común cumpla las condiciones, y solo se guardan
 * ventanas maximales (no se pueden alargar hacia ningún lado con el mismo grupo).
 *
 * Puntaje por persona = (días disponible + 0,5 × días "tal vez") / duración.
 * Orden: puntaje total ↓, duración ↓, fecha de inicio ↑.
 */
export interface WindowQuery {
  from: ISODate;
  to: ISODate;
  minDays: number;
  minPeople: number;
  requiredUserIds?: string[];
  /** Si es false, los días "tal vez" no cuentan como disponibilidad. Por defecto true. */
  includeMaybe?: boolean;
  limit?: number;
}

export interface WindowResult {
  startDate: ISODate;
  endDate: ISODate;
  days: number;
  userIds: string[];
  /** Días "tal vez" de cada persona dentro de la ventana (0 = disponible todos los días). */
  maybeDays: Record<string, number>;
  score: number;
}

export const MAYBE_WEIGHT = 0.5;
const MAX_PEOPLE = 30;

export function popcount(x: number): number {
  let v = x - ((x >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

interface DayMasks {
  start: number;
  days: number;
  /** quién puede ese día (disponible, o "tal vez" si includeMaybe) */
  can: Int32Array;
  /** quién está "disponible" (seguro) ese día */
  sure: Int32Array;
}

export function buildDayMasks(people: PersonRanges[], from: ISODate, to: ISODate, includeMaybe: boolean): DayMasks {
  const start = toDayNumber(from);
  const end = toDayNumber(to);
  const days = Math.max(0, end - start + 1);
  const can = new Int32Array(days);
  const sure = new Int32Array(days);
  people.forEach((p, i) => {
    const bit = 1 << i;
    for (const r of p.ranges) {
      if (r.status === 'maybe' && !includeMaybe) continue;
      const a = Math.max(toDayNumber(r.startDate), start) - start;
      const b = Math.min(toDayNumber(r.endDate), end) - start;
      for (let d = a; d <= b; d++) {
        can[d] |= bit;
        if (r.status === 'available') sure[d] |= bit;
      }
    }
  });
  return { start, days, can, sure };
}

export function findWindows(people: PersonRanges[], q: WindowQuery): WindowResult[] {
  if (people.length > MAX_PEOPLE) throw new Error(`Máximo ${MAX_PEOPLE} personas`);
  const required = q.requiredUserIds ?? [];
  if (required.some((id) => !people.some((p) => p.userId === id))) return [];

  const { start, days: D, can, sure } = buildDayMasks(people, q.from, q.to, q.includeMaybe ?? true);
  const reqMask = required.reduce((m, id) => m | (1 << people.findIndex((p) => p.userId === id)), 0);
  const minPeople = Math.max(1, q.minPeople, popcount(reqMask));
  const minDays = Math.max(1, Math.floor(q.minDays));

  // Prefijos de días "seguros" por persona → días tal vez en O(1).
  const prefSure = people.map((_, i) => {
    const arr = new Int32Array(D + 1);
    for (let d = 0; d < D; d++) arr[d + 1] = arr[d] + ((sure[d] >>> i) & 1);
    return arr;
  });

  const ok = (m: number) => (m & reqMask) === reqMask && popcount(m) >= minPeople;
  const results: WindowResult[] = [];

  const record = (s: number, e: number, mask: number) => {
    const len = e - s + 1;
    const userIds: string[] = [];
    const maybeDays: Record<string, number> = {};
    let score = 0;
    people.forEach((p, i) => {
      if (((mask >>> i) & 1) === 0) return;
      const sureDays = prefSure[i][e + 1] - prefSure[i][s];
      const maybe = len - sureDays;
      userIds.push(p.userId);
      maybeDays[p.userId] = maybe;
      score += (sureDays + MAYBE_WEIGHT * maybe) / len;
    });
    results.push({
      startDate: fromDayNumber(start + s),
      endDate: fromDayNumber(start + e),
      days: len,
      userIds,
      maybeDays,
      score: Math.round(score * 1000) / 1000,
    });
  };

  for (let s = 0; s < D; s++) {
    let cur = can[s];
    if (!ok(cur)) continue;
    let e = s;
    for (;;) {
      if (e + 1 < D && (cur & can[e + 1]) === cur) {
        e++;
        continue;
      }
      // [s, e] no se puede alargar a la derecha con el mismo grupo.
      const leftMaximal = s === 0 || (can[s - 1] & cur) !== cur;
      if (leftMaximal && e - s + 1 >= minDays) record(s, e, cur);
      if (e + 1 >= D) break;
      cur &= can[e + 1];
      if (!ok(cur)) break;
      e++;
    }
  }

  results.sort((a, b) => b.score - a.score || b.days - a.days || (a.startDate < b.startDate ? -1 : 1));
  return results.slice(0, q.limit ?? 30);
}
