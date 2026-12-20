'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-6 text-center">
      <p className="text-5xl" aria-hidden>
        🌧️
      </p>
      <h1 className="mt-4 text-xl font-semibold">Algo salió mal</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Revisa tu conexión e intenta de nuevo. Si sigue pasando, avísale a quien administra la app.
      </p>
      <div className="mt-6 flex gap-2">
        <Button onClick={reset}>Reintentar</Button>
        <Button variant="outline" onClick={() => (window.location.href = '/viajes')}>
          Mis viajes
        </Button>
      </div>
    </main>
  );
}
