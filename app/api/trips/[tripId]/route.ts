import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { trips } from '@/db/schema';
import { yearBounds } from '@/lib/dates';
import { tripRoute } from '@/lib/server/authz';
import { getTripBundle } from '@/lib/server/bundle';
import { badRequest, json, notFound, parseJson } from '@/lib/server/http';
import { updateTripSchema } from '@/lib/server/validators';

/** Todo el viaje en una respuesta (la UI lo cachea y lo recarga cuando cambia la versión). */
export const GET = tripRoute(async (_req, { tripId, user }) => json(await getTripBundle(tripId, user.id)));

/** Ajustes del viaje (solo quien organiza): nombre, descripción, invitación y período. */
export const PATCH = tripRoute(
  async (req, { tripId }) => {
    const input = await parseJson(req, updateTripSchema);
    if (input.startDate && input.endDate) {
      const [trip] = await db.select({ year: trips.year }).from(trips).where(eq(trips.id, tripId)).limit(1);
      if (!trip) throw notFound();
      const { start, end } = yearBounds(trip.year);
      if (input.startDate < start || input.endDate > end) throw badRequest(`El período debe estar dentro de ${trip.year}.`);
    }
    await db.update(trips).set(input).where(eq(trips.id, tripId));
    return json({ ok: true });
  },
  { role: 'organizer' },
);
