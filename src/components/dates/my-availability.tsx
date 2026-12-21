'use client';

import { ChevronLeft, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { Card, EmptyState, Segmented } from '@/components/ui/misc';
import { paintRanges } from '@/domain/availability/paint';
import type { AvailabilityRange } from '@/domain/availability/types';
import { api } from '@/lib/client/api';
import { AVAILABILITY_LABELS } from '@/lib/constants';
import {
  eachDay,
  formatLong,
  formatRangeShort,
  formatWeekdayShort,
  MONTHS_SHORT,
  monthsBetween,
  rangeLength,
  type ISODate,
} from '@/lib/dates';
import type { AvailabilityStatus } from '@/lib/types';
import { cn, plural } from '@/lib/utils';
import { MonthGrid } from './month-grid';

type Mode = AvailabilityStatus | 'erase';
type PaintVars = { startDate: ISODate; endDate: ISODate; status: AvailabilityStatus | null; note: null };

const MODES: { value: Mode; label: string }[] = [
  { value: 'available', label: '✅ Puedo' },
  { value: 'maybe', label: '🤔 Tal vez' },
  { value: 'erase', label: '🗑️ Quitar' },
];

/**
 * Marcar mis días: eliges Puedo / Tal vez / Quitar, tocas el primer día y el último, y se guarda al
 * tiro. Cada uno puede marcar tantos períodos como quiera (no todos van a todo el viaje).
 */
export function MyDates() {
  const { bundle, tripId, me, bounds, eventDays } = useTrip();
  const months = monthsBetween(bounds.start, bounds.end);
  const myRanges = useMemo(
    () => bundle.availability.filter((a) => a.userId === me.userId).sort((a, b) => (a.startDate < b.startDate ? -1 : 1)),
    [bundle.availability, me.userId],
  );
  const dayMap = useMemo(() => {
    const m = new Map<ISODate, AvailabilityStatus>();
    for (const r of myRanges) for (const d of eachDay(r.startDate, r.endDate)) m.set(d, r.status);
    return m;
  }, [myRanges]);
  const [mode, setMode] = useState<Mode>('available');
  const [start, setStart] = useState<ISODate | null>(null);

  const paint = useTripMutation((vars: PaintVars) => api(`/api/trips/${tripId}/availability`, { body: vars }), {
    optimistic: (b, vars) => {
      const mine: AvailabilityRange[] = b.availability.filter((a) => a.userId === b.me.userId);
      const next = paintRanges(mine, vars);
      const stamp = Date.now();
      return {
        ...b,
        availability: [
          ...b.availability.filter((a) => a.userId !== b.me.userId),
          ...next.map((r, i) => ({
            id: r.id ?? `tmp-${stamp}-${i}`,
            userId: b.me.userId,
            startDate: r.startDate,
            endDate: r.endDate,
            status: r.status,
            note: r.note,
          })),
        ],
      };
    },
  });

  const apply = (a: ISODate, b: ISODate, status: AvailabilityStatus | null) => {
    if (!status && !eachDay(a, b).some((d) => dayMap.has(d))) {
      toast.message('No tenías días marcados ahí.');
      return;
    }
    paint.mutate({ startDate: a, endDate: b, status, note: null });
  };

  const onDay = (d: ISODate) => {
    if (!start) {
      setStart(d);
      return;
    }
    const [a, b] = d < start ? [d, start] : [start, d];
    setStart(null);
    apply(a, b, mode === 'erase' ? null : mode);
  };

  const totalDays = myRanges.reduce((s, r) => s + rangeLength(r.startDate, r.endDate), 0);
  const modeLabel = mode === 'available' ? 'puedes' : mode === 'maybe' ? 'tal vez puedes' : 'quieres quitar';

  return (
    <div>
      <Link
        href={`/v/${tripId}/calendario`}
        className="-ml-1 mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Calendario
      </Link>
      <h1 className="text-xl font-semibold">Tus días</h1>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Elige una opción, toca el primer día y después el último. Se guarda solo. Puedes marcar varios períodos.
      </p>

      <div className="sticky top-0 z-10 -mx-4 mb-3 mt-3 space-y-2 bg-background/95 px-4 py-2 backdrop-blur">
        <Segmented
          value={mode}
          onChange={(m) => {
            setMode(m);
            setStart(null);
          }}
          options={MODES}
        />
        {start ? (
          <div className="flex items-center gap-3 rounded-xl bg-primary px-3 py-2.5 text-sm text-primary-foreground">
            <span className="flex-1">
              Desde el <strong>{formatWeekdayShort(start)}</strong>. Ahora toca el último día (o el mismo).
            </span>
            <button
              type="button"
              onClick={() => setStart(null)}
              className="rounded-full p-1 hover:bg-white/15"
              aria-label="Cancelar selección"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <p className="flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
            <span>Toca el primer día que {modeLabel}.</span>
            <span aria-live="polite">{paint.isPending ? 'Guardando…' : paint.isSuccess ? 'Guardado ✓' : ''}</span>
          </p>
        )}
        {months.length > 3 && !start ? (
          <div className="scrollbar-none flex gap-1.5 overflow-x-auto">
            {/* Botones y no links a #mes, para no ensuciar el historial (ver calendar-screen.tsx). */}
            {months.map(({ year, month }) => (
              <button
                key={`${year}-${month}`}
                type="button"
                onClick={() => document.getElementById(`mes-${year}-${month}`)?.scrollIntoView({ block: 'start' })}
                className="shrink-0 rounded-full border bg-card px-3 py-1 text-[13px] capitalize text-muted-foreground hover:text-foreground"
              >
                {MONTHS_SHORT[month - 1]}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="space-y-4">
        {months.map(({ year, month }) => (
          <Card key={`${year}-${month}`} id={`mes-${year}-${month}`} className="scroll-mt-44 p-3">
            <MonthGrid
              year={year}
              month={month}
              renderDay={(d) => {
                const inTrip = d >= bounds.start && d <= bounds.end;
                const s = dayMap.get(d);
                const isStart = d === start;
                const events = eventDays.get(d);
                return (
                  <button
                    type="button"
                    disabled={!inTrip}
                    onClick={() => onDay(d)}
                    aria-label={`${formatLong(d)}${s ? `, ${AVAILABILITY_LABELS[s]}` : ''}${events ? `, evento: ${events.join(', ')}` : ''}`}
                    aria-pressed={isStart}
                    className={cn(
                      'relative aspect-square rounded-lg text-[13px] font-medium tabular-nums transition-colors',
                      !inTrip && 'opacity-25',
                      s === 'available' && 'bg-available text-white',
                      s === 'maybe' && 'stripes-maybe bg-maybe text-white',
                      !s && 'bg-muted/60 hover:bg-muted active:bg-border',
                      isStart && 'ring-2 ring-primary ring-offset-2 ring-offset-card',
                    )}
                  >
                    {Number(d.slice(8))}
                    {events ? (
                      <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-blue-600" aria-hidden />
                    ) : null}
                  </button>
                );
              }}
            />
          </Card>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-available" aria-hidden /> Puedo
        </span>
        <span className="flex items-center gap-1.5">
          <span className="stripes-maybe size-3 rounded bg-maybe" aria-hidden /> Tal vez
        </span>
        {eventDays.size ? (
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-blue-600" aria-hidden /> Evento del mapa
          </span>
        ) : null}
      </div>

      <section className="mt-6 space-y-3">
        <h2 className="text-[15px] font-semibold">
          Tus períodos {myRanges.length ? <span className="font-normal text-muted-foreground">· {plural(totalDays, 'día')}</span> : null}
        </h2>
        {myRanges.length === 0 ? (
          <EmptyState icon="📅" title="Aún no marcas días">
            Toca el primer día que puedes y después el último.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {myRanges.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl border bg-card px-3 py-2.5">
                <span
                  className={cn('size-3 shrink-0 rounded-full', r.status === 'available' ? 'bg-available' : 'stripes-maybe bg-maybe')}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{formatRangeShort(r.startDate, r.endDate)}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {AVAILABILITY_LABELS[r.status]} · {plural(rangeLength(r.startDate, r.endDate), 'día')}
                    {r.note ? ` · ${r.note}` : ''}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => apply(r.startDate, r.endDate, null)}
                  disabled={r.id.startsWith('tmp-')}
                  className="rounded-full p-2 text-muted-foreground hover:bg-muted disabled:opacity-40"
                  aria-label={`Quitar ${formatRangeShort(r.startDate, r.endDate)}`}
                >
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
