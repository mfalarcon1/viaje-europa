'use client';

import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

/** Cliente de auth para el navegador. Habla con /api/auth/* (Better Auth corre dentro de la app). */
export const authClient = createAuthClient({ plugins: [emailOTPClient()] });
