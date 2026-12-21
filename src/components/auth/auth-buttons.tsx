'use client';

import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmailCodeSignIn } from '@/components/auth/email-code-sign-in';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth/client';

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-5">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Login con Google (Better Auth en la propia app). `next` es la ruta a la que volver después. */
export function GoogleSignInButton({ next = '/', label = 'Continuar con Google' }: { next?: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="lg"
      variant="outline"
      className="w-full gap-3 border-slate-300 bg-white text-[15px] shadow-sm"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          // Si Google falla o la persona cancela, Better Auth vuelve a la página de entrar con ?error=...
          const { error } = await authClient.signIn.social({
            provider: 'google',
            callbackURL: next,
            errorCallbackURL: `/auth/sign-in?next=${encodeURIComponent(next)}`,
          });
          if (error) throw error;
        } catch {
          toast.error('No se pudo iniciar sesión con Google. Intenta de nuevo.');
          setBusy(false);
        }
      }}
    >
      {!busy ? <GoogleLogo /> : null}
      {label}
    </Button>
  );
}

/** Qué formas de entrar están configuradas en el servidor (ver `signInMethods` en lib/auth/server.ts). */
export interface SignInMethods {
  google: boolean;
  emailCode: boolean;
}

/** Las formas de entrar: Google y, si hay cómo mandar correos, un código al correo. */
export function SignInOptions({
  methods,
  next = '/',
  googleLabel,
  askName = false,
}: {
  methods: SignInMethods;
  next?: string;
  googleLabel?: string;
  askName?: boolean;
}) {
  if (!methods.google && !methods.emailCode) {
    return <p className="text-sm text-muted-foreground">El inicio de sesión no está disponible en este momento.</p>;
  }
  return (
    <div className="space-y-3">
      {methods.google ? <GoogleSignInButton next={next} label={googleLabel} /> : null}
      {methods.google && methods.emailCode ? (
        <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
          <span className="h-px flex-1 bg-border" />o<span className="h-px flex-1 bg-border" />
        </div>
      ) : null}
      {methods.emailCode ? <EmailCodeSignIn next={next} askName={askName} /> : null}
    </div>
  );
}

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      className="w-full"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await authClient.signOut();
        } finally {
          window.location.href = '/';
        }
      }}
    >
      <LogOut /> Cerrar sesión
    </Button>
  );
}
