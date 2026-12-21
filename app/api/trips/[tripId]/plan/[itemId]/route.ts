import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { planItems } from '@/db/schema';
import { tripRoute } from '@/lib/server/authz';
import { badRequest, json, noContent, notFound, parseJson } from '@/lib/server/http';
import { assertWithinTrip, tripPeriodQuery } from '@/lib/server/trip-period';
import { updatePlanItemSchema } from '@/lib/server/validators';
import { isUuid } from '@/lib/utils';

const GONE = 'Eso ya no está en el calendario (quizás alguien lo borró).';

/** Editar o mover un destino o actividad. Es un plan compartido: cualquiera del viaje puede. */
export const PATCH = tripRoute(async (req, { tripId, params }) => {
  if (!isUuid(params.itemId)) throw notFound(GONE);
  const input = await parseJson(req, updatePlanItemSchema);
  const [[item], [trip]] = await db.batch([
    db
      .select({ kind: planItems.kind, startDate: planItems.startDate, endDate: planItems.endDate })
      .from(planItems)
      .where(and(eq(planItems.tripId, tripId), eq(planItems.id, params.itemId)))
      .limit(1),
    tripPeriodQuery(tripId),
  ]);
  if (!item) throw notFound(GONE);

  const isActivity = item.kind === 'activity';
  const startDate = input.startDate ?? item.startDate;
  const endDate = isActivity ? startDate : (input.endDate ?? item.endDate);
  if (endDate < startDate) throw badRequest('Termina antes de empezar.');
  assertWithinTrip(trip, startDate, endDate);

  await db
    .update(planItems)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
      ...(input.placeId !== undefined ? { placeId: input.placeId } : {}),
      ...(isActivity && input.startTime !== undefined ? { startTime: input.startTime } : {}),
      startDate,
      endDate,
    })
    .where(and(eq(planItems.tripId, tripId), eq(planItems.id, params.itemId)));
  return json({ ok: true });
});

/** Quitar un destino o actividad del calendario (cualquiera del viaje). */
export const DELETE = tripRoute(async (_req, { tripId, params }) => {
  if (!isUuid(params.itemId)) throw notFound(GONE);
  const deleted = await db
    .delete(planItems)
    .where(and(eq(planItems.tripId, tripId), eq(planItems.id, params.itemId)))
    .returning({ id: planItems.id });
  if (deleted.length === 0) throw notFound(GONE);
  return noContent();
});
