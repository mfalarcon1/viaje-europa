'use client';

import { createAuthClient } from '@neon/auth/next';

/** Cliente de auth para el navegador. Habla con /api/auth/* (proxy hacia Neon Auth). */
export const authClient = createAuthClient();
