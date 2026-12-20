'use client';

import { CalendarSearch } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Avatar } from '@/components/trip/avatar';
import { useTrip } from '@/components/trip/trip-context';
import { Card, EmptyState, Stepper, Switch } from '@/components/ui/misc';
import { findWindows, type WindowResult } from '@/domain/availability/windows';
import { formatRangeShort, weekdayIndex, WEEKDAYS, yearBounds } from '@/lib/dates';
import { cn, plural } from '@/lib/utils';
import { DatesNav } from './dates-nav';
import { MissingDates } from './missing-dates';

export function WindowFinder() {
  const { bundle, peopleRanges, person } = useTrip();
  const n = bundle.members.length;
  const { start, end } = yearBounds(bundle.trip.year);
  const [minDays, setMinDays] = useState(5);
  const [minPeople, setMinPeople] = useState(Math.min(n, Math.max(2, Math.ceil(n * 0.6))));
  const [required, setRequired] = useState<string[]>([]);
  const [includeMaybe, setIncludeMaybe] = useState(true);

  const results = useMemo(
    () =>
      findWindows(peopleRanges, {
        from: start,
        to: end,
        minDays,
        minPeople: Math.max(minPeople, required.length),
        requiredUserIds: required,
        includeMaybe,
        limit: 25,
      }),
    [peopleRanges, start, end, minDays, minPeople, required, includeMaybe],
  );

  return (
    <div>
      <DatesNav />
      <MissingDates compact />
      <Card className="mb-4 space-y-4">
        <div>
          <h1 className="text-lg font-semibold">Buscar ventanas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Periodos donde coincide la gente. Ordenados por cuántos pueden y cuánto dura; “tal vez” vale la mitad.
          </p>
        </div>
        <Stepper label="Mínimo de días" value={minDays} onChange={setMinDays} min={1} max={60} suffix="días" />
        <Stepper label="Mínimo de personas" value={minPeople} onChange={setMinPeople} min={1} max={Math.max(1, n)} />
        <div>
          <p className="mb-2 text-sm font-medium">Tienen que estar</p>
          <div className="flex flex-wrap gap-2">
            {bundle.members.map((m) => {
              const active = required.includes(m.userId);
              return (
                <button
                  key={m.userId}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRequired((r) => (active ? r.filter((x) => x !== m.userId) : [...r, m.userId]))}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-sm transition',
                    active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card',
                  )}
                >
                  <Avatar person={person(m.userId)} size={22} />
                  {m.name.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">Contar los “tal vez”</span>
          <Switch checked={includeMaybe} onCheckedChange={setIncludeMaybe} />
        </label>
      </Card>

      <h2 className="mb-2 text-[15px] font-semibold">
        {results.length ? `${results.length === 25 ? 'Las 25 mejores' : results.length} ventanas` : 'Resultados'}
      </h2>
      {results.length === 0 ? (
        <EmptyState icon="🔎" title="No hay ventanas con esas condiciones">
          Prueba con menos días o menos personas{bundle.availability.length === 0 ? ', o pide a todos que carguen sus fechas' : ''}.
        </EmptyState>
      ) : (
        <ul className="space-y-2.5">
          {results.map((w) => (
            <WindowCard key={`${w.startDate}-${w.endDate}-${w.userIds.join()}`} w={w} total={n} />
          ))}
        </ul>
      )}
    </div>
  );
}

export function WindowCard({ w, total }: { w: WindowResult; total: number }) {
  const { tripId, person } = useTrip();
  const maybeNames = w.userIds.filter((id) => w.maybeDays[id] > 0);
  return (
    <li>
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[17px] font-semibold">{formatRangeShort(w.startDate, w.endDate)}</p>
            <p className="text-sm text-muted-foreground">
              {plural(w.days, 'día')} · de {WEEKDAYS[weekdayIndex(w.startDate)]} a {WEEKDAYS[weekdayIndex(w.endDate)]}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[17px] font-semibold tabular-nums">
              {w.userIds.length}
              <span className="text-sm font-normal text-muted-foreground">/{total}</span>
            </p>
            <p className="text-xs text-muted-foreground">personas</p>
          </div>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-available" style={{ width: `${Math.min(100, (w.score / Math.max(1, total)) * 100)}%` }} />
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-1 flex-wrap gap-1.5">
            {w.userIds.map((id) => (
              <Avatar
                key={id}
                person={person(id)}
                size={28}
                dashed={w.maybeDays[id] > 0}
                title={w.maybeDays[id] > 0 ? `${person(id).name}: tal vez ${plural(w.maybeDays[id], 'día')}` : person(id).name}
              />
            ))}
          </div>
          <Link
            href={`/v/${tripId}/fechas/grupo?desde=${w.startDate}&hasta=${w.endDate}`}
            className="inline-flex shrink-0 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
          >
            <CalendarSearch className="size-4" /> Ver
          </Link>
        </div>
        {maybeNames.length ? (
          <p className="text-xs text-muted-foreground">
            Con “tal vez”: {maybeNames.map((id) => `${person(id).name.split(' ')[0]} (${w.maybeDays[id]} d)`).join(', ')}
          </p>
        ) : null}
      </Card>
    </li>
  );
}
