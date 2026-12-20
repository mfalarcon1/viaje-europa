import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { tripMembers, trips } from '@/db/schema';
import { handleError, json, notFound } from '@/lib/server/http';
import { requireUser } from '@/lib/server/session';
import { isUuid } from '@/lib/utils';

/**
 * Sync liviano: el cliente pregunta cada ~15 s (solo con la app visible) y recarga los datos
 * únicamente si la versión cambió. Una sola lectura por PK que además valida la membresía.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ tripId: string }> }) {
  try {
    const { tripId } = await ctx.params;
    if (!isUuid(tripId)) throw notFound();
    const user = await requireUser();
    const rows = await db
      .select({ version: trips.version })
      .from(trips)
      .innerJoin(tripMembers, and(eq(tripMembers.tripId, trips.id), eq(tripMembers.userId, user.id)))
      .where(eq(trips.id, tripId))
      .limit(1);
    if (!rows[0]) throw notFound();
    return json({ version: Number(rows[0].version) });
  } catch (e) {
    return handleError(e);
  }
}
