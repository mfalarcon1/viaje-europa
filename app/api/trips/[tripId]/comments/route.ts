import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { comments, places, wishlistItems } from '@/db/schema';
import { activityInsert } from '@/lib/server/activity';
import { tripRoute } from '@/lib/server/authz';
import { json, notFound, parseJson } from '@/lib/server/http';
import { createCommentSchema } from '@/lib/server/validators';

/** Comentar en un pin o en un deseo. (Para conversar, el grupo usa WhatsApp: esto es contexto.) */
export const POST = tripRoute(async (req, { tripId, user }) => {
  const input = await parseJson(req, createCommentSchema);

  const [target] = input.placeId
    ? await db
        .select({ title: places.title })
        .from(places)
        .where(and(eq(places.id, input.placeId), eq(places.tripId, tripId)))
        .limit(1)
    : await db
        .select({ title: wishlistItems.title })
        .from(wishlistItems)
        .where(and(eq(wishlistItems.id, input.wishId!), eq(wishlistItems.tripId, tripId)))
        .limit(1);
  if (!target) throw notFound('No encontramos dónde comentar (¿lo borraron?).');

  const id = crypto.randomUUID();
  await db.batch([
    db.insert(comments).values({
      id,
      tripId,
      authorId: user.id,
      body: input.body,
      placeId: input.placeId ?? null,
      wishId: input.wishId ?? null,
    }),
    activityInsert(tripId, user.id, 'comment.added', {
      entityType: input.placeId ? 'place' : 'wish',
      entityId: input.placeId ?? input.wishId,
      meta: { title: target.title },
    }),
  ]);
  return json({ id }, { status: 201 });
});
