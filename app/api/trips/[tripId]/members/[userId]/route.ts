import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { tripMembers } from '@/db/schema';
import { activityInsert } from '@/lib/server/activity';
import { tripRoute } from '@/lib/server/authz';
import { badRequest, forbidden, noContent, notFound } from '@/lib/server/http';

/**
 * Sacar a alguien del viaje (solo quien organiza). Se borran su disponibilidad, votos y deseos; sus pins,
 * comentarios y lo que fijó en el calendario quedan para el grupo. Quien organiza no puede sacarse a sí mismo.
 */
export const DELETE = tripRoute(
  async (_req, { tripId, params, user }) => {
    if (params.userId === user.id) throw forbidden('Quien organiza no puede salir del viaje.');
    const [target] = await db
      .select({ userId: tripMembers.userId, role: tripMembers.role })
      .from(tripMembers)
      .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, params.userId)))
      .limit(1);
    if (!target) throw notFound('Esa persona no está en el viaje.');
    if (target.role === 'organizer') throw badRequest('No se puede sacar a quien organiza.');

    await db.batch([
      db.delete(tripMembers).where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, target.userId))),
      activityInsert(tripId, target.userId, 'member.left', { entityType: 'trip', entityId: tripId, meta: { byOrganizer: true } }),
    ]);
    return noContent();
  },
  { role: 'organizer' },
);
