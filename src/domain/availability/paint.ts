import { addDays, compareISO, type ISODate } from '@/lib/dates';
import type { AvailabilityRange, AvailabilityStatus } from './types';

/**
 * "Pintar" sobre la disponibilidad de una persona: el rango nuevo sobrescribe los días propios que se
 * solapan (recortando o dividiendo rangos existentes). Con `status: null` se borran esos días.
 * Resultado: rangos ordenados, sin solapes, y con los adyacentes iguales fusionados.
 * Los ids existentes se conservan cuando es posible para poder hacer un diff mínimo.
 */
export interface PaintOp {
  startDate: ISODate;
  endDate: ISODate;
  status: AvailabilityStatus | null;
  note?: string | null;
}

export function normalizeNote(note: string | null | undefined): string | null {
  const t = note?.trim();
  return t ? t.slice(0, 280) : null;
}

export function sortRanges<T extends Pick<AvailabilityRange, 'startDate'>>(ranges: T[]): T[] {
  return [...ranges].sort((a, b) => compareISO(a.startDate, b.startDate));
}

export function paintRanges(existing: AvailabilityRange[], op: PaintOp): AvailabilityRange[] {
  if (compareISO(op.startDate, op.endDate) > 0) throw new Error('La fecha de inicio es posterior a la de fin');
  const out: AvailabilityRange[] = [];

  for (const r of existing) {
    const overlaps = !(r.endDate < op.startDate || r.startDate > op.endDate);
    if (!overlaps) {
      out.push({ ...r });
      continue;
    }
    let idUsed = false;
    if (r.startDate < op.startDate) {
      out.push({ ...r, endDate: addDays(op.startDate, -1) });
      idUsed = true;
    }
    if (r.endDate > op.endDate) {
      const right: AvailabilityRange = { ...r, startDate: addDays(op.endDate, 1) };
      if (idUsed) delete right.id;
      out.push(right);
    }
  }

  if (op.status) {
    out.push({ startDate: op.startDate, endDate: op.endDate, status: op.status, note: normalizeNote(op.note) });
  }
  return mergeAdjacent(sortRanges(out));
}

/** Fusiona rangos contiguos con el mismo estado y la misma nota. Espera rangos ordenados y sin solapes. */
export function mergeAdjacent(sorted: AvailabilityRange[]): AvailabilityRange[] {
  const res: AvailabilityRange[] = [];
  for (const r of sorted) {
    const last = res[res.length - 1];
    if (
      last &&
      last.status === r.status &&
      (last.note ?? null) === (r.note ?? null) &&
      addDays(last.endDate, 1) === r.startDate
    ) {
      last.endDate = r.endDate;
      if (!last.id && r.id) last.id = r.id;
    } else {
      res.push({ ...r });
    }
  }
  return res;
}

export interface RangeDiff {
  inserts: AvailabilityRange[];
  updates: (AvailabilityRange & { id: string })[];
  deletes: string[];
}

/** Cambios mínimos para pasar de `before` a `after` (para aplicarlos en una sola transacción). */
export function diffRanges(before: AvailabilityRange[], after: AvailabilityRange[]): RangeDiff {
  const beforeById = new Map<string, AvailabilityRange>();
  for (const r of before) if (r.id) beforeById.set(r.id, r);

  const kept = new Set<string>();
  const inserts: AvailabilityRange[] = [];
  const updates: (AvailabilityRange & { id: string })[] = [];

  for (const r of after) {
    const prev = r.id ? beforeById.get(r.id) : undefined;
    if (r.id && prev && !kept.has(r.id)) {
      kept.add(r.id);
      const changed =
        prev.startDate !== r.startDate ||
        prev.endDate !== r.endDate ||
        prev.status !== r.status ||
        (prev.note ?? null) !== (r.note ?? null);
      if (changed) updates.push({ ...r, id: r.id });
    } else {
      const { id: _drop, ...rest } = r;
      inserts.push(rest);
    }
  }
  const deletes = [...beforeById.keys()].filter((id) => !kept.has(id));
  return { inserts, updates, deletes };
}
