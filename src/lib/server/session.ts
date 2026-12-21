import 'server-only';
import { sql } from 'drizzle-orm';
import { headers } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import { db } from '@/db';
import { users } from '@/db/schema';
import { auth } from '@/lib/auth/server';
import { unauthorized } from './http';

export interface SessionUser {
  id: string;
  name: string;
  email: string | null;
  image: string | null;
}

/** Usuario de la sesión actual (o null). Se memoiza por request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  try {
    const data = await auth.api.getSession({ headers: await headers() });
    const u = data?.user;
    if (!u?.id) return null;
    const name = (u.name ?? '').trim() || (u.email ?? '').split('@')[0] || 'Viajero';
    return { id: String(u.id), name, email: u.email ?? null, image: u.image ?? null };
  } catch (e) {
    // Errores internos de Next (render dinámico, redirect) deben seguir su curso.
    unstable_rethrow(e);
    console.error('[auth] no se pudo leer la sesión', e);
    return null;
  }
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw unauthorized();
  return user;
}

/** Copia nombre, email y foto del login (auth_user) a la tabla `users` (solo escribe si algo cambió). */
export const syncUser = cache(async (u: SessionUser): Promise<void> => {
  await db
    .insert(users)
    .values({ id: u.id, name: u.name, email: u.email, imageUrl: u.image })
    .onConflictDoUpdate({
      target: users.id,
      set: { name: sql`excluded.name`, email: sql`excluded.email`, imageUrl: sql`excluded.image_url`, updatedAt: sql`now()` },
      setWhere: sql`(${users.name}, ${users.email}, ${users.imageUrl}) is distinct from (excluded.name, excluded.email, excluded.image_url)`,
    });
});
