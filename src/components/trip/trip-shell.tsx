'use client';

import { useIsFetching, useQuery } from '@tanstack/react-query';
import { APIProvider } from '@vis.gl/react-google-maps';
import { CalendarDays, Heart, Home, Map as MapIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { MapScreen } from '@/components/map/map-screen';
import { api } from '@/lib/client/api';
import type { TripBundle } from '@/lib/types';
import { cn } from '@/lib/utils';
import { AvatarStack } from './avatar';
import { buildTripData, TripContext, tripKey, useTrip } from './trip-context';
import { useTripSync } from './use-trip-sync';

const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';

export function TripShell({ initialBundle, children }: { initialBundle: TripBundle; children: React.ReactNode }) {
  const tripId = initialBundle.trip.id;
  const { data: bundle } = useQuery({
    queryKey: tripKey(tripId),
    queryFn: () => api<TripBundle>(`/api/trips/${tripId}`),
    initialData: initialBundle,
    staleTime: 5_000,
  });
  useTripSync(tripId, bundle.trip.version);
  const data = useMemo(() => buildTripData(bundle), [bundle]);

  const pathname = usePathname();
  const base = `/v/${tripId}`;
  const isMap = pathname === `${base}/mapa`;
  // El mapa se monta la primera vez que lo abres y queda montado (oculto) al cambiar de pestaña:
  // cada carga de mapa nueva se cobra en Google Maps.
  const [mapMounted, setMapMounted] = useState(isMap);
  useEffect(() => {
    if (isMap) setMapMounted(true);
  }, [isMap]);

  const shell = (
    <TripContext.Provider value={data}>
      <div className="mx-auto flex h-dvh max-w-2xl flex-col bg-background">
        <TripHeader />
        <main className={cn('relative min-h-0 flex-1', isMap ? 'overflow-hidden' : 'overflow-y-auto overscroll-contain')}>
          {/* `isolate`: sin él, Safari dibuja el calendario en más de mil capas sueltas (una o más por día) que
              tiene que mover a la vez, y el scroll se traba. Con él, el contenido se mueve como una sola pieza. */}
          {!isMap ? <div className="isolate px-4 pb-8 pt-4">{children}</div> : null}
          {mapMounted ? (
            <div className={cn('absolute inset-0', isMap ? 'z-10' : 'pointer-events-none invisible -z-10')} aria-hidden={!isMap}>
              <Suspense fallback={null}>
                <MapScreen active={isMap} />
              </Suspense>
            </div>
          ) : null}
        </main>
        <BottomNav base={base} pathname={pathname} />
      </div>
    </TripContext.Provider>
  );

  if (!MAPS_KEY) return shell;
  return (
    <APIProvider apiKey={MAPS_KEY} language="es" region="CL" libraries={['places', 'marker', 'geometry']}>
      {shell}
    </APIProvider>
  );
}

/** Nombre del viaje y, a la derecha, las caras del grupo: tocarlas abre Grupo. */
function TripHeader() {
  const { bundle, me, tripId, person } = useTrip();
  const fetching = useIsFetching({ queryKey: tripKey(tripId) }) > 0;
  // Primero tú, después el resto en orden de llegada.
  const faces = [me.userId, ...bundle.members.filter((m) => m.userId !== me.userId).map((m) => m.userId)].map(person);
  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 border-b bg-card/90 px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] backdrop-blur">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold leading-tight">{bundle.trip.name}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span
            className={cn('inline-block size-1.5 rounded-full', fetching ? 'animate-pulse bg-amber-500' : 'bg-green-500')}
            aria-hidden
          />
          {bundle.members.length} {bundle.members.length === 1 ? 'persona' : 'personas'}
          <span className="sr-only">{fetching ? 'sincronizando' : 'al día'}</span>
        </p>
      </div>
      <Link href={`/v/${tripId}/grupo`} className="-mr-1 rounded-full p-1" aria-label="Ver el grupo">
        <AvatarStack people={faces} size={28} max={4} />
      </Link>
    </header>
  );
}

const TABS = [
  { href: '', label: 'Inicio', icon: Home, also: [] as string[] },
  // "Marcar mis días" (/fechas) se abre desde el calendario y queda dentro de esa pestaña.
  { href: '/calendario', label: 'Calendario', icon: CalendarDays, also: ['/fechas'] },
  { href: '/mapa', label: 'Mapa', icon: MapIcon, also: [] },
  { href: '/deseos', label: 'Deseos', icon: Heart, also: [] },
];

function BottomNav({ base, pathname }: { base: string; pathname: string }) {
  return (
    <nav className="z-20 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label="Secciones del viaje">
      <ul className="grid grid-cols-4">
        {TABS.map((t) => {
          const href = `${base}${t.href}`;
          const active =
            t.href === '' ? pathname === base : [t.href, ...t.also].some((h) => pathname.startsWith(`${base}${h}`));
          const Icon = t.icon;
          return (
            <li key={t.label}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span className={cn('grid h-7 w-12 place-items-center rounded-full transition-colors', active && 'bg-accent/25')}>
                  <Icon className={cn('size-5', active && 'stroke-[2.4]')} />
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
