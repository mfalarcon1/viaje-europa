import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { trips } from '@/db/schema';
import { generateInviteCode } from '@/lib/invite';
import { tripRoute } from '@/lib/server/authz';
import { HttpError, json, pgCode } from '@/lib/server/http';

/** Genera un código de invitación nuevo (el anterior deja de funcionar). Solo organizadores. */
export const POST = tripRoute(
  async (_req, { tripId }) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateInviteCode();
      try {
        await db.update(trips).set({ inviteCode: code, inviteEnabled: true }).where(eq(trips.id, tripId));
        return json({ inviteCode: code });
      } catch (e) {
        if (pgCode(e) === '23505') continue;
        throw e;
      }
    }
    throw new HttpError(500, 'No se pudo generar un código nuevo.');
  },
  { role: 'organizer' },
);
