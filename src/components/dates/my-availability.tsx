'use client';

import { CheckCircle2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Card, EmptyState, Segmented } from '@/components/ui/misc';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { paintRanges } from '@/domain/availability/paint';
import type { AvailabilityRange } from '@/domain/availability/types';
import { api } from '@/lib/client/api';
import { AVAILABILITY_LABELS } from '@/lib/constants';
import {
  eachDay,
  formatDayMonth,
  formatLong,
  formatRangeDMY,
  formatRangeShort,
  MONTHS_SHORT,
  rangeLength,
  yearBounds,
  type ISODate,
} from '@/lib/dates';
import type { AvailabilityDTO, AvailabilityStatus } from '@/lib/types';
import { cn, plural } from '@/lib/utils';
import { DatesNav, useEventDays } from './dates-nav';
import { MonthGrid } from './month-grid';

type PaintVars = { startDate: ISODate; endDate: ISODate; status: AvailabilityStatus | null; note: string | null; replaceId?: string };
type SheetState = { mode: 'new'; startDate: ISODate; endDate: ISODate } | { mode: 'edit'; range: AvailabilityDTO } | null;

export function MyAvailability() {
  const { bundle, tripId, me } = useTrip();
  const year = bundle.trip.year;
  const myRanges = useMemo(() => bundle.availability.filter((a) => a.userId === me.userId), [bundle.availability, me.userId]);
  const dayMap = useMemo(() => {
    const m = new Map<ISODate, AvailabilityDTO>();
    for (const r of myRanges) for (const d of eachDay(r.startDate, r.endDate)) m.set(d, r);
    return m;
  }, [myRanges]);
  const eventDays = useEventDays();
  const [start, setStart] = useState<ISODate | null>(null);
  const [sheet, setSheet] = useState<SheetState>(null);

  const paint = useTripMutation((vars: PaintVars) => api(`/api/trips/${tripId}/availability`, { body: vars }), {
    optimistic: (b, vars) => {
      const mine: AvailabilityRange[] = b.availability.filter((a) => a.userId === b.me.userId);
      let next = mine;
      if (vars.replaceId) {
        const old = mine.find((r) => r.id === vars.replaceId);
        if (old) next = paintRanges(next, { startDate: old.startDate, endDate: old.endDate, status: null });
      }
      next = paintRanges(next, vars);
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

  const done = useTripMutation(
    (value: boolean) => api(`/api/trips/${tripId}/availability/done`, { body: { done: value } }),
    {
      success: (_r, value) => (value ? '¡Listo! El grupo ya sabe que cargaste tus fechas.' : null),
      optimistic: (b, value) => ({
        ...b,
        members: b.members.map((m) =>
          m.userId === b.me.userId ? { ...m, availabilityDoneAt: value ? new Date().toISOString() : null } : m,
        ),
      }),
    },
  );

  const onDay = (d: ISODate) => {
    if (start) {
      const [a, b] = d < start ? [d, start] : [start, d];
      setStart(null);
      setSheet({ mode: 'new', startDate: a, endDate: b });
      return;
    }
    const r = dayMap.get(d);
    if (r) {
      if (r.id.startsWith('tmp-')) return toast.message('Guardando… intenta en un segundo.');
      setSheet({ mode: 'edit', range: r });
    } else {
      setStart(d);
    }
  };

  const sorted = [...myRanges].sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  const totalDays = sorted.reduce((s, r) => s + rangeLength(r.startDate, r.endDate), 0);

  return (
    <div>
      <DatesNav />

      <Card className="mb-4 space-y-3">
        <div>
          <h1 className="text-lg font-semibold">Tus fechas en {year}</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Toca el día de inicio y después el de fin para marcar un periodo. Puedes marcar todos los que quieras; tocar un
            periodo marcado permite editarlo o borrarlo.
          </p>
        </div>
        <Legend />
      </Card>

      <div className="sticky top-0 z-10 -mx-4 mb-3 bg-background/95 px-4 py-2 backdrop-blur">
        {start ? (
          <div className="flex items-center gap-3 rounded-xl bg-primary px-3 py-2.5 text-sm text-primary-foreground">
            <span className="flex-1">
              Inicio: <strong>{formatDayMonth(start)}</strong>. Ahora toca el día de fin (o el mismo día).
            </span>
            <button type="button" onClick={() => setStart(null)} className="rounded-full p-1 hover:bg-white/15" aria-label="Cancelar selección">
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <div className="scrollbar-none flex gap-1.5 overflow-x-auto">
            {MONTHS_SHORT.map((m, i) => (
              <a
                key={m}
                href={`#mes-${i + 1}`}
                className="shrink-0 rounded-full border bg-card px-3 py-1 text-[13px] capitalize text-muted-foreground hover:text-foreground"
              >
                {m}
              </a>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-6">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
          <Card key={month} className="p-3">
            <MonthGrid
              id={`mes-${month}`}
              year={year}
              month={month}
              renderDay={(d) => {
                const r = dayMap.get(d);
                const isStart = d === start;
                const events = eventDays.get(d);
                return (
                  <button
                    type="button"
                    onClick={() => onDay(d)}
                    aria-label={`${formatLong(d)}${r ? `, ${AVAILABILITY_LABELS[r.status]}` : ''}${events ? `, evento: ${events.join(', ')}` : ''}`}
                    aria-pressed={isStart}
                    className={cn(
                      'relative aspect-square rounded-lg text-[13px] font-medium tabular-nums transition active:scale-95',
                      r?.status === 'available' && 'bg-available text-white',
                      r?.status === 'maybe' && 'stripes-maybe bg-maybe text-white',
                      !r && 'bg-muted/60 hover:bg-muted',
                      isStart && 'ring-2 ring-primary ring-offset-2 ring-offset-card',
                    )}
                  >
                    {Number(d.slice(8))}
                    {events ? <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-blue-600" aria-hidden /> : null}
                  </button>
                );
              }}
            />
          </Card>
        ))}
      </div>

      <section className="mt-6 space-y-3">
        <h2 className="text-[15px] font-semibold">
          Tus periodos {sorted.length ? <span className="font-normal text-muted-foreground">· {plural(totalDays, 'día')}</span> : null}
        </h2>
        {sorted.length === 0 ? (
          <EmptyState icon="📅" title="Aún no marcas fechas">
            Toca un día del calendario para empezar.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {sorted.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => !r.id.startsWith('tmp-') && setSheet({ mode: 'edit', range: r })}
                  className="flex w-full items-center gap-3 rounded-2xl border bg-card px-3 py-3 text-left hover:bg-muted/40"
                >
                  <span
                    className={cn('size-3 shrink-0 rounded-full', r.status === 'available' ? 'bg-available' : 'stripes-maybe bg-maybe')}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{formatRangeShort(r.startDate, r.endDate)}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {AVAILABILITY_LABELS[r.status]} · {plural(rangeLength(r.startDate, r.endDate), 'día')}{r.note ? ` · ${r.note}` : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Card className="flex items-center gap-3">
          {me.availabilityDoneAt ? (
            <>
              <CheckCircle2 className="size-6 shrink-0 text-available" />
              <p className="flex-1 text-sm">Marcaste que ya cargaste tus fechas. Puedes seguir editándolas.</p>
              <Button variant="ghost" size="sm" onClick={() => done.mutate(false)}>
                Deshacer
              </Button>
            </>
          ) : (
            <>
              <p className="flex-1 text-sm">¿Terminaste? Avísale al grupo para que sepan que ya están tus fechas.</p>
              <Button size="sm" onClick={() => done.mutate(true)} disabled={sorted.length === 0}>
                Listo
              </Button>
            </>
          )}
        </Card>
      </section>

      <RangeSheet
        state={sheet}
        year={year}
        onClose={() => setSheet(null)}
        onSubmit={(vars) => {
          setSheet(null);
          paint.mutate(vars);
        }}
        dayMap={dayMap}
      />
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-available" aria-hidden /> Disponible
      </span>
      <span className="flex items-center gap-1.5">
        <span className="stripes-maybe size-3 rounded bg-maybe" aria-hidden /> Tal vez
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-blue-600" aria-hidden /> Evento del mapa
      </span>
    </div>
  );
}

function RangeSheet({
  state,
  year,
  onClose,
  onSubmit,
  dayMap,
}: {
  state: SheetState;
  year: number;
  onClose: () => void;
  onSubmit: (vars: PaintVars) => void;
  dayMap: Map<ISODate, AvailabilityDTO>;
}) {
  return (
    <Sheet open={!!state} onOpenChange={(o) => !o && onClose()}>
      {state ? (
        <SheetContent title={state.mode === 'new' ? 'Marcar periodo' : 'Editar periodo'}>
          <RangeForm
            key={state.mode === 'edit' ? state.range.id : `${state.startDate}-${state.endDate}`}
            state={state}
            year={year}
            onSubmit={onSubmit}
            dayMap={dayMap}
          />
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

function RangeForm({
  state,
  year,
  onSubmit,
  dayMap,
}: {
  state: NonNullable<SheetState>;
  year: number;
  onSubmit: (vars: PaintVars) => void;
  dayMap: Map<ISODate, AvailabilityDTO>;
}) {
  const { start: min, end: max } = yearBounds(year);
  const initial =
    state.mode === 'edit'
      ? { startDate: state.range.startDate, endDate: state.range.endDate, status: state.range.status, note: state.range.note ?? '' }
      : { startDate: state.startDate, endDate: state.endDate, status: 'available' as AvailabilityStatus, note: '' };
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [status, setStatus] = useState<AvailabilityStatus | 'erase'>(initial.status);
  const [note, setNote] = useState(initial.note);

  const valid = startDate >= min && endDate <= max && startDate <= endDate;
  const hasMarkedDays = eachDay(startDate, endDate).some((d) => dayMap.has(d));
  const replaceId = state.mode === 'edit' ? state.range.id : undefined;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {valid ? `${formatRangeDMY(startDate, endDate)} · ${plural(rangeLength(startDate, endDate), 'día')}` : 'Revisa las fechas'}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Desde" htmlFor="range-start">
          <Input id="range-start" type="date" min={min} max={max} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field label="Hasta" htmlFor="range-end">
          <Input
            id="range-end"
            type="date"
            min={startDate || min}
            max={max}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </Field>
      </div>
      <Segmented
        value={status}
        onChange={setStatus}
        options={[
          { value: 'available', label: '✅ Disponible' },
          { value: 'maybe', label: '🤔 Tal vez' },
          ...(state.mode === 'edit' || hasMarkedDays ? [{ value: 'erase' as const, label: '🗑️ Borrar' }] : []),
        ]}
      />
      {status !== 'erase' ? (
        <Field label="Nota (opcional)" htmlFor="range-note">
          <Input
            id="range-note"
            value={note}
            maxLength={280}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ej: depende de mi práctica"
          />
        </Field>
      ) : (
        <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          Se borrarán tus marcas en esos días. Lo de fuera del periodo no cambia.
        </p>
      )}
      <Button
        className="w-full"
        size="lg"
        disabled={!valid}
        variant={status === 'erase' ? 'danger' : 'default'}
        onClick={() =>
          onSubmit(
            status === 'erase'
              ? replaceId
                ? { startDate: state.mode === 'edit' ? state.range.startDate : startDate, endDate: state.mode === 'edit' ? state.range.endDate : endDate, status: null, note: null }
                : { startDate, endDate, status: null, note: null }
              : { startDate, endDate, status, note: note.trim() || null, replaceId },
          )
        }
      >
        {status === 'erase' ? 'Borrar días' : 'Guardar'}
      </Button>
    </div>
  );
}
