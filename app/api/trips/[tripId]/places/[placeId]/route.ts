import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { places } from '@/db/schema';
import { canModify, tripRoute } from '@/lib/server/authz';
import { badRequest, forbidden, json, noContent, notFound, parseJson } from '@/lib/server/http';
import { updatePlaceSchema } from '@/lib/server/validators';
import { isUuid } from '@/lib/utils';

async function loadPlace(tripId: string, placeId: string) {
  if (!isUuid(placeId)) throw notFound('Pin no encontrado.');
  const [p] = await db
    .select({ id: places.id, kind: places.kind, category: places.category, createdBy: places.createdBy, eventStart: places.eventStart })
    .from(places)
    .where(and(eq(places.id, placeId), eq(places.tripId, tripId)))
    .limit(1);
  if (!p) throw notFound('Pin no encontrado.');
  return p;
}

/** Editar un pin (su autor o un organizador). */
export const PATCH = tripRoute(async (req, ctx) => {
  const place = await loadPlace(ctx.tripId, ctx.params.placeId);
  if (!canModify(ctx, place.createdBy)) throw forbidden('Solo quien agregó el pin o un organizador puede editarlo.');
  const input = await parseJson(req, updatePlaceSchema);

  if (place.kind === 'city' && (input.category !== undefined || input.cityId)) {
    throw badRequest('Una ciudad no tiene categoría ni ciudad padre.');
  }
  if (input.cityId) {
    const [city] = await db
      .select({ kind: places.kind })
      .from(places)
      .where(and(eq(places.id, input.cityId), eq(places.tripId, ctx.tripId)))
      .limit(1);
    if (!city || city.kind !== 'city') throw badRequest('La ciudad elegida no es válida.');
  }

  const category = input.category ?? place.category;
  const patch: Record<string, unknown> = { ...input };
  if (category !== 'event') {
    patch.eventStart = null;
    patch.eventEnd = null;
  } else if (input.eventStart === null) {
    patch.eventEnd = null;
  }
  await db
    .update(places)
    .set(patch)
    .where(and(eq(places.id, place.id), eq(places.tripId, ctx.tripId)));
  return json({ ok: true });
});

/**
 * Borrar un pin (su autor o un organizador). Votos y comentarios se borran en cascada; si es una
 * ciudad, sus lugares quedan "sin ciudad"; los deseos vinculados se desvinculan (ON DELETE SET NULL).
 */
export const DELETE = tripRoute(async (_req, ctx) => {
  const place = await loadPlace(ctx.tripId, ctx.params.placeId);
  if (!canModify(ctx, place.createdBy)) throw forbidden('Solo quien agregó el pin o un organizador puede borrarlo.');
  await db.delete(places).where(and(eq(places.id, place.id), eq(places.tripId, ctx.tripId)));
  return noContent();
});
