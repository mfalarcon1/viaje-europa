import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { tripMembers } from '@/db/schema';
import { activityInsert } from '@/lib/server/activity';
import { tripRoute } from '@/lib/server/authz';
import { json, parseJson } from '@/lib/server/http';
import { availabilityDoneSchema } from '@/lib/server/validators';

/** Marcar (o desmarcar) "ya cargué mis fechas": alimenta el aviso de quién falta. */
export const POST = tripRoute(async (req, { tripId, user }) => {
  const { done } = await parseJson(req, availabilityDoneSchema);
  const update = db
    .update(tripMembers)
    .set({ availabilityDoneAt: done ? new Date() : null })
    .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, user.id)));
  if (done) await db.batch([update, activityInsert(tripId, user.id, 'availability.done', { entityType: 'trip', entityId: tripId })]);
  else await update;
  return json({ ok: true });
});
