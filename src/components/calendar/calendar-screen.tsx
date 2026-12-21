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
import { destinationLanes, outsidePeriod, planByDay, type DayPlan } from '@/domain/plan/plan';
import {
  addDays,
  daysInMonth,
  formatLong,
  formatRangeShort,
  formatWeekdayShort,
  isISODate,
  makeISO,
  maxISO,
  minISO,
  MONTHS_SHORT,
  monthsBetween,
  rangeLength,
  weekdayIndex,
  weekStart,
  type ISODate,
} from '@/lib/dates';
import type { MemberDTO, PlaceDTO, PlanItemDTO } from '@/lib/types';
import { cn, plural } from '@/lib/utils';
import { DaySheet } from './day-sheet';
import { PlanItemSheet, type PlanFormResult, type PlanFormState } from './plan-item-sheet';

/** Separación entre días de la grilla (`gap-1` de MonthGrid): franjas y bandas la cruzan para verse continuas. */
const GAP_PX = 4;
/** "Tal vez": la franja de la persona, más clara. */
const MAYBE_OPACITY = 0.35;
/** Actividades que caben en un día; el resto se resume como "+N más". */
const MAX_ACTIVITIES = 2;

const monthId = (d: ISODate) => `cal-${d.slice(0, 7)}`;
const scrollToMonth = (d: ISODate, behavior?: ScrollBehavior) =>
  document.getElementById(monthId(d))?.scrollIntoView({ block: 'start', behavior });
const firstName = (name: string) => name.split(' ')[0];

/**
 * Calendario del grupo. Cada día muestra, de arriba hacia abajo: una franja por persona que puede ese día
 * (siempre en el mismo orden, así se ve de corrido quién va cuándo), el destino fijado como banda de color
 * y las actividades en un tono más suave. Tocar un día abre el detalle, desde donde cualquiera fija
 * destinos y agrega actividades.
 */
