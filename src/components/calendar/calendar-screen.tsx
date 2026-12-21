'use client';

import { CalendarCheck, CalendarPlus, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { MonthGrid } from '@/components/dates/month-grid';
import { AvatarStack } from '@/components/trip/avatar';
import { useTrip } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Card, EmptyState, Segmented } from '@/components/ui/misc';
import { buildHeatmap, type HeatDay } from '@/domain/availability/heatmap';
import { outsidePeriod, planByDay, type DayPlan } from '@/domain/plan/plan';
import {
  formatLong,
  formatRangeShort,
  formatWeekdayShort,
  isISODate,
  MONTHS_SHORT,
  monthsBetween,
  type ISODate,
} from '@/lib/dates';
import type { PlaceDTO, PlanItemDTO } from '@/lib/types';
import { cn, plural } from '@/lib/utils';
import { DaySheet } from './day-sheet';
import { PlanItemSheet, type PlanFormResult, type PlanFormState } from './plan-item-sheet';

/** Verde más intenso = más gente puede ese día ("tal vez" cuenta como media persona). */
const HEAT = ['#ecfdf5', '#a7f3d0', '#6ee7b7', '#34d399', '#10b981', '#047857', '#064e3b'];

function heatColor(ratio: number): { bg: string; fg: string } | null {
  if (ratio <= 0) return null;
  const idx = Math.min(HEAT.length - 1, Math.max(1, Math.ceil(ratio * (HEAT.length - 1))));
  return { bg: HEAT[idx], fg: idx >= 4 ? '#ffffff' : '#064e3b' };
}

const monthId = (d: ISODate) => `cal-${d.slice(0, 7)}`;

/**
 * Calendario del grupo: cada día muestra cuánta gente puede, el destino fijado y si hay actividades.
 * Tocar un día abre el detalle, desde donde cualquiera fija destinos y agrega actividades.
 */
