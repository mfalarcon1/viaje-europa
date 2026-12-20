'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { tripKey } from './trip-context';

const POLL_MS = 15_000;

/**
 * Sync liviano: cada 15 s (solo con la pestaña visible y con conexión) pregunta la versión del viaje.
 * Si cambió, recarga el bundle. Al volver a la app también consulta de inmediato.
 */
export function useTripSync(tripId: string, version: number) {
  const qc = useQueryClient();
  const known = useRef(version);

  useEffect(() => {
    known.current = Math.max(known.current, version);
  }, [version]);

  useEffect(() => {
    let alive = true;
    let inFlight = false;
    const check = async () => {
      if (inFlight || document.visibilityState !== 'visible' || !navigator.onLine) return;
      inFlight = true;
      try {
        const res = await fetch(`/api/trips/${tripId}/version`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { version: number };
        if (alive && data.version !== known.current) {
          known.current = data.version;
          await qc.invalidateQueries({ queryKey: tripKey(tripId) });
        }
      } catch {
        // sin conexión: se reintenta en el próximo ciclo
      } finally {
        inFlight = false;
      }
    };
    const timer = window.setInterval(check, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', check);
    window.addEventListener('focus', onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', check);
      window.removeEventListener('focus', onVisible);
    };
  }, [tripId, qc]);
}