export function CalendarScreen() {
  const { bundle, tripId, bounds, peopleRanges, placesById, eventDays } = useTrip();
  const router = useRouter();
  const params = useSearchParams();
  const [view, setView] = useState<'month' | 'list'>('month');
  const [day, setDay] = useState<ISODate | null>(null);
  const [form, setForm] = useState<PlanFormState | null>(null);

  const members = bundle.members; // en orden de llegada: el orden de las franjas y de la leyenda
  const heat = useMemo(() => buildHeatmap(peopleRanges, bounds.start, bounds.end), [peopleRanges, bounds.start, bounds.end]);
  const heatByDate = useMemo(() => new Map(heat.map((h) => [h.date, h])), [heat]);
  const plan = useMemo(() => planByDay(bundle.plan, bounds.start, bounds.end), [bundle.plan, bounds.start, bounds.end]);
  const lanes = useMemo(() => destinationLanes(bundle.plan, bounds.start, bounds.end), [bundle.plan, bounds.start, bounds.end]);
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
      requestAnimationFrame(() => scrollToMonth(dia));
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
      requestAnimationFrame(() => scrollToMonth(date, 'smooth'));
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

      <Legend members={members} showEvents={eventDays.size > 0} />

      {view === 'month' ? (
        <div className="mt-3 space-y-4">
          {months.length > 3 ? (
            <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4">
              {/* Botones y no links a #mes: el link agrega una entrada al historial que Next no maneja, y
                  después "atrás" cambia la dirección pero no la pantalla. */}
              {months.map(({ year, month }) => (
                <button
                  key={`${year}-${month}`}
                  type="button"
                  onClick={() => scrollToMonth(makeISO(year, month, 1))}
                  className="shrink-0 rounded-full border bg-card px-3 py-1 text-[13px] capitalize text-muted-foreground hover:text-foreground"
                >
                  {MONTHS_SHORT[month - 1]}
                </button>
              ))}
            </div>
          ) : null}
          {months.map(({ year, month }) => (
            <Card key={`${year}-${month}`} id={monthId(makeISO(year, month, 1))} className="scroll-mt-4 p-3">
              <MonthGrid
                year={year}
                month={month}
                renderDay={(d) => {
                  const inTrip = d >= bounds.start && d <= bounds.end;
                  // La fila de la semana dentro de este mes y del período: hasta dónde puede seguir una banda.
                  const wd = weekdayIndex(d);
                  const rowStart = maxISO(maxISO(addDays(d, -wd), makeISO(year, month, 1)), bounds.start);
                  const rowEnd = minISO(minISO(addDays(d, 6 - wd), makeISO(year, month, daysInMonth(year, month))), bounds.end);
                  return (
                    <DayCell
                      date={d}
                      inTrip={inTrip}
                      heat={heatByDate.get(d)}
                      nextHeat={inTrip && d < rowEnd ? heatByDate.get(addDays(d, 1)) : undefined}
                      rowStart={rowStart}
                      rowEnd={rowEnd}
                      members={members}
                      plan={plan.get(d)}
                      lanes={lanes}
                      hasEvent={eventDays.has(d)}
                      onOpen={() => setDay(d)}
                    />
                  );
                }}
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

function Legend({ members, showEvents }: { members: MemberDTO[]; showEvents: boolean }) {
  const { me } = useTrip();
  return (
    <div className="mt-3 space-y-2 rounded-2xl border bg-card px-3 py-2.5 text-[11px] text-muted-foreground">
      <p>Cada franja es alguien que puede ese día (más clara si es “tal vez”):</p>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-foreground">
        {members.map((m) => (
          <li key={m.userId} className="flex items-center gap-1.5">
            <span className="h-[3px] w-4 rounded-full" style={{ background: m.color }} aria-hidden />
            <span>
              {firstName(m.name)}
              {m.userId === me.userId ? <span className="text-muted-foreground"> (tú)</span> : null}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-sm bg-blue-700" aria-hidden /> Destino
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-sm bg-blue-700/15" aria-hidden /> Actividad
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
  nextHeat,
  rowStart,
  rowEnd,
  members,
  plan,
  lanes,
  hasEvent,
  onOpen,
}: {
  date: ISODate;
  inTrip: boolean;
  heat: HeatDay | undefined;
  /** El día siguiente, solo si está en la misma fila: para unir las franjas de quien sigue disponible. */
  nextHeat: HeatDay | undefined;
  rowStart: ISODate;
  rowEnd: ISODate;
  members: MemberDTO[];
  plan: DayPlan<PlanItemDTO> | undefined;
  lanes: Map<string, number>;
  hasEvent: boolean;
  onOpen: () => void;
}) {
  const { colorOf, placesById } = useTrip();
  const dests = plan?.destinations ?? [];
  const acts = plan?.activities ?? [];
  const available = new Set(heat?.available);
  const maybe = new Set(heat?.maybe);
  const nextDay = new Set([...(nextHeat?.available ?? []), ...(nextHeat?.maybe ?? [])]);
  const names = (ids: string[]) =>
    members
      .filter((m) => ids.includes(m.userId))
      .map((m) => firstName(m.name))
      .join(', ');

  const label = [
    formatLong(date),
    available.size || maybe.size
      ? [available.size ? `pueden: ${names([...available])}` : null, maybe.size ? `tal vez: ${names([...maybe])}` : null]
          .filter(Boolean)
          .join('; ')
      : 'nadie marcó este día',
    dests.length ? `destino: ${dests.map((d) => d.title).join(' y ')}` : null,
    acts.length ? plural(acts.length, 'actividad', 'actividades') : null,
    hasEvent ? 'hay un evento' : null,
  ]
    .filter(Boolean)
    .join(', ');

  // Cada destino va en su carril de la semana, así su banda sigue a la misma altura de un día a otro.
  const monday = weekStart(date);
  const byLane: (PlanItemDTO | undefined)[] = [];
  for (const d of dests) byLane[lanes.get(`${monday}|${d.id}`) ?? byLane.length] = d;

  /** Tono suave del destino de la actividad (el de su ciudad si está ese día; si no, el primero del día). */
  const tintOf = (a: PlanItemDTO): string | undefined => {
    const place = a.placeId ? placesById.get(a.placeId) : undefined;
    const cityId = place?.kind === 'city' ? place.id : place?.cityId;
    const dest = (cityId ? dests.find((d) => d.placeId === cityId) : undefined) ?? dests[0];
    return dest ? `${colorOf(dest.title)}26` : undefined;
  };

  const stripe = members.length <= 6 ? 3 : 2;

  return (
    <button
      type="button"
      disabled={!inTrip}
      onClick={onOpen}
      aria-label={label}
      // Al tocarlo solo cambia de color. En iPhone el día queda "apretado" mientras se arrastra para hacer
      // scroll: si además se encogiera, cortaría las franjas y bandas que siguen en los días de al lado.
      className={cn(
        'relative flex min-h-[3.75rem] min-w-0 flex-col rounded-md bg-muted/60 pb-1 text-left text-foreground transition-colors active:bg-border',
        !inTrip && 'opacity-25',
      )}
    >
      <span className="flex items-start justify-between px-1 pt-0.5" aria-hidden>
        <span className="text-[11px] font-semibold tabular-nums leading-tight">{Number(date.slice(8))}</span>
        {hasEvent ? <span className="text-[8px] leading-[14px]">🎟️</span> : null}
      </span>

      {inTrip && members.length ? (
        <span className="mt-0.5 flex flex-col gap-px" aria-hidden>
          {members.map((m) => {
            const status = available.has(m.userId) ? 'available' : maybe.has(m.userId) ? 'maybe' : null;
            return (
              <span key={m.userId} className="relative block" style={{ height: stripe }}>
                {status ? (
                  <span
                    className="absolute inset-y-0 left-0"
                    style={{
                      right: nextDay.has(m.userId) ? -GAP_PX : 0,
                      background: m.color,
                      opacity: status === 'maybe' ? MAYBE_OPACITY : 1,
                    }}
                  />
                ) : null}
              </span>
            );
          })}
        </span>
      ) : null}

      {byLane.length ? (
        <span className="mt-1 flex flex-col gap-px" aria-hidden>
          {Array.from({ length: byLane.length }, (_, lane) => {
            const d = byLane[lane];
            if (!d) return <span key={`carril-${lane}`} className="block h-3.5" />;
            const color = colorOf(d.title);
            const segmentEnd = minISO(d.endDate, rowEnd);
            // El nombre va en el primer día de la banda dentro de la fila y se extiende sobre los siguientes.
            const showName = date === maxISO(d.startDate, rowStart);
            return (
              <span key={d.id} className="relative block h-3.5" style={{ background: color }}>
                {date < segmentEnd ? (
                  <span className="absolute inset-y-0" style={{ right: -GAP_PX, width: GAP_PX, background: color }} />
                ) : null}
                {showName ? (
                  <span
                    className="pointer-events-none absolute inset-y-0 left-0 z-[1] truncate px-1 text-[9px] font-semibold leading-[14px] text-white"
                    style={{ width: `calc(${rangeLength(date, segmentEnd)} * (100% + ${GAP_PX}px) - ${GAP_PX}px)` }}
                  >
                    {d.title}
                  </span>
                ) : null}
              </span>
            );
          })}
        </span>
      ) : null}

      {acts.length ? (
        <span className="mt-1 flex flex-col gap-px px-0.5" aria-hidden>
          {acts.slice(0, MAX_ACTIVITIES).map((a) => {
            const tint = tintOf(a);
            return (
              <span
                key={a.id}
                className={cn(
                  'block truncate rounded-[3px] px-0.5 text-[8.5px] font-medium leading-3 text-slate-700',
                  !tint && 'bg-slate-200/80',
                )}
                style={tint ? { background: tint } : undefined}
              >
                {a.title}
              </span>
            );
          })}
          {acts.length > MAX_ACTIVITIES ? (
            <span className="px-0.5 text-[8.5px] leading-3 text-muted-foreground">+{acts.length - MAX_ACTIVITIES} más</span>
          ) : null}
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
