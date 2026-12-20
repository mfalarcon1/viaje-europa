'use client';

import { MessageCircle } from 'lucide-react';
import { AvatarStack } from '@/components/trip/avatar';
import { useTrip } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';

/** Aviso de quiénes aún no cargan su disponibilidad, con recordatorio por WhatsApp. */
export function MissingDates({ compact = false }: { compact?: boolean }) {
  const { bundle, person, me, tripId } = useTrip();
  const withRanges = new Set(bundle.availability.map((a) => a.userId));
  const missing = bundle.members.filter((m) => !m.availabilityDoneAt && !withRanges.has(m.userId));
  if (missing.length === 0) return null;

  const others = missing.filter((m) => m.userId !== me.userId);
  const names = missing.map((m) => (m.userId === me.userId ? 'tú' : m.name.split(' ')[0]));
  const appUrl = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL ?? '');
  const text = `¡Hola! Falta que cargues tus fechas para el viaje "${bundle.trip.name}" 🗓️✈️ ${appUrl}/v/${tripId}/fechas`;

  return (
    <div className={`mb-4 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 ${compact ? '' : 'shadow-sm'}`}>
      <AvatarStack people={missing.map((m) => person(m.userId))} size={28} max={4} />
      <p className="min-w-0 flex-1 text-sm text-amber-950">
        Falta{missing.length > 1 ? 'n' : ''} por cargar fechas: <strong>{names.join(', ')}</strong>
      </p>
      {others.length > 0 ? (
        <Button asChild size="sm" variant="outline" className="shrink-0 bg-white">
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
            <MessageCircle /> Recordar
          </a>
        </Button>
      ) : null}
    </div>
  );
}
