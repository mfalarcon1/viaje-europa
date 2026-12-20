import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { wishlistItems, wishlistPlusOnes } from '@/db/schema';
import { tripRoute } from '@/lib/server/authz';
import { badRequest, json, notFound, parseJson } from '@/lib/server/http';
import { plusOneSchema } from '@/lib/server/validators';
import { isUuid } from '@/lib/utils';

/** "Yo también" en el deseo de otra persona (on: true/false). */
export const POST = tripRoute(async (req, { tripId, user, params }) => {
  const { on } = await parseJson(req, plusOneSchema);
  const wishId = params.wishId;
  if (!isUuid(wishId)) throw notFound('Deseo no encontrado.');
  const [wish] = await db
    .select({ userId: wishlistItems.userId })
    .from(wishlistItems)
    .where(and(eq(wishlistItems.id, wishId), eq(wishlistItems.tripId, tripId)))
    .limit(1);
  if (!wish) throw notFound('Deseo no encontrado.');
  if (wish.userId === user.id) throw badRequest('Es tu propio deseo 🙂');

  if (on) {
    await db.insert(wishlistPlusOnes).values({ wishId, userId: user.id, tripId }).onConflictDoNothing();
  } else {
    await db
      .delete(wishlistPlusOnes)
      .where(and(eq(wishlistPlusOnes.wishId, wishId), eq(wishlistPlusOnes.userId, user.id), eq(wishlistPlusOnes.tripId, tripId)));
  }
  return json({ ok: true });
});
