import 'server-only';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { tripMembers } from '@/db/schema';
import { isUuid } from '@/lib/utils';
import { assertSameOrigin, forbidden, handleError, notFound } from './http';
import { requireUser, type SessionUser } from './session';

export type Role = 'organizer' | 'member';

export interface Membership {
  role: Role;
  color: string;
}

export async function getMembership(tripId: string, userId: string): Promise<Membership | null> {
  if (!isUuid(tripId)) return null;
  const rows = await db
    .select({ role: tripMembers.role, color: tripMembers.color })
    .from(tripMembers)
    .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export interface TripContext {
  user: SessionUser;
  tripId: string;
  member: Membership;
  params: Record<string, string>;
}

type RouteCtx = { params: Promise<any> };

/**
 * Punto único de autorización para todo lo que cuelga de /api/trips/[tripId]/…:
 * sesión → membresía → rol. Si no eres miembro responde 404 (no revela que el viaje existe).
 * Además: chequeo de origen en mutaciones y manejo uniforme de errores.
 */
export function tripRoute(
  handler: (req: Request, ctx: TripContext) => Promise<Response>,
  opts: { role?: Role } = {},
) {
  return async (req: Request, routeCtx: RouteCtx): Promise<Response> => {
    try {
      assertSameOrigin(req);
      const params: Record<string, string> = (await routeCtx.params) ?? {};
      const tripId = params.tripId;
      if (!isUuid(tripId)) throw notFound('Viaje no encontrado.');
      const user = await requireUser();
      const member = await getMembership(tripId, user.id);
      if (!member) throw notFound('Viaje no encontrado.');
      if (opts.role === 'organizer' && member.role !== 'organizer') {
        throw forbidden('Solo los organizadores pueden hacer esto.');
      }
      return await handler(req, { user, tripId, member, params });
    } catch (e) {
      return handleError(e);
    }
  };
}

/** ¿Puede editar/borrar algo creado por `ownerId`? (su autor o un organizador) */
export function canModify(ctx: TripContext, ownerId: string): boolean {
  return ctx.user.id === ownerId || ctx.member.role === 'organizer';
}
