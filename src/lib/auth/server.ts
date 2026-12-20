import 'server-only';
import { createNeonAuth } from '@neon/auth/next/server';

const isBuild = process.env.NEXT_PHASE === 'phase-production-build';
if (process.env.NODE_ENV === 'production' && !isBuild && !process.env.NEON_AUTH_COOKIE_SECRET) {
  throw new Error('Falta NEON_AUTH_COOKIE_SECRET (mínimo 32 caracteres).');
}

/**
 * Neon Auth (Better Auth gestionado por Neon). Los usuarios viven en el schema neon_auth;
 * la app guarda una copia mínima en la tabla `users` (ver lib/server/session.ts).
 * Los valores de respaldo solo existen para que `next build` funcione sin variables.
 */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL ?? 'https://neon-auth-sin-configurar.invalid',
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET ?? 'solo-para-compilar-no-usar-en-produccion-0000',
  },
  logLevel: 'warn',
});
