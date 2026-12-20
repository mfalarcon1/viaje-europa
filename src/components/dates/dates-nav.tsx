'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTrip } from '@/components/trip/trip-context';
import { cn } from '@/lib/utils';

export function DatesNav() {
  const { tripId } = useTrip();
  const pathname = usePathname();
  const base = `/v/${tripId}/fechas`;
  const links = [
    { href: base, label: 'Mis fechas' },
    { href: `${base}/grupo`, label: 'Grupo' },
    { href: `${base}/ventanas`, label: 'Ventanas' },
  ];
  return (
    <nav className="mb-4 flex gap-1 rounded-xl bg-muted p-1" aria-label="Disponibilidad">
      {links.map((l) => {
        const active = pathname === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium transition',
              active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground',
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Días cubiertos por eventos con fecha (aparecen marcados en los calendarios). */
export function useEventDays() {
  const { bundle } = useTrip();
  const map = new Map<string, string[]>();
  for (const p of bundle.places) {
    if (p.category !== 'event' || !p.eventStart) continue;
    const end = p.eventEnd ?? p.eventStart;
    const d = new Date(`${p.eventStart}T00:00:00Z`);
    const last = new Date(`${end}T00:00:00Z`);
    while (d <= last) {
      const key = d.toISOString().slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), p.title]);
      d.setUTCDate(d.getUTCDate() + 1);
    }
  }
  return map;
}
