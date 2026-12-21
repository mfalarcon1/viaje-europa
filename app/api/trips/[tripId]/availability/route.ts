import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { availability } from '@/db/schema';
import { diffRanges, paintRanges } from '@/domain/availability/paint';
import type { AvailabilityRange } from '@/domain/availability/types';
import { tripRoute } from '@/lib/server/authz';
import { json, notFound, parseJson } from '@/lib/server/http';
import { assertWithinTrip, tripPeriodQuery } from '@/lib/server/trip-period';
import { paintSchema } from '@/lib/server/validators';

/**
 * "Pintar" mi disponibilidad: el rango nuevo sobrescribe mis días que se solapan (status null = borrar).
 * Con `replaceId` se edita un rango existente (se borra y se pinta el nuevo). Se aplica el diff mínimo
 * en una transacción y se devuelve la lista resultante.
 */
export const POST = tripRoute(async (req, { tripId, user }) => {
  const input = await parseJson(req, paintSchema);

  const [[trip], existing] = await db.batch([
    tripPeriodQuery(tripId),
    db
      .select({
        id: availability.id,
        startDate: availability.startDate,
        endDate: availability.endDate,
        status: availability.status,
        note: availability.note,
      })
      .from(availability)
      .where(and(eq(availability.tripId, tripId), eq(availability.userId, user.id))),
  ]);
  // Marcar exige estar dentro del período; borrar se permite en todo el año (por si el período se acortó).
  assertWithinTrip(input.status || !trip ? trip : { ...trip, startDate: null, endDate: null }, input.startDate, input.endDate);

  const before: AvailabilityRange[] = existing;
  let after = before;
  if (input.replaceId) {
    const old = before.find((r) => r.id === input.replaceId);
    if (!old) throw notFound('Ese rango ya no existe (quizás lo cambiaste en otra pestaña).');
    after = paintRanges(after, { startDate: old.startDate, endDate: old.endDate, status: null });
  }
  after = paintRanges(after, {
    startDate: input.startDate,
    endDate: input.endDate,
    status: input.status,
    note: input.note,
  });

  const diff = diffRanges(before, after);
  const mine = and(eq(availability.tripId, tripId), eq(availability.userId, user.id));
  const queries = [
    ...(diff.deletes.length ? [db.delete(availability).where(and(mine, inArray(availability.id, diff.deletes)))] : []),
    ...diff.updates.map((u) =>
      db
        .update(availability)
        .set({ startDate: u.startDate, endDate: u.endDate, status: u.status, note: u.note })
        .where(and(mine, eq(availability.id, u.id))),
    ),
    ...(diff.inserts.length
      ? [db.insert(availability).values(diff.inserts.map((r) => ({ ...r, tripId, userId: user.id })))]
      : []),
  ];
  if (queries.length > 0) await db.batch(queries as [(typeof queries)[number], ...typeof queries]);
  return json({ ok: true, changes: queries.length });
});
