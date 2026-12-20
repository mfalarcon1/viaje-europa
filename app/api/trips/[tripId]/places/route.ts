import { and, eq } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { db } from '@/db';
import { places, wishlistItems } from '@/db/schema';
import { activityInsert } from '@/lib/server/activity';
import { tripRoute } from '@/lib/server/authz';
import { badRequest, conflict, json, parseJson } from '@/lib/server/http';
import { createPlaceSchema } from '@/lib/server/validators';
import { normalizeText } from '@/lib/utils';

/**
 * Agregar un pin (ciudad o lugar). Para lugares, la ciudad viene como `cityId` (ya está en el viaje)
 * o `newCity` (se crea en la misma transacción, salvo que ya exista con ese place_id o nombre).
 * Coordenadas de Google → coords_cached_at = ahora (el cron las refresca antes de 30 días).
 */
export const POST = tripRoute(async (req, { tripId, user }) => {
  const input = await parseJson(req, createPlaceSchema);

  if (input.googlePlaceId) {
    const [dup] = await db
      .select({ id: places.id })
      .from(places)
      .where(and(eq(places.tripId, tripId), eq(places.googlePlaceId, input.googlePlaceId)))
      .limit(1);
    if (dup) throw conflict('Ese lugar ya está en el mapa.', { placeId: dup.id });
  }

  const now = new Date();
  const batch: BatchItem<'pg'>[] = [];
  const id = crypto.randomUUID();
  let cityId: string | null = null;
  let cityTitle: string | null = null;

  if (input.kind === 'place') {
    if (input.cityId) {
      const [city] = await db
        .select({ id: places.id, title: places.title, kind: places.kind })
        .from(places)
        .where(and(eq(places.id, input.cityId), eq(places.tripId, tripId)))
        .limit(1);
      if (!city || city.kind !== 'city') throw badRequest('La ciudad elegida no es válida.');
      cityId = city.id;
      cityTitle = city.title;
    } else if (input.newCity) {
      const nc = input.newCity;
      const cities = await db
        .select({ id: places.id, title: places.title, countryCode: places.countryCode, googlePlaceId: places.googlePlaceId })
        .from(places)
        .where(and(eq(places.tripId, tripId), eq(places.kind, 'city')));
      const match = cities.find(
        (c) =>
          (nc.googlePlaceId && c.googlePlaceId === nc.googlePlaceId) ||
          (normalizeText(c.title) === normalizeText(nc.title) &&
            (!c.countryCode || !nc.countryCode || c.countryCode === nc.countryCode)),
      );
      if (match) {
        cityId = match.id;
        cityTitle = match.title;
      } else {
        cityId = crypto.randomUUID();
        cityTitle = nc.title;
        batch.push(
          db.insert(places).values({
            id: cityId,
            tripId,
            kind: 'city',
            title: nc.title,
            googlePlaceId: nc.googlePlaceId,
            lat: nc.lat,
            lng: nc.lng,
            coordsCachedAt: nc.googlePlaceId ? now : null,
            countryCode: nc.countryCode,
            createdBy: user.id,
          }),
          activityInsert(tripId, user.id, 'place.added', {
            entityType: 'place',
            entityId: cityId,
            meta: { kind: 'city', title: nc.title },
          }),
        );
      }
    }
  }

  const isEvent = input.kind === 'place' && input.category === 'event';
  batch.push(
    db.insert(places).values({
      id,
      tripId,
      kind: input.kind,
      category: input.kind === 'place' ? input.category! : null,
      title: input.title,
      note: input.note,
      url: input.url,
      photoUrl: input.photoUrl,
      googlePlaceId: input.googlePlaceId,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      coordsCachedAt: input.googlePlaceId ? now : null,
      cityId,
      countryCode: input.countryCode,
      eventStart: isEvent ? (input.eventStart ?? null) : null,
      eventEnd: isEvent && input.eventStart ? (input.eventEnd ?? null) : null,
      createdBy: user.id,
    }),
    activityInsert(tripId, user.id, 'place.added', {
      entityType: 'place',
      entityId: id,
      meta: { kind: input.kind, title: input.title, city: cityTitle, category: input.category ?? null },
    }),
  );
  if (input.wishId) {
    batch.push(
      db
        .update(wishlistItems)
        .set({ placeId: id })
        .where(and(eq(wishlistItems.id, input.wishId), eq(wishlistItems.tripId, tripId), eq(wishlistItems.userId, user.id))),
    );
  }

  await db.batch(batch as [BatchItem<'pg'>, ...BatchItem<'pg'>[]]);
  return json({ id, cityId }, { status: 201 });
});
