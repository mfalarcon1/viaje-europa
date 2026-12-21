import 'server-only';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { tripMembers, trips, users } from '@/db/schema';
import { normalizeInviteCode } from '@/lib/invite';

/**
 * La app es de un solo viaje: el de esta persona. Si por algún motivo estuviera en más de uno, se usa
 * el último al que se unió.
 */
export async function getMyTripId(userId: string): Promise<string | null> {
  const rows = await db
    .select({ tripId: tripMembers.tripId })
    .from(tripMembers)
    .where(eq(tripMembers.userId, userId))
    .orderBy(desc(tripMembers.joinedAt))
    .limit(1);
  return rows[0]?.tripId ?? null;
}

/** Nombre de quien organiza, solo si hay un único viaje (para decir "pídele el link a Mathias"). */
export async function getSoleOrganizerName(): Promise<string | null> {
  const rows = await db
    .select({ name: users.name, total: sql<number>`(select count(*)::int from trips)` })
    .from(trips)
    .innerJoin(users, eq(users.id, trips.createdBy))
    .orderBy(asc(trips.createdAt))
    .limit(1);
  const r = rows[0];
  return r && Number(r.total) === 1 ? r.name : null;
}

export interface InvitePreview {
  id: string;
  name: string;
  description: string | null;
  organizerName: string | null;
  memberCount: number;
  inviteEnabled: boolean;
}

export async function findTripByInviteCode(code: string): Promise<InvitePreview | null> {
  const normalized = normalizeInviteCode(code);
  if (normalized.length < 4) return null;
  const rows = await db
    .select({
      id: trips.id,
      name: trips.name,
      description: trips.description,
      inviteEnabled: trips.inviteEnabled,
      organizerName: users.name,
      memberCount: sql<number>`(select count(*)::int from trip_members m where m.trip_id = ${trips.id})`,
    })
    .from(trips)
    .leftJoin(users, eq(users.id, trips.createdBy))
    .where(eq(trips.inviteCode, normalized))
    .limit(1);
  const r = rows[0];
  return r ? { ...r, memberCount: Number(r.memberCount) } : null;
}
