import { db } from '@/db';
import { tripMembers, trips } from '@/db/schema';
import { MEMBER_COLORS } from '@/lib/constants';
import { generateInviteCode } from '@/lib/invite';
import { activityInsert } from '@/lib/server/activity';
import { HttpError, json, parseJson, pgCode, route } from '@/lib/server/http';
import { requireUser, syncUser } from '@/lib/server/session';
import { createTripSchema } from '@/lib/server/validators';

/** Crear un viaje: quien lo crea queda como organizador. */
export const POST = route(async (req) => {
  const user = await requireUser();
  await syncUser(user);
  const input = await parseJson(req, createTripSchema);

  for (let attempt = 0; attempt < 5; attempt++) {
    const id = crypto.randomUUID();
    try {
      await db.batch([
        db.insert(trips).values({
          id,
          name: input.name,
          description: input.description,
          baseCurrency: input.baseCurrency,
          inviteCode: generateInviteCode(),
          createdBy: user.id,
        }),
        db.insert(tripMembers).values({ tripId: id, userId: user.id, role: 'organizer', color: MEMBER_COLORS[0] }),
        activityInsert(id, user.id, 'trip.created', { entityType: 'trip', entityId: id }),
      ]);
      return json({ id }, { status: 201 });
    } catch (e) {
      if (pgCode(e) === '23505') continue; // código de invitación repetido: probar otro
      throw e;
    }
  }
  throw new HttpError(500, 'No se pudo generar un código de invitación. Intenta de nuevo.');
});
