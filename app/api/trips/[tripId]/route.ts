import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { trips } from '@/db/schema';
import { tripRoute } from '@/lib/server/authz';
import { getTripBundle } from '@/lib/server/bundle';
import { json, noContent, parseJson } from '@/lib/server/http';
import { updateTripSchema } from '@/lib/server/validators';

/** Todo el viaje en una respuesta (la UI lo cachea y lo recarga cuando cambia la versión). */
export const GET = tripRoute(async (_req, { tripId, user }) => json(await getTripBundle(tripId, user.id)));

/** Ajustes del viaje (solo organizadores). */
export const PATCH = tripRoute(
  async (req, { tripId }) => {
    const input = await parseJson(req, updateTripSchema);
    await db.update(trips).set(input).where(eq(trips.id, tripId));
    return json({ ok: true });
  },
  { role: 'organizer' },
);

/** Eliminar el viaje completo (solo organizadores). Borra en cascada todo su contenido. */
export const DELETE = tripRoute(
  async (_req, { tripId }) => {
    await db.delete(trips).where(eq(trips.id, tripId));
    return noContent();
  },
  { role: 'organizer' },
);
