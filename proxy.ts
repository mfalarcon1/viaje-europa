import { auth } from '@/lib/auth/server';

/**
 * El proxy completa el login con Google (canjea el "session verifier" que devuelve Neon Auth por las
 * cookies de sesión) y refresca la sesión. No redirige: cada página decide si exige sesión, así puede
 * recordar a dónde ibas (?next=...). Las rutas /api se protegen en cada handler.
 */
export default auth.middleware({
  loginUrl: '/auth/sign-in',
  publicRoutes: ['/', '/viajes', '/v', '/perfil', '/unirse', '/terminos', '/privacidad'],
});

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|sw.js|icons/).*)',
  ],
};
