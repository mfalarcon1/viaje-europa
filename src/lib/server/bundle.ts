import 'server-only';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  activityLog,
  availability,
  comments,
  places,
  tripMembers,
  trips,
  users,
  votes,
  wishlistItems,
  wishlistPlusOnes,
} from '@/db/schema';
import type { Role, TripBundle } from '@/lib/types';
import { notFound } from './http';

const iso = (d: Date | string | null) => (d == null ? null : d instanceof Date ? d.toISOString() : String(d));

/** Todo lo que la UI del viaje necesita, en un solo viaje HTTP a Neon (db.batch). */
export async function getTripBundle(tripId: string, userId: string): Promise<TripBundle> {
  const [tripRows, memberRows, peopleRows, ranges, placeRows, voteRows, commentRows, wishRows, plusOneRows, activityRows] =
    await db.batch([
      db.select().from(trips).where(eq(trips.id, tripId)).limit(1),
      db
        .select({
          userId: tripMembers.userId,
          name: users.name,
          imageUrl: users.imageUrl,
          role: tripMembers.role,
          color: tripMembers.color,
          avatarEmoji: tripMembers.avatarEmoji,
          arriveFromLabel: tripMembers.arriveFromLabel,
          arriveFromPlaceId: tripMembers.arriveFromPlaceId,
          returnToLabel: tripMembers.returnToLabel,
          returnToPlaceId: tripMembers.returnToPlaceId,
          availabilityDoneAt: tripMembers.availabilityDoneAt,
          joinedAt: tripMembers.joinedAt,
        })
        .from(tripMembers)
        .innerJoin(users, eq(users.id, tripMembers.userId))
        .where(eq(tripMembers.tripId, tripId))
        .orderBy(asc(tripMembers.joinedAt)),
      db
        .select({ id: users.id, name: users.name, imageUrl: users.imageUrl })
        .from(users)
        .where(
          sql`${users.id} in (
            select user_id from trip_members where trip_id = ${tripId}
            union select created_by from places where trip_id = ${tripId}
            union select author_id from comments where trip_id = ${tripId}
            union select actor_id from activity_log where trip_id = ${tripId})`,
        ),
      db
        .select({
          id: availability.id,
          userId: availability.userId,
          startDate: availability.startDate,
          endDate: availability.endDate,
          status: availability.status,
          note: availability.note,
        })
        .from(availability)
        .where(eq(availability.tripId, tripId))
        .orderBy(asc(availability.startDate)),
      db.select().from(places).where(eq(places.tripId, tripId)).orderBy(asc(places.createdAt)),
      db
        .select({ id: votes.id, userId: votes.userId, value: votes.value, placeId: votes.placeId, wishId: votes.wishId })
        .from(votes)
        .where(eq(votes.tripId, tripId)),
      db
        .select({
          id: comments.id,
          authorId: comments.authorId,
          body: comments.body,
          placeId: comments.placeId,
          wishId: comments.wishId,
          createdAt: comments.createdAt,
        })
        .from(comments)
        .where(eq(comments.tripId, tripId))
        .orderBy(asc(comments.createdAt)),
      db.select().from(wishlistItems).where(eq(wishlistItems.tripId, tripId)).orderBy(asc(wishlistItems.createdAt)),
      db
        .select({ wishId: wishlistPlusOnes.wishId, userId: wishlistPlusOnes.userId })
        .from(wishlistPlusOnes)
        .where(eq(wishlistPlusOnes.tripId, tripId)),
      db
        .select()
        .from(activityLog)
        .where(eq(activityLog.tripId, tripId))
        .orderBy(desc(activityLog.createdAt))
        .limit(40),
    ]);

  const trip = tripRows[0];
  if (!trip) throw notFound('Viaje no encontrado.');
  const me = memberRows.find((m) => m.userId === userId);
  if (!me) throw notFound('Viaje no encontrado.');

  return {
    trip: {
      id: trip.id,
      name: trip.name,
      description: trip.description,
      year: trip.year,
      baseCurrency: trip.baseCurrency,
      inviteCode: trip.inviteCode,
      inviteEnabled: trip.inviteEnabled,
      version: Number(trip.version),
      createdBy: trip.createdBy,
    },
    me: { userId, role: me.role as Role },
    members: memberRows.map((m) => ({
      ...m,
      role: m.role as Role,
      availabilityDoneAt: iso(m.availabilityDoneAt),
      joinedAt: iso(m.joinedAt)!,
    })),
    people: Object.fromEntries(peopleRows.map((p) => [p.id, { name: p.name, imageUrl: p.imageUrl }])),
    availability: ranges,
    places: placeRows.map((p) => ({
      id: p.id,
      kind: p.kind,
      category: p.category,
      title: p.title,
      note: p.note,
      url: p.url,
      photoUrl: p.photoUrl,
      googlePlaceId: p.googlePlaceId,
      lat: p.lat,
      lng: p.lng,
      cityId: p.cityId,
      countryCode: p.countryCode,
      eventStart: p.eventStart,
      eventEnd: p.eventEnd,
      createdBy: p.createdBy,
      createdAt: iso(p.createdAt)!,
    })),
    votes: voteRows,
    comments: commentRows.map((c) => ({ ...c, createdAt: iso(c.createdAt)! })),
    wishes: wishRows.map((w) => ({
      id: w.id,
      userId: w.userId,
      title: w.title,
      kind: w.kind,
      priority: w.priority,
      note: w.note,
      placeId: w.placeId,
      createdAt: iso(w.createdAt)!,
    })),
    plusOnes: plusOneRows,
    activity: activityRows.map((a) => ({
      id: a.id,
      actorId: a.actorId,
      verb: a.verb,
      entityType: a.entityType,
      entityId: a.entityId,
      meta: (a.meta ?? {}) as Record<string, unknown>,
      createdAt: iso(a.createdAt)!,
    })),
    features: { photos: Boolean(process.env.BLOB_READ_WRITE_TOKEN) },
  };
}
