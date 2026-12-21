import 'server-only';
import { db } from '@/db';
import { activityLog } from '@/db/schema';

export type ActivityVerb =
  | 'trip.created'
  | 'member.joined'
  | 'member.left'
  | 'availability.updated'
  | 'availability.done'
  | 'place.added'
  | 'comment.added'
  | 'wish.added'
  | 'plan.added';

/** Query de inserción al feed (para usar dentro de db.batch o sola). */
export function activityInsert(
  tripId: string,
  actorId: string,
  verb: ActivityVerb,
  opts: { entityType?: string; entityId?: string | null; meta?: Record<string, unknown> } = {},
) {
  return db.insert(activityLog).values({
    tripId,
    actorId,
    verb,
    entityType: opts.entityType ?? null,
    entityId: opts.entityId ?? null,
    meta: opts.meta ?? {},
  });
}
