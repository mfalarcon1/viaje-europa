'use client';

import { CalendarDays, Check, ChevronRight, Heart, MapPin } from 'lucide-react';
import Link from 'next/link';
import { MissingDates } from '@/components/dates/missing-dates';
import { InviteCard } from '@/components/group/invite-card';
import { useTrip } from '@/components/trip/trip-context';
import { Card, SectionTitle } from '@/components/ui/misc';
import { compareDestinations } from '@/domain/plan/plan';
import { formatRangeShort, rangeLength } from '@/lib/dates';
import { cn, plural } from '@/lib/utils';

/**
 * Lo primero que ve cada persona al entrar: sus tres tareas (días, lugares y wishlist) con su avance,
 * quién falta por marcar días y un resumen de lo que ya está en el calendario.
 */
export function HomeScreen() {
  const { bundle, me, tripId, isOrganizer, colorOf } = useTrip();
  const firstName = me.name.split(' ')[0];

  const myDays = bundle.availability
    .filter((a) => a.userId === me.userId)
    .reduce((s, a) => s + rangeLength(a.startDate, a.endDate), 0);
  const myPlaces = bundle.places.filter((p) => p.createdBy === me.userId).length;
  const myWishes = bundle.wishes.filter((w) => w.userId === me.userId).length;

  const tasks = [
    {
      href: `/v/${tripId}/fechas`,
      icon: CalendarDays,
      title: 'Tus fechas',
      text: myDays ? `Marcaste ${plural(myDays, 'día')}. Puedes cambiarlos cuando quieras.` : 'Marca los días que puedes viajar.',
      done: myDays > 0,
    },
    {
      href: `/v/${tripId}/mapa`,
      icon: MapPin,
      title: 'Lugares',
      text: myPlaces
        ? `Agregaste ${plural(myPlaces, 'lugar', 'lugares')}; el grupo lleva ${bundle.places.length}.`
        : 'Suma al mapa las ciudades y lugares que te tinquen.',
      done: myPlaces > 0,
    },
    {
      href: `/v/${tripId}/deseos`,
      icon: Heart,
      title: 'Tu wishlist',
      text: myWishes ? `Tienes ${plural(myWishes, 'deseo')}.` : 'Anota lo imprescindible para ti y lo “si se da”.',
      done: myWishes > 0,
    },
  ];

  const destinations = bundle.plan.filter((i) => i.kind === 'destination').sort(compareDestinations);
  const activities = bundle.plan.length - destinations.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Hola, {firstName} 👋</h1>
        {bundle.trip.description ? <p className="mt-1 text-sm text-muted-foreground">{bundle.trip.description}</p> : null}
      </div>

      <ul className="space-y-2.5">
        {tasks.map((t) => (
          <li key={t.title}>
            <Link href={t.href} className="block">
              <Card className="flex items-center gap-3.5 hover:bg-muted/40">
                <span
                  className={cn(
                    'relative grid size-11 shrink-0 place-items-center rounded-2xl',
                    t.done ? 'bg-green-100 text-green-800' : 'bg-primary text-primary-foreground',
                  )}
                >
                  <t.icon className="size-5" />
                  {t.done ? (
                    <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-available text-white ring-2 ring-card">
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                  ) : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.title}</span>
                  <span className="block text-sm leading-snug text-muted-foreground">{t.text}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      <MissingDates />

      {isOrganizer && bundle.members.length < 3 ? <InviteCard /> : null}

      <section>
        <SectionTitle
          action={
            <Link href={`/v/${tripId}/calendario`} className="text-sm font-medium underline-offset-4 hover:underline">
              Ver calendario
            </Link>
          }
        >
          En el calendario
        </SectionTitle>
        {destinations.length ? (
          <Card className="p-0">
            <ol className="divide-y">
              {destinations.slice(0, 6).map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/v/${tripId}/calendario?dia=${d.startDate}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40"
                  >
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(d.title) }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-medium">{d.title}</span>
                    <span className="shrink-0 text-sm text-muted-foreground">{formatRangeShort(d.startDate, d.endDate)}</span>
                  </Link>
                </li>
              ))}
            </ol>
            {destinations.length > 6 || activities ? (
              <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
                {[
                  destinations.length > 6 ? `y ${plural(destinations.length - 6, 'destino')} más` : null,
                  activities ? plural(activities, 'actividad', 'actividades') : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            ) : null}
          </Card>
        ) : (
          <Link href={`/v/${tripId}/calendario`} className="block">
            <Card className="text-sm leading-relaxed text-muted-foreground hover:bg-muted/40">
              Todavía no hay destinos. En el calendario cualquiera puede fijar a qué ciudad ir cada día y agregar actividades.
            </Card>
          </Link>
        )}
      </section>
    </div>
  );
}
