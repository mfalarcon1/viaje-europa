import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth/server';

// Better Auth en la propia app: el inicio con Google vuelve a /api/auth/callback/google en nuestro dominio.
export const { GET, POST } = toNextJsHandler(auth);
