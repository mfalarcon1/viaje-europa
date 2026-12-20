import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { wishlistItems } from '@/db/schema';
import { canModify, tripRoute } from '@/lib/server/authz';
import { forbidden, json, noContent, notFound, parseJson } from '@/lib/server/http';
import { updateWishSchema } from '@/lib/server/validators';
import { isUuid } from '@/lib/utils';

async function loadWish(tripId: string, wishId: string) {
  if (!isUuid(wishId)) throw notFound('Deseo no encontrado.');
  const [w] = await db
    .select({ id: wishlistItems.id, userId: wishlistItems.userId })
    .from(wishlistItems)
    .where(and(eq(wishlistItems.id, wishId), eq(wishlistItems.tripId, tripId)))
    .limit(1);
  if (!w) throw notFound('Deseo no encontrado.');
  return w;
}

/** Editar un deseo (solo su dueño: es su lista personal). */
export const PATCH = tripRoute(async (req, ctx) => {
  const wish = await loadWish(ctx.tripId, ctx.params.wishId);
  if (wish.userId !== ctx.user.id) throw forbidden('Solo puedes editar tus propios deseos.');
  const input = await parseJson(req, updateWishSchema);
  await db
    .update(wishlistItems)
    .set(input)
    .where(and(eq(wishlistItems.id, wish.id), eq(wishlistItems.tripId, ctx.tripId)));
  return json({ ok: true });
});

/** Borrar un deseo (su dueño o un organizador). */
export const DELETE = tripRoute(async (_req, ctx) => {
  const wish = await loadWish(ctx.tripId, ctx.params.wishId);
  if (!canModify(ctx, wish.userId)) throw forbidden('Solo su dueño o un organizador puede borrarlo.');
  await db.delete(wishlistItems).where(and(eq(wishlistItems.id, wish.id), eq(wishlistItems.tripId, ctx.tripId)));
  return noContent();
});
