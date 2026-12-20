import { and, eq, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { places } from '@/db/schema';
import { tripRoute } from '@/lib/server/authz';
import { json, parseJson } from '@/lib/server/http';
import { refreshCoordsSchema } from '@/lib/server/validators';

/**
 * El mapa (en el navegador) re-obtiene con Places la ubicación de los lugares de Google cuyas coordenadas
 * se borraron por los términos de Google (máx. 30 días guardadas) y las manda aquí. Solo se aceptan para
 * lugares con place_id y sin coordenadas o con coordenadas de más de 20 días.
 */
export const POST = tripRoute(async (req, { tripId }) => {
  const { items } = await parseJson(req, refreshCoordsSchema);
  const now = new Date();
  const updates = items.map((it) =>
    db
      .update(places)
      .set({ lat: it.lat, lng: it.lng, coordsCachedAt: now })
      .where(
        and(
          eq(places.tripId, tripId),
          eq(places.id, it.id),
          isNotNull(places.googlePlaceId),
          or(isNull(places.lat), isNull(places.coordsCachedAt), lt(places.coordsCachedAt, sql`now() - interval '20 days'`)),
        ),
      )
      .returning({ id: places.id }),
  );
  const results = await db.batch(updates as [(typeof updates)[number], ...typeof updates]);
  return json({ updated: results.reduce((n, r) => n + r.length, 0) });
});
