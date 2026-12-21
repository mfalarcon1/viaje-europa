'use client';

import { Mail } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { authClient } from '@/lib/auth/client';
import { CODE_LENGTH, authErrorInfo, cleanCode, cleanEmail, codeErrorMessage } from '@/lib/auth/code-errors';

const RESEND_SECONDS = 30;

type Step = 'closed' | 'email' | 'code';

/**
 * Entrar con un código que llega al correo (Email OTP de Neon Auth). Todo pasa por /api/auth, sin
 * saltar a Google ni a neon.tech, así que no le afecta el error de Safari en iPhone que corta el
 * login con Google ("State integrity check failed").
 */
export function EmailCodeSignIn({ next, askName = false }: { next: string; askName?: boolean }) {
  const ids = useId();
  const [step, setStep] = useState<Step>('closed');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    const clean = cleanEmail(email);
    if (!clean) {
      setError('Escribe tu correo completo, por ejemplo nombre@gmail.com.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // El SDK lanza en las respuestas con error; por si alguna vez lo devuelve, también se revisa `error`.
      const { error: err } = await authClient.emailOtp.sendVerificationOtp({ email: clean, type: 'sign-in' });
      if (err) throw err;
    } catch (e) {
      setBusy(false);
      setError(codeErrorMessage(authErrorInfo(e)));
      return;
    }
    setBusy(false);
    setEmail(clean);
    setCode('');
    setStep('code');
    setWait(RESEND_SECONDS);
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    const otp = cleanCode(code);
    if (otp.length !== CODE_LENGTH) {
      setError(`El código tiene ${CODE_LENGTH} números.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await authClient.signIn.emailOtp({ email, otp, name: name.trim() || undefined });
      if (err) throw err;
    } catch (e) {
      setBusy(false);
      setError(codeErrorMessage(authErrorInfo(e)));
      return;
    }
    // Recarga completa: así el servidor ya ve la sesión nueva (y la invitación une al viaje sola).
    window.location.assign(next);
  }

  const errorBox = error ? (
    <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-left text-sm text-red-800">
      {error}
    </p>
  ) : null;

  if (step === 'closed') {
    return (
      <div>
        <Button variant="outline" size="lg" className="w-full gap-3 text-[15px]" onClick={() => setStep('email')}>
          <Mail className="text-slate-600" />
          Entrar con código por correo
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">Si Google te da error (pasa a veces en iPhone), usa esta opción.</p>
      </div>
    );
  }

  if (step === 'email') {
    return (
      <form onSubmit={sendCode} className="space-y-3 text-left" noValidate>
        {askName ? (
          <Field label="Tu nombre" htmlFor={`${ids}-name`} hint="Así te verá el grupo.">
            <Input
              id={`${ids}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="given-name"
              maxLength={60}
              placeholder="Ej: Cata"
            />
          </Field>
        ) : null}
        <Field label="Tu correo" htmlFor={`${ids}-email`} hint="Te mandamos un código de 6 números para entrar.">
          <Input
            id={`${ids}-email`}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nombre@gmail.com"
            autoFocus
          />
        </Field>
        {errorBox}
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Enviarme el código
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={() => {
            setStep('closed');
            setError(null);
          }}
        >
          Volver
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={signIn} className="space-y-3 text-left" noValidate>
      <p className="text-sm leading-relaxed">
        Te mandamos un código a <strong className="[overflow-wrap:anywhere]">{email}</strong>. Si no aparece en un minuto, revisa spam. Llega
        desde “Neon Auth”.
      </p>
      <Field label="Código" htmlFor={`${ids}-code`}>
        <Input
          id={`${ids}-code`}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={CODE_LENGTH + 4}
          value={code}
          onChange={(e) => setCode(cleanCode(e.target.value))}
          placeholder="123456"
          className="text-center text-xl tracking-[0.4em]"
          autoFocus
        />
      </Field>
      {errorBox}
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        Entrar
      </Button>
      <div className="flex items-center justify-between gap-2 text-sm">
        <Button type="button" variant="link" disabled={wait > 0 || busy} onClick={() => void sendCode()}>
          {wait > 0 ? `Reenviar en ${wait} s` : 'Reenviar código'}
        </Button>
        <Button
          type="button"
          variant="link"
          disabled={busy}
          onClick={() => {
            setStep('email');
            setCode('');
            setError(null);
          }}
        >
          Usar otro correo
        </Button>
      </div>
    </form>
  );
}
