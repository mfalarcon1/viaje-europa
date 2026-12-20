import { db } from '@/db';
import { wishlistItems } from '@/db/schema';
import { activityInsert } from '@/lib/server/activity';
import { tripRoute } from '@/lib/server/authz';
import { json, parseJson } from '@/lib/server/http';
import { createWishSchema } from '@/lib/server/validators';

/** Agregar un deseo a mi wishlist (visible para todo el grupo). */
export const POST = tripRoute(async (req, { tripId, user }) => {
  const input = await parseJson(req, createWishSchema);
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(wishlistItems).values({
      id,
      tripId,
      userId: user.id,
      title: input.title,
      kind: input.kind,
      priority: input.priority,
      note: input.note,
      placeId: input.placeId ?? null,
    }),
    activityInsert(tripId, user.id, 'wish.added', { entityType: 'wish', entityId: id, meta: { title: input.title } }),
  ]);
  return json({ id }, { status: 201 });
});
