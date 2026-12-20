import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { tripMembers } from '@/db/schema';
import { tripRoute } from '@/lib/server/authz';
import { conflict, json, parseJson, pgCode } from '@/lib/server/http';
import { updateMeSchema } from '@/lib/server/validators';

/** Mi perfil dentro del viaje: color, emoji y desde dónde llego / adónde vuelvo. */
export const PATCH = tripRoute(async (req, { tripId, user }) => {
  const input = await parseJson(req, updateMeSchema);
  try {
    await db
      .update(tripMembers)
      .set(input)
      .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, user.id)));
  } catch (e) {
    if (pgCode(e) === '23505') throw conflict('Ese color ya lo tiene otra persona del viaje.');
    throw e;
  }
  return json({ ok: true });
});
