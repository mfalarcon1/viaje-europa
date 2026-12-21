'use client';

import { CalendarPlus, MapPin, Pencil, Plus } from 'lucide-react';
import Link from 'next/link';
import { Avatar } from '@/components/trip/avatar';
import { useTrip } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { SectionTitle } from '@/components/ui/misc';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import type { HeatDay } from '@/domain/availability/heatmap';
import type { DayPlan } from '@/domain/plan/plan';
import { formatLong, formatRangeShort, type ISODate } from '@/lib/dates';
import type { PlanItemDTO } from '@/lib/types';
import { capitalizeFirst } from '@/lib/utils';

/**
 * Un día del calendario: quién puede, a qué ciudad van y qué actividades hay. Desde aquí cualquiera
 * fija un destino, agrega una actividad o edita lo que ya está.
 */
export function DaySheet({
  date,
  heat,
  plan,
  onClose,
  onAdd,
  onEdit,
}: {
  date: ISODate | null;
  heat: HeatDay | undefined;
  plan: DayPlan<PlanItemDTO> | undefined;
  onClose: () => void;
  onAdd: (kind: 'destination' | 'activity', date: ISODate) => void;
  onEdit: (item: PlanItemDTO, date: ISODate) => void;
}) {
  return (
    <Sheet open={!!date} onOpenChange={(o) => !o && onClose()}>
      {date ? (
        <SheetContent
          title={capitalizeFirst(formatLong(date))}
          footer={
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => onAdd('destination', date)}>
                <CalendarPlus /> Fijar destino
              </Button>
              <Button onClick={() => onAdd('activity', date)}>
                <Plus /> Actividad
              </Button>
            </div>
          }
        >
          <DayDetail date={date} heat={heat} plan={plan} onEdit={onEdit} />
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

function DayDetail({
  date,
  heat,
  plan,
  onEdit,
}: {
  date: ISODate;
  heat: HeatDay | undefined;
  plan: DayPlan<PlanItemDTO> | undefined;
  onEdit: (item: PlanItemDTO, date: ISODate) => void;
}) {
  const { bundle, person, eventDays, placesById, tripId, colorOf } = useTrip();
  const available = heat?.available ?? [];
  const maybe = heat?.maybe ?? [];
  const marked = new Set([...available, ...maybe]);
  const none = bundle.members.filter((m) => !marked.has(m.userId)).map((m) => m.userId);
  const groups = [
    { title: 'Pueden', ids: available, dashed: false },
    { title: 'Tal vez', ids: maybe, dashed: true },
    { title: 'No marcaron este día', ids: none, dashed: false },
  ];
  const destinations = plan?.destinations ?? [];
  const activities = plan?.activities ?? [];
  const events = eventDays.get(date) ?? [];

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>Destino</SectionTitle>
        {destinations.length ? (
          <ul className="space-y-2">
            {destinations.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => onEdit(d, date)}
                  disabled={d.id.startsWith('tmp-')}
                  className="flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left hover:bg-muted/50"
                >
                  <span className="size-3 shrink-0 rounded-full" style={{ background: colorOf(d.title) }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{d.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatRangeShort(d.startDate, d.endDate)} · fijado por {person(d.createdBy).name.split(' ')[0]}
                      {d.note ? ` · ${d.note}` : ''}
                    </span>
                  </span>
                  <Pencil className="size-4 shrink-0 text-muted-foreground" aria-label="Editar" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Sin destino todavía.</p>
        )}
      </section>

      <section>
        <SectionTitle>Actividades</SectionTitle>
        {activities.length ? (
          <ul className="space-y-2">
            {activities.map((a) => {
              const place = a.placeId ? placesById.get(a.placeId) : null;
              return (
                <li key={a.id} className="flex items-stretch gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(a, date)}
                    disabled={a.id.startsWith('tmp-')}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border px-3 py-2.5 text-left hover:bg-muted/50"
                  >
                    <span className="w-11 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
                      {a.startTime ?? '—'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{a.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {person(a.createdBy).name.split(' ')[0]}
                        {a.note ? ` · ${a.note}` : ''}
                      </span>
                    </span>
                    <Pencil className="size-4 shrink-0 text-muted-foreground" aria-label="Editar" />
                  </button>
                  {place ? (
                    <Link
                      href={`/v/${tripId}/mapa?pin=${place.id}`}
                      className="grid w-11 shrink-0 place-items-center rounded-2xl border text-muted-foreground hover:bg-muted/50"
                      aria-label={`Ver ${place.title} en el mapa`}
                    >
                      <MapPin className="size-4" />
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Sin actividades.</p>
        )}
        {events.length ? <p className="mt-2 rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-900">🎟️ {events.join(' · ')}</p> : null}
      </section>

      <section>
        <SectionTitle>Quién puede</SectionTitle>
        <div className="space-y-3">
          {groups.map((g) =>
            g.ids.length ? (
              <div key={g.title}>
                <p className="mb-2 text-sm font-medium">
                  {g.title} <span className="text-muted-foreground">({g.ids.length})</span>
                </p>
                <ul className="flex flex-wrap gap-x-3 gap-y-2">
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
      </section>
    </div>
  );
}
