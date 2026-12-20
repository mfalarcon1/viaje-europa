import 'server-only';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { tripMembers, trips, users } from '@/db/schema';
import { normalizeInviteCode } from '@/lib/invite';
import type { Role, TripSummary } from '@/lib/types';

export async function listMyTrips(userId: string): Promise<TripSummary[]> {
  const rows = await db
    .select({
      id: trips.id,
      name: trips.name,
      description: trips.description,
      role: tripMembers.role,
      color: tripMembers.color,
      memberCount: sql<number>`(select count(*)::int from trip_members m where m.trip_id = ${trips.id})`,
    })
    .from(tripMembers)
    .innerJoin(trips, eq(trips.id, tripMembers.tripId))
    .where(eq(tripMembers.userId, userId))
    .orderBy(desc(trips.updatedAt));
  return rows.map((r) => ({ ...r, role: r.role as Role, memberCount: Number(r.memberCount) }));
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
