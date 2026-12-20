import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { votes } from '@/db/schema';
import { tripRoute } from '@/lib/server/authz';
import { json, parseJson } from '@/lib/server/http';
import { voteSchema } from '@/lib/server/validators';

/** Mi voto en un pin: "me gusta", "imperdible" o null para quitarlo. Uno por persona y pin. */
export const POST = tripRoute(async (req, { tripId, user }) => {
  const { placeId, value } = await parseJson(req, voteSchema);
  if (value === null) {
    await db
      .delete(votes)
      .where(and(eq(votes.tripId, tripId), eq(votes.userId, user.id), eq(votes.placeId, placeId)));
  } else {
    // La FK compuesta (trip_id, place_id) garantiza que el pin sea de este viaje.
    await db
      .insert(votes)
      .values({ tripId, userId: user.id, placeId, value })
      .onConflictDoUpdate({ target: [votes.userId, votes.placeId], set: { value, updatedAt: new Date() } });
  }
  return json({ ok: true });
});
