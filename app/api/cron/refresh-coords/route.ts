import { and, eq, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { places } from '@/db/schema';
import { json } from '@/lib/server/http';

export const maxDuration = 60;

/**
 * Términos de Google Maps Platform: las coordenadas obtenidas de Places se pueden guardar como máximo
 * 30 días seguidos; el place_id sí se puede guardar indefinidamente. Este cron (diario, ver vercel.json):
 * 1) refresca las coordenadas con más de 25 días usando Place Details (solo el campo `location`,
 *    SKU Essentials) y actualiza el place_id si Google lo cambió;
 * 2) borra las que igual superen 29 días (p. ej. si no hay key de servidor) para cumplir los términos.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return json({ error: 'No autorizado' }, { status: 401 });
  }
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;

  const stale = await db
    .select({ id: places.id, tripId: places.tripId, googlePlaceId: places.googlePlaceId })
    .from(places)
    .where(
      and(
        isNotNull(places.googlePlaceId),
        or(isNull(places.coordsCachedAt), lt(places.coordsCachedAt, sql`now() - interval '25 days'`)),
      ),
    )
    .limit(300);

  let refreshed = 0;
  let failed = 0;
  if (key) {
    for (let i = 0; i < stale.length; i += 10) {
      const chunk = stale.slice(i, i + 10);
      await Promise.all(
        chunk.map(async (p) => {
          try {
            const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(p.googlePlaceId!)}`, {
              headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'id,location' },
              cache: 'no-store',
            });
            if (!res.ok) {
              failed++;
              return;
            }
            const data = (await res.json()) as { id?: string; location?: { latitude: number; longitude: number } };
            if (!data.location) {
              failed++;
              return;
            }
            const patch: Partial<typeof places.$inferInsert> = {
              lat: data.location.latitude,
              lng: data.location.longitude,
              coordsCachedAt: new Date(),
            };
            if (data.id && data.id !== p.googlePlaceId) patch.googlePlaceId = data.id;
            try {
              await db.update(places).set(patch).where(eq(places.id, p.id));
            } catch {
              // el place_id nuevo ya existe en el viaje: actualizar solo coordenadas
              delete patch.googlePlaceId;
              await db.update(places).set(patch).where(eq(places.id, p.id));
            }
            refreshed++;
          } catch {
            failed++;
          }
        }),
      );
    }
  }

  const cleared = await db
    .update(places)
    .set({ lat: null, lng: null, coordsCachedAt: null })
    .where(and(isNotNull(places.googlePlaceId), lt(places.coordsCachedAt, sql`now() - interval '29 days'`)))
    .returning({ id: places.id });

  return json({ checked: stale.length, refreshed, failed, cleared: cleared.length, serverKey: Boolean(key) });
}
