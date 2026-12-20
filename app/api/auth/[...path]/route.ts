import { auth } from '@/lib/auth/server';

// Proxy hacia Neon Auth: el navegador nunca habla directo con el servicio de auth (cookies propias).
export const { GET, POST, PUT, PATCH, DELETE } = auth.handler();
