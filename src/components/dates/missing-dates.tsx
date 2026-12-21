'use client';

import { MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { AvatarStack } from '@/components/trip/avatar';
import { useTrip } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { useOrigin } from '@/lib/client/use-origin';

/** Aviso de quiénes aún no marcan ningún día, con recordatorio por WhatsApp. */
export function MissingDates({ compact = false }: { compact?: boolean }) {
  const { bundle, person, me, tripId } = useTrip();
  const appUrl = useOrigin();
  const withRanges = new Set(bundle.availability.map((a) => a.userId));
  const missing = bundle.members.filter((m) => !withRanges.has(m.userId));
  if (missing.length === 0) return null;

  const others = missing.filter((m) => m.userId !== me.userId);
  // Primero tú (si te falta), después el resto: "tú, Sofía y Tomás".
  const names = [...missing]
    .sort((a, b) => Number(b.userId === me.userId) - Number(a.userId === me.userId))
    .map((m) => (m.userId === me.userId ? 'tú' : m.name.split(' ')[0]));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : names[0];
  const text = `¡Hola! Falta que marques tus días para el viaje "${bundle.trip.name}" 🗓️✈️ ${appUrl}/v/${tripId}/fechas`;

  return (
    <div className={`mb-4 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 ${compact ? '' : 'shadow-sm'}`}>
      <AvatarStack people={missing.map((m) => person(m.userId))} size={28} max={4} />
      <p className="min-w-0 flex-1 text-sm text-amber-950">
        {others.length === 0 ? (
          'Aún no marcas tus días.'
        ) : (
          <>
            Aún no marca{missing.length > 1 ? 'n' : ''} sus días: <strong>{list}</strong>
          </>
        )}
      </p>
      {others.length > 0 ? (
        <Button asChild size="sm" variant="outline" className="shrink-0 bg-white">
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
            <MessageCircle /> Recordar
          </a>
        </Button>
      ) : (
        <Button asChild size="sm" variant="outline" className="shrink-0 bg-white">
          <Link href={`/v/${tripId}/fechas`}>Marcar</Link>
        </Button>
      )}
    </div>
  );
}
