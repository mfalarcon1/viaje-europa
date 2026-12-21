import { db } from '@/db';
import { planItems } from '@/db/schema';
import { activityInsert } from '@/lib/server/activity';
import { tripRoute } from '@/lib/server/authz';
import { json, parseJson } from '@/lib/server/http';
import { assertWithinTrip, tripPeriodQuery } from '@/lib/server/trip-period';
import { createPlanItemSchema } from '@/lib/server/validators';

/**
 * Fijar un destino (ciudad durante un rango de días) o una actividad (un día, hora opcional) en el
 * calendario. Cualquiera del viaje puede hacerlo.
 */
export const POST = tripRoute(async (req, { tripId, user }) => {
  const input = await parseJson(req, createPlanItemSchema);
  const isActivity = input.kind === 'activity';
  const startDate = input.startDate;
  const endDate = isActivity ? input.startDate : (input.endDate ?? input.startDate);

  const [trip] = await tripPeriodQuery(tripId);
  assertWithinTrip(trip, startDate, endDate);

  const id = crypto.randomUUID();
  await db.batch([
    db.insert(planItems).values({
      id,
      tripId,
      kind: input.kind,
      title: input.title,
      startDate,
      endDate,
      startTime: isActivity ? input.startTime : null,
      placeId: input.placeId ?? null,
      note: input.note,
      createdBy: user.id,
    }),
    activityInsert(tripId, user.id, 'plan.added', {
      entityType: 'plan',
      entityId: id,
      meta: { title: input.title, kind: input.kind, date: startDate },
    }),
  ]);
  return json({ id }, { status: 201 });
});
