import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { tripMembers, trips } from '@/db/schema';
import { MAX_MEMBERS, nextFreeColor } from '@/lib/constants';
import { normalizeInviteCode } from '@/lib/invite';
import { activityInsert } from '@/lib/server/activity';
import { getMembership } from '@/lib/server/authz';
import { conflict, json, notFound, parseJson, pgCode, route } from '@/lib/server/http';
import { requireUser, syncUser } from '@/lib/server/session';
import { joinSchema } from '@/lib/server/validators';

/** Unirse a un viaje con su código (o link /unirse/CODIGO). Cada persona recibe un color libre. */
export const POST = route(async (req) => {
  const user = await requireUser();
  await syncUser(user);
  const { code } = await parseJson(req, joinSchema);

  const [trip] = await db
    .select({ id: trips.id, inviteEnabled: trips.inviteEnabled })
    .from(trips)
    .where(eq(trips.inviteCode, normalizeInviteCode(code)))
    .limit(1);
  if (!trip || !trip.inviteEnabled) throw notFound('Código inválido o invitación desactivada.');

  for (let attempt = 0; attempt < 4; attempt++) {
    if (await getMembership(trip.id, user.id)) return json({ tripId: trip.id, alreadyMember: true });
    const taken = await db.select({ color: tripMembers.color }).from(tripMembers).where(eq(tripMembers.tripId, trip.id));
    if (taken.length >= MAX_MEMBERS) throw conflict(`El viaje ya tiene el máximo de ${MAX_MEMBERS} personas.`);
    const color = nextFreeColor(taken.map((t) => t.color));
    if (!color) throw conflict('No quedan colores disponibles en este viaje.');
    try {
      await db.batch([
        db.insert(tripMembers).values({ tripId: trip.id, userId: user.id, role: 'member', color }),
        activityInsert(trip.id, user.id, 'member.joined', { entityType: 'trip', entityId: trip.id }),
      ]);
      return json({ tripId: trip.id, alreadyMember: false }, { status: 201 });
    } catch (e) {
      if (pgCode(e) === '23505') continue; // alguien tomó ese color al mismo tiempo, o ya eras miembro
      throw e;
    }
  }
  throw conflict('No se pudo completar la unión. Intenta de nuevo.');
});
