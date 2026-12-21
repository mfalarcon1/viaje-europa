'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { api, errorMessage } from '@/lib/client/api';

/**
 * Une al viaje apenas se abre el link (ya con sesión): sin escribir códigos ni apretar "Unirme".
 * Si falla (sin conexión, viaje lleno), muestra el motivo y deja reintentar.
 */
export function AutoJoin({ code }: { code: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const join = useCallback(async () => {
    setError(null);
    try {
      const { tripId } = await api<{ tripId: string }>('/api/join', { body: { code } });
      router.replace(`/v/${tripId}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [code, router]);

  useEffect(() => {
    // En desarrollo React monta dos veces: que la unión salga una sola vez.
    if (started.current) return;
    started.current = true;
    void join();
  }, [join]);

  if (error) {
    return (
      <div role="alert">
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
        <Button className="mt-4 w-full" onClick={() => void join()}>
          Reintentar
        </Button>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground" aria-live="polite">
      <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
      Entrando al viaje…
    </div>
  );
}
