import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { comments } from '@/db/schema';
import { canModify, tripRoute } from '@/lib/server/authz';
import { forbidden, noContent, notFound } from '@/lib/server/http';
import { isUuid } from '@/lib/utils';

/** Borrar un comentario (su autor o un organizador). */
export const DELETE = tripRoute(async (_req, ctx) => {
  const commentId = ctx.params.commentId;
  if (!isUuid(commentId)) throw notFound('Comentario no encontrado.');
  const [c] = await db
    .select({ authorId: comments.authorId })
    .from(comments)
    .where(and(eq(comments.id, commentId), eq(comments.tripId, ctx.tripId)))
    .limit(1);
  if (!c) throw notFound('Comentario no encontrado.');
  if (!canModify(ctx, c.authorId)) throw forbidden('Solo quien lo escribió o un organizador puede borrarlo.');
  await db.delete(comments).where(and(eq(comments.id, commentId), eq(comments.tripId, ctx.tripId)));
  return noContent();
});
