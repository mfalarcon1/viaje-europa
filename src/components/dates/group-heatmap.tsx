'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Avatar } from '@/components/trip/avatar';
import { useTrip } from '@/components/trip/trip-context';
import { Card } from '@/components/ui/misc';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { buildHeatmap, type HeatDay } from '@/domain/availability/heatmap';
import { formatLong, formatRangeDMY, isISODate, yearBounds, type ISODate } from '@/lib/dates';
import { capitalizeFirst, cn } from '@/lib/utils';
import { DatesNav, useEventDays } from './dates-nav';
import { MissingDates } from './missing-dates';
import { MonthGrid } from './month-grid';

const SCALE = ['#ecfdf5', '#a7f3d0', '#6ee7b7', '#34d399', '#10b981', '#047857', '#064e3b'];

function colorFor(ratio: number): { bg: string; fg: string } {
  if (ratio <= 0) return { bg: 'transparent', fg: 'inherit' };
  const idx = Math.min(SCALE.length - 1, Math.max(1, Math.ceil(ratio * (SCALE.length - 1))));
  return { bg: SCALE[idx], fg: idx >= 4 ? '#fff' : '#064e3b' };
}

export function GroupHeatmap() {
  const { bundle, peopleRanges, person } = useTrip();
  const year = bundle.trip.year;
  const { start, end } = yearBounds(year);
  const params = useSearchParams();
  const hlFrom = params.get('desde');
  const hlTo = params.get('hasta');
  const highlight = isISODate(hlFrom) && isISODate(hlTo) ? { from: hlFrom, to: hlTo } : null;
  // Al llegar desde una ventana, lleva la vista al mes resaltado.
  useEffect(() => {
    if (!highlight) return;
    const el = document.getElementById(`hm-mes-${Number(highlight.from.slice(5, 7))}`);
    el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hlFrom]);

  const [selected, setSelected] = useState<string[]>([]);
  const [day, setDay] = useState<HeatDay | null>(null);
  const eventDays = useEventDays();

  const filter = useMemo(() => (selected.length ? new Set(selected) : undefined), [selected]);
  const total = selected.length || bundle.members.length;
  const days = useMemo(() => buildHeatmap(peopleRanges, start, end, filter), [peopleRanges, start, end, filter]);
  const byDate = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div>
      <DatesNav />
      <MissingDates compact />

      <Card className="mb-4 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">¿Quién puede cada día?</h1>
          {selected.length ? (
            <button type="button" className="text-sm text-muted-foreground underline" onClick={() => setSelected([])}>
              Ver todos
            </button>
          ) : null}
        </div>
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {bundle.members.map((m) => {
            const p = person(m.userId);
            const active = selected.length === 0 || selected.includes(m.userId);
            return (
              <button
                key={m.userId}
                type="button"
                onClick={() => toggle(m.userId)}
                aria-pressed={selected.includes(m.userId)}
                className={cn('flex shrink-0 flex-col items-center gap-1 transition', !active && 'opacity-35')}
              >
                <Avatar person={p} size={36} />
                <span className="max-w-14 truncate text-[11px]">{m.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span>Nadie</span>
          <span className="flex flex-1 overflow-hidden rounded-full border">
            {SCALE.map((c) => (
              <span key={c} className="h-2.5 flex-1" style={{ background: c }} />
            ))}
          </span>
          <span>{selected.length ? 'Los elegidos' : 'Todos'}</span>
        </div>
        {highlight ? (
          <p className="rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-900">
            Resaltando {formatRangeDMY(highlight.from, highlight.to)}
          </p>
        ) : null}
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
          <Card key={month} id={`hm-mes-${month}`} className="scroll-mt-4 p-2.5">
            <MonthGrid
              compact
              year={year}
              month={month}
              renderDay={(d: ISODate) => {
                const info = byDate.get(d);
                const ratio = info && total ? info.weight / total : 0;
                const { bg, fg } = colorFor(ratio);
                const inHl = highlight && d >= highlight.from && d <= highlight.to;
                const hasEvent = eventDays.has(d);
                return (
                  <button
                    type="button"
                    onClick={() => info && setDay(info)}
                    className={cn(
                      'relative aspect-square rounded-[5px] text-[9.5px] font-medium tabular-nums',
                      ratio <= 0 && 'bg-muted/50 text-muted-foreground',
                      inHl && 'ring-2 ring-blue-600 ring-offset-1',
                    )}
                    style={ratio > 0 ? { background: bg, color: fg } : undefined}
                    aria-label={`${formatLong(d)}: ${info?.available.length ?? 0} pueden, ${info?.maybe.length ?? 0} tal vez${hasEvent ? ', hay evento' : ''}`}
                  >
                    {Number(d.slice(8))}
                    {hasEvent ? <span className="absolute right-0.5 top-0.5 size-1 rounded-full bg-blue-600" aria-hidden /> : null}
                  </button>
                );
              }}
            />
          </Card>
        ))}
      </div>

      <DaySheet day={day} onClose={() => setDay(null)} events={day ? (eventDays.get(day.date) ?? []) : []} />
    </div>
  );
}

function DaySheet({ day, onClose, events }: { day: HeatDay | null; onClose: () => void; events: string[] }) {
  const { bundle, person } = useTrip();
  if (!day) return <Sheet open={false} />;
  const marked = new Set([...day.available, ...day.maybe]);
  const none = bundle.members.filter((m) => !marked.has(m.userId)).map((m) => m.userId);
  const groups = [
    { title: 'Pueden', ids: day.available, dashed: false },
    { title: 'Tal vez', ids: day.maybe, dashed: true },
    { title: 'No marcaron este día', ids: none, dashed: false },
  ];
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent title={capitalizeFirst(formatLong(day.date))}>
        <div className="space-y-4">
          {events.length ? (
            <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">🎟️ {events.join(' · ')}</div>
          ) : null}
          {groups.map((g) =>
            g.ids.length ? (
              <div key={g.title}>
                <p className="mb-2 text-sm font-medium">
                  {g.title} <span className="text-muted-foreground">({g.ids.length})</span>
                </p>
                <ul className="flex flex-wrap gap-3">
                  {g.ids.map((id) => {
                    const p = person(id);
                    return (
                      <li key={id} className="flex items-center gap-2 text-sm">
                        <Avatar person={p} size={28} dashed={g.dashed} />
                        {p.name.split(' ')[0]}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null,
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
