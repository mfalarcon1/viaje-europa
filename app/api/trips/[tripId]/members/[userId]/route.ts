import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { tripMembers } from '@/db/schema';
import { activityInsert } from '@/lib/server/activity';
import { tripRoute } from '@/lib/server/authz';
import { badRequest, forbidden, json, noContent, notFound, parseJson } from '@/lib/server/http';
import { updateRoleSchema } from '@/lib/server/validators';

async function loadMembers(tripId: string) {
  return db
    .select({ userId: tripMembers.userId, role: tripMembers.role })
    .from(tripMembers)
    .where(eq(tripMembers.tripId, tripId));
}

/** Cambiar el rol de alguien (solo organizadores). Siempre debe quedar al menos un organizador. */
export const PATCH = tripRoute(
  async (req, { tripId, params }) => {
    const { role } = await parseJson(req, updateRoleSchema);
    const members = await loadMembers(tripId);
    const target = members.find((m) => m.userId === params.userId);
    if (!target) throw notFound('Esa persona no está en el viaje.');
    const organizers = members.filter((m) => m.role === 'organizer').length;
    if (target.role === 'organizer' && role === 'member' && organizers <= 1) {
      throw badRequest('Debe quedar al menos un organizador. Nombra a otra persona antes.');
    }
    await db
      .update(tripMembers)
      .set({ role })
      .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, target.userId)));
    return json({ ok: true });
  },
  { role: 'organizer' },
);

/**
 * Sacar a alguien del viaje (organizadores) o salir uno mismo. Se borran su disponibilidad, votos y
 * deseos; sus pins y comentarios quedan para el grupo.
 */
export const DELETE = tripRoute(async (_req, ctx) => {
  const { tripId, params, user, member } = ctx;
  const isSelf = params.userId === user.id;
  if (!isSelf && member.role !== 'organizer') throw forbidden('Solo los organizadores pueden sacar a alguien.');

  const members = await loadMembers(tripId);
  const target = members.find((m) => m.userId === params.userId);
  if (!target) throw notFound('Esa persona no está en el viaje.');
  if (members.length === 1) throw badRequest('Eres la única persona del viaje: si quieres, elimina el viaje.');
  const organizers = members.filter((m) => m.role === 'organizer').length;
  if (target.role === 'organizer' && organizers <= 1) {
    throw badRequest('Debe quedar al menos un organizador. Nombra a otra persona antes de salir.');
  }

  await db.batch([
    db.delete(tripMembers).where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, target.userId))),
    activityInsert(tripId, target.userId, 'member.left', { entityType: 'trip', entityId: tripId, meta: { byOrganizer: !isSelf } }),
  ]);
  return noContent();
});
