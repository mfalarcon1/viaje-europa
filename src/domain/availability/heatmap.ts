import { fromDayNumber, toDayNumber, type ISODate } from '@/lib/dates';
import type { PersonRanges } from './types';

/** "Tal vez" cuenta como media persona al pintar el calendario. */
export const MAYBE_WEIGHT = 0.5;

export interface HeatDay {
  date: ISODate;
  available: string[];
  maybe: string[];
  /** disponibles + 0,5 × tal vez */
  weight: number;
}

/** Por cada día del periodo: quiénes pueden y quiénes "tal vez". "Disponible" gana si hubiera solapes. */
export function buildHeatmap(people: PersonRanges[], from: ISODate, to: ISODate, onlyUserIds?: Set<string>): HeatDay[] {
  const start = toDayNumber(from);
  const D = Math.max(0, toDayNumber(to) - start + 1);
  const status: Map<string, 'available' | 'maybe'>[] = Array.from({ length: D }, () => new Map());

  for (const p of people) {
    if (onlyUserIds && !onlyUserIds.has(p.userId)) continue;
    for (const r of p.ranges) {
      const a = Math.max(toDayNumber(r.startDate), start) - start;
      const b = Math.min(toDayNumber(r.endDate), start + D - 1) - start;
      for (let d = a; d <= b; d++) {
        if (status[d].get(p.userId) === 'available') continue;
        status[d].set(p.userId, r.status);
      }
    }
  }

  return status.map((m, d) => {
    const available: string[] = [];
    const maybe: string[] = [];
    for (const [userId, s] of m) (s === 'available' ? available : maybe).push(userId);
    return { date: fromDayNumber(start + d), available, maybe, weight: available.length + MAYBE_WEIGHT * maybe.length };
  });
}