export function CalendarScreen() {
  const { bundle, tripId, bounds, peopleRanges, placesById, eventDays } = useTrip();
  const router = useRouter();
  const params = useSearchParams();
  const [view, setView] = useState<'month' | 'list'>('month');
  const [day, setDay] = useState<ISODate | null>(null);
  const [form, setForm] = useState<PlanFormState | null>(null);

  const total = bundle.members.length;
  const heat = useMemo(() => buildHeatmap(peopleRanges, bounds.start, bounds.end), [peopleRanges, bounds.start, bounds.end]);
  const heatByDate = useMemo(() => new Map(heat.map((h) => [h.date, h])), [heat]);
  const plan = useMemo(() => planByDay(bundle.plan, bounds.start, bounds.end), [bundle.plan, bounds.start, bounds.end]);
  const months = monthsBetween(bounds.start, bounds.end);

  /** Primer día con alguien disponible (o el inicio del viaje): fecha por defecto al agregar sin día. */
  const defaultDate = heat.find((h) => h.weight > 0)?.date ?? bounds.start;

  const formForPlace = (place: PlaceDTO): PlanFormState => {
    if (place.kind === 'city') {
      return { mode: 'create', kind: 'destination', startDate: defaultDate, title: place.title, placeId: place.id };
    }
    // Una actividad en un lugar: si su ciudad ya está en el calendario, propone ese día.
    const cityDest = place.cityId
      ? bundle.plan.find((i) => i.kind === 'destination' && i.placeId === place.cityId && i.startDate >= bounds.start)
      : undefined;
    const eventDay = place.eventStart && place.eventStart >= bounds.start && place.eventStart <= bounds.end ? place.eventStart : null;
    return {
      mode: 'create',
      kind: 'activity',
      startDate: eventDay ?? cityDest?.startDate ?? defaultDate,
      title: place.title,
      placeId: place.id,
    };
  };

  // Links profundos: ?dia=AAAA-MM-DD abre ese día; ?agregar=ID (desde el mapa) abre el formulario.
  useEffect(() => {
    const dia = params.get('dia');
    const agregar = params.get('agregar');
    if (!dia && !agregar) return;
    if (isISODate(dia) && dia >= bounds.start && dia <= bounds.end) {
      setView('month');
      setDay(dia);
      requestAnimationFrame(() => document.getElementById(monthId(dia))?.scrollIntoView({ block: 'start' }));
    }
    const place = agregar ? placesById.get(agregar) : undefined;
    if (place) setForm(formForPlace(place));
    router.replace(`/v/${tripId}/calendario`, { scroll: false });
    // formForPlace depende de datos que ya están en las dependencias.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, bounds.start, bounds.end, placesById, tripId, router]);

  const openAdd = (kind: 'destination' | 'activity', date: ISODate | null) => {
    setDay(null);
    setForm({ mode: 'create', kind, startDate: date ?? defaultDate, returnTo: date });
  };
  const openEdit = (item: PlanItemDTO, from: ISODate | null) => {
    setDay(null);
    setForm({ mode: 'edit', item, returnTo: from });
  };
  const onDone = ({ returnTo, date }: PlanFormResult) => {
    setForm(null);
    if (returnTo) {
      setDay(returnTo);
    } else if (date && view === 'month') {
      requestAnimationFrame(() => document.getElementById(monthId(date))?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    }
  };

  const hidden = useMemo(() => outsidePeriod(bundle.plan, bounds.start, bounds.end), [bundle.plan, bounds.start, bounds.end]);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Calendario</h1>
        <Segmented
          size="sm"
          className="w-40"
          value={view}
          onChange={setView}
          options={[
            { value: 'month', label: 'Mes' },
            { value: 'list', label: 'Lista' },
          ]}
        />
      </div>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Toca un día para ver quién puede y fijar el destino o agregar actividades. Cualquiera del grupo puede hacerlo.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button asChild className="col-span-2">
          <Link href={`/v/${tripId}/fechas`}>
            <CalendarCheck /> Marcar mis días
          </Link>
        </Button>
        <Button variant="outline" onClick={() => openAdd('destination', null)}>
          <CalendarPlus /> Fijar destino
        </Button>
        <Button variant="outline" onClick={() => openAdd('activity', null)}>
          <Plus /> Agregar actividad
        </Button>
      </div>

      <Legend total={total} showEvents={eventDays.size > 0} />

      {view === 'month' ? (
        <div className="mt-3 space-y-4">
          {months.length > 3 ? (
            <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4">
              {months.map(({ year, month }) => (
                <a
                  key={`${year}-${month}`}
                  href={`#cal-${year}-${String(month).padStart(2, '0')}`}
                  className="shrink-0 rounded-full border bg-card px-3 py-1 text-[13px] capitalize text-muted-foreground hover:text-foreground"
                >
                  {MONTHS_SHORT[month - 1]}
                </a>
              ))}
            </div>
          ) : null}
          {months.map(({ year, month }) => (
            <Card key={`${year}-${month}`} id={`cal-${year}-${String(month).padStart(2, '0')}`} className="scroll-mt-4 p-3">
              <MonthGrid
                year={year}
                month={month}
                renderDay={(d) => (
                  <DayCell
                    date={d}
                    inTrip={d >= bounds.start && d <= bounds.end}
                    heat={heatByDate.get(d)}
                    total={total}
                    plan={plan.get(d)}
                    hasEvent={eventDays.has(d)}
                    onOpen={() => setDay(d)}
                  />
                )}
              />
            </Card>
          ))}
        </div>
      ) : (
        <PlanList plan={plan} heatByDate={heatByDate} onOpen={setDay} />
      )}

      {hidden.length ? (
        <section className="mt-6">
          <p className="mb-2 text-sm font-medium">Fuera del período del viaje</p>
          <ul className="space-y-2">
            {hidden.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => openEdit(i, null)}
                  className="flex w-full items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 text-left text-sm hover:bg-muted/40"
                >
                  <span className="min-w-0 flex-1 truncate font-medium">{i.title}</span>
                  <span className="shrink-0 text-muted-foreground">{formatRangeShort(i.startDate, i.endDate)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Cambia sus fechas para que vuelvan a aparecer, o quítalos.</p>
        </section>
      ) : null}

      <DaySheet
        date={day}
        heat={day ? heatByDate.get(day) : undefined}
        plan={day ? plan.get(day) : undefined}
        onClose={() => setDay(null)}
        onAdd={(kind, d) => openAdd(kind, d)}
        onEdit={(item, d) => openEdit(item, d)}
      />
      <PlanItemSheet
        state={form}
        onClose={() => {
          const back = form?.returnTo ?? null;
          setForm(null);
          if (back) setDay(back);
        }}
        onDone={onDone}
      />
    </div>
  );
}

function Legend({ total, showEvents }: { total: number; showEvents: boolean }) {
  return (
    <div className="mt-3 space-y-2 rounded-2xl border bg-card px-3 py-2.5 text-[11px] text-muted-foreground">
      <div className="flex items-center gap-2">
        <span>Nadie</span>
        <span className="flex flex-1 overflow-hidden rounded-full border">
          {HEAT.map((c) => (
            <span key={c} className="h-2.5 flex-1" style={{ background: c }} />
          ))}
        </span>
        <span>{total > 1 ? `Los ${total}` : 'Todos'} pueden</span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-sm bg-blue-700" aria-hidden /> Destino
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-foreground" aria-hidden /> Actividades
        </span>
        {showEvents ? (
          <span className="flex items-center gap-1.5">
            <span className="text-[10px]" aria-hidden>
              🎟️
            </span>
            Evento del mapa
          </span>
        ) : null}
      </div>
    </div>
  );
}

function DayCell({
  date,
  inTrip,
  heat,
  total,
  plan,
  hasEvent,
  onOpen,
}: {
  date: ISODate;
  inTrip: boolean;
  heat: HeatDay | undefined;
  total: number;
  plan: DayPlan<PlanItemDTO> | undefined;
  hasEvent: boolean;
  onOpen: () => void;
}) {
  const { colorOf } = useTrip();
  const ratio = heat && total ? heat.weight / total : 0;
  const color = heatColor(ratio);
  const dests = plan?.destinations ?? [];
  const nActs = plan?.activities.length ?? 0;
  const label = [
    formatLong(date),
    heat ? `${heat.available.length} pueden, ${heat.maybe.length} tal vez` : 'nadie marcó este día',
    dests.length ? `destino: ${dests.map((d) => d.title).join(' y ')}` : null,
    nActs ? plural(nActs, 'actividad', 'actividades') : null,
    hasEvent ? 'hay un evento' : null,
  ]
    .filter(Boolean)
    .join(', ');

  const destBg =
    dests.length >= 2
      ? `linear-gradient(90deg, ${colorOf(dests[0].title)} 50%, ${colorOf(dests[1].title)} 50%)`
      : dests.length === 1
        ? colorOf(dests[0].title)
        : undefined;

  return (
    <button
      type="button"
      disabled={!inTrip}
      onClick={onOpen}
      aria-label={label}
      className={cn(
        'relative flex aspect-[4/5] min-w-0 flex-col overflow-hidden rounded-md text-left transition active:scale-95',
        !inTrip && 'opacity-25',
        !color && 'bg-muted/60 text-foreground',
      )}
      style={color ? { background: color.bg, color: color.fg } : undefined}
    >
      <span className="px-1 pt-0.5 text-[11px] font-semibold tabular-nums leading-tight">{Number(date.slice(8))}</span>
      <span className="absolute right-1 top-1 flex items-center gap-0.5" aria-hidden>
        {hasEvent ? <span className="text-[8px] leading-none">🎟️</span> : null}
        {nActs ? <span className="size-1.5 rounded-full bg-current" /> : null}
      </span>
      {destBg ? (
        <span
          className="mt-auto block truncate px-0.5 text-[8.5px] font-semibold leading-[13px] text-white"
          style={{ background: destBg }}
          aria-hidden
        >
          {dests.map((d) => d.title).join(' · ')}
        </span>
      ) : null}
    </button>
  );
}

function PlanList({
  plan,
  heatByDate,
  onOpen,
}: {
  plan: Map<ISODate, DayPlan<PlanItemDTO>>;
  heatByDate: Map<ISODate, HeatDay>;
  onOpen: (d: ISODate) => void;
}) {
  const { person, colorOf } = useTrip();
  const days = [...plan.keys()].sort();
  if (!days.length) {
    return (
      <EmptyState icon="🗺️" title="Todavía no hay nada fijado" className="mt-4">
        Toca un día en la vista Mes, o usa los botones de arriba, para fijar el primer destino o actividad.
      </EmptyState>
    );
  }
  return (
    <ul className="mt-4 space-y-2">
      {days.map((d) => {
        const p = plan.get(d)!;
        const heat = heatByDate.get(d);
        const who = heat ? [...heat.available, ...heat.maybe].map(person) : [];
        return (
          <li key={d}>
            <button
              type="button"
              onClick={() => onOpen(d)}
              className="flex w-full gap-3 rounded-2xl border bg-card px-3 py-3 text-left hover:bg-muted/40"
            >
              <span className="w-[4.5rem] shrink-0 text-sm font-semibold capitalize">{formatWeekdayShort(d)}</span>
              <span className="min-w-0 flex-1 space-y-1">
                {p.destinations.length ? (
                  <span className="flex flex-wrap gap-1">
                    {p.destinations.map((dest) => (
                      <span
                        key={dest.id}
                        className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-white"
                        style={{ background: colorOf(dest.title) }}
                      >
                        {dest.title}
                      </span>
                    ))}
                  </span>
                ) : null}
                {p.activities.map((a) => (
                  <span key={a.id} className="block truncate text-sm">
                    {a.startTime ? <span className="mr-1.5 tabular-nums text-muted-foreground">{a.startTime}</span> : null}
                    {a.title}
                  </span>
                ))}
              </span>
              <span className="shrink-0 self-start">
                {who.length ? <AvatarStack people={who} size={22} max={3} /> : <span className="text-xs text-muted-foreground">Nadie</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
