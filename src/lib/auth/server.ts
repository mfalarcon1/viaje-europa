import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP } from 'better-auth/plugins';
import { db } from '@/db';
import { authAccounts, authSessions, authUsers, authVerifications } from '@/db/schema';
import { CODE_LENGTH } from './code-errors';
import { emailCodeEnabled, sendSignInCode } from './mailer';

const isBuild = process.env.NEXT_PHASE === 'phase-production-build';
const isProd = process.env.NODE_ENV === 'production';

/** Variable de entorno sin espacios; vacía cuenta como no definida. */
const env = (name: string) => process.env[name]?.trim() || undefined;

/** Dominio de producción: es el que quedó registrado en Google como redirect (…/api/auth/callback/google). */
const PROD_URL = 'https://viaje-europa-2027-one.vercel.app';
const APP_URL = (
  env('BETTER_AUTH_URL') ??
  (process.env.VERCEL_ENV === 'production' ? PROD_URL : env('NEXT_PUBLIC_APP_URL')) ??
  (isProd ? PROD_URL : 'http://localhost:3000')
).replace(/\/+$/, '');

// Firma las cookies de sesión. Si no hay uno propio, reutiliza NEON_AUTH_COOKIE_SECRET (ya está en Vercel).
const secret = env('BETTER_AUTH_SECRET') ?? env('NEON_AUTH_COOKIE_SECRET');
if (isProd && !isBuild && (!secret || secret.length < 32)) {
  throw new Error('Falta BETTER_AUTH_SECRET (o NEON_AUTH_COOKIE_SECRET), mínimo 32 caracteres.');
}

const GOOGLE_CLIENT_ID = env('GOOGLE_CLIENT_ID');
const GOOGLE_CLIENT_SECRET = env('GOOGLE_CLIENT_SECRET');

/** Formas de entrar que están configuradas (las páginas solo muestran esas). */
export const signInMethods = {
  google: Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET),
  emailCode: emailCodeEnabled,
};

/**
 * Login propio con Better Auth, dentro de la app: todo pasa por /api/auth en nuestro dominio, así Safari
 * en iPhone no pierde nada en los saltos hacia Google (con Neon Auth terminaba en "State integrity check
 * failed"). Usuarios y sesiones viven en las tablas auth_* de la misma base de Neon; la app guarda además
 * una copia mínima en `users` (ver lib/server/session.ts).
 */
export const auth = betterAuth({
  appName: 'Europa 27',
  baseURL: APP_URL,
  basePath: '/api/auth',
  secret: secret ?? 'solo-para-compilar-no-usar-en-produccion-0000',
  trustedOrigins: isProd ? [APP_URL] : [APP_URL, 'http://localhost:3000'],
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user: authUsers, session: authSessions, account: authAccounts, verification: authVerifications },
  }),
  socialProviders:
    GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
      ? { google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET, prompt: 'select_account' } }
      : {},
  account: {
    // El estado del inicio con Google va cifrado en una cookie propia (10 minutos para completar Google).
    storeStateStrategy: 'cookie',
    // Si alguien entró con código y después usa Google con el mismo correo, es la misma persona.
    accountLinking: { enabled: true, trustedProviders: ['google'] },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 60, // 60 días
    updateAge: 60 * 60 * 24, // se renueva una vez al día si la persona usa la app
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  plugins: [
    emailOTP({
      otpLength: CODE_LENGTH,
      expiresIn: 10 * 60,
      allowedAttempts: 5,
      storeOTP: 'hashed',
      // Por IP: 5 pedidos de código y 5 intentos por minuto (amigos en el mismo Wi-Fi comparten IP).
      rateLimit: { window: 60, max: 5 },
      async sendVerificationOTP({ email, otp, type }) {
        if (type === 'sign-in') await sendSignInCode(email, otp);
      },
    }),
    nextCookies(), // debe ir al final
  ],
  // Empezar con Google solo arma el link a Google: se permite más seguido que el límite general (3 cada 10 s
  // por IP), para que varios amigos en el mismo Wi-Fi puedan entrar a la vez.
  rateLimit: { customRules: { '/sign-in/social': { window: 60, max: 20 } } },
  // Si algo falla con Google (cancelar, link vencido), la persona vuelve a nuestra página de entrar con un aviso.
  onAPIError: { errorURL: '/auth/sign-in' },
  advanced: { database: { generateId: () => crypto.randomUUID() } },
  telemetry: { enabled: false },
});
