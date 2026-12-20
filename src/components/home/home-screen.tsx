'use client';

import { CalendarDays, ChevronRight, Heart, MapPin, Users } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import { MissingDates } from '@/components/dates/missing-dates';
import { WindowCard } from '@/components/dates/window-finder';
import { placeEmoji } from '@/components/map/place-detail-sheet';
import { Avatar, AvatarStack } from '@/components/trip/avatar';
import { useTrip } from '@/components/trip/trip-context';
import { Card, EmptyState, SectionTitle } from '@/components/ui/misc';
import { findWindows } from '@/domain/availability/windows';
import { rankCities } from '@/domain/wishes/ranking';
import { formatRelative, yearBounds } from '@/lib/dates';
import type { ActivityDTO } from '@/lib/types';
import { cn, plural } from '@/lib/utils';

export function HomeScreen() {
  const trip = useTrip();
  const { bundle, person, tripId, peopleRanges, plusOnesByWish } = trip;
  const n = bundle.members.length;
  const { start, end } = yearBounds(bundle.trip.year);

  const windows = useMemo(
    () =>
      findWindows(peopleRanges, {
        from: start,
        to: end,
        minDays: 4,
        minPeople: Math.min(n, Math.max(2, Math.ceil(n / 2))),
        limit: 3,
      }),
    [peopleRanges, start, end, n],
  );
  const topCities = useMemo(
    () =>
      rankCities(
        bundle.places.map((p) => ({ id: p.id, kind: p.kind, cityId: p.cityId, title: p.title })),
        bundle.votes.filter((v) => v.placeId).map((v) => ({ placeId: v.placeId, value: v.value })),
        bundle.wishes.map((w) => ({
          id: w.id,
          userId: w.userId,
          title: w.title,
          placeId: w.placeId,
          priority: w.priority,
          plusOnes: plusOnesByWish.get(w.id)?.length ?? 0,
        })),
      )
        .filter((c) => c.total > 0)
        .slice(0, 5),
    [bundle.places, bundle.votes, bundle.wishes, plusOnesByWish],
  );
  const recentPlaces = [...bundle.places]
    .filter((p) => p.kind === 'place')
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 4);

  const isNew = bundle.places.length === 0 && bundle.availability.length === 0 && bundle.wishes.length === 0;

  return (
    <div className="space-y-6">
      <Card className="space-y-3 bg-primary text-primary-foreground">
        <div>
          <p className="text-xs uppercase tracking-wide text-primary-foreground/60">Viaje {bundle.trip.year}</p>
          <h1 className="text-xl font-semibold">{bundle.trip.name}</h1>
          {bundle.trip.description ? <p className="mt-1 text-sm text-primary-foreground/75">{bundle.trip.description}</p> : null}
        </div>
        <Link href={`/v/${tripId}/grupo`} className="flex items-center gap-2">
          <AvatarStack people={bundle.members.map((m) => person(m.userId))} size={30} max={7} />
          <span className="text-sm text-primary-foreground/80">
            {n} {n === 1 ? 'persona' : 'personas'}
            {n < 2 ? ' · invita a tus amigos' : ''}
          </span>
          <ChevronRight className="ml-auto size-4 text-primary-foreground/60" />
        </Link>
      </Card>

      <MissingDates />

      {isNew ? <GettingStarted /> : null}

      <section>
        <SectionTitle
          action={
            <Link href={`/v/${tripId}/fechas/ventanas`} className="text-sm font-medium underline-offset-4 hover:underline">
              Buscar
            </Link>
          }
        >
          Mejores fechas
        </SectionTitle>
        {windows.length ? (
          <ul className="space-y-2.5">
            {windows.map((w) => (
              <WindowCard key={`${w.startDate}-${w.endDate}-${w.userIds.join()}`} w={w} total={n} />
            ))}
          </ul>
        ) : (
          <EmptyState icon="🗓️" title="Aún no hay coincidencias">
            Cuando el grupo cargue sus fechas, aquí aparecerán los mejores periodos para viajar juntos.
          </EmptyState>
        )}
      </section>

      {topCities.length ? (
        <section>
          <SectionTitle
            action={
              <Link href={`/v/${tripId}/deseos`} className="text-sm font-medium underline-offset-4 hover:underline">
                Ranking
              </Link>
            }
          >
            Ciudades con más interés
          </SectionTitle>
          <Card className="p-0">
            <ol className="divide-y">
              {topCities.map((c, i) => (
                <li key={c.cityId}>
                  <Link href={`/v/${tripId}/mapa?pin=${c.cityId}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
                    <span className="w-4 text-sm font-semibold text-muted-foreground">{i + 1}</span>
                    <span className="flex-1 font-medium">{c.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {plural(c.wishCount, 'deseo')} · {plural(c.voteCount, 'voto')}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </Card>
        </section>
      ) : null}

      {recentPlaces.length ? (
        <section>
          <SectionTitle
            action={
              <Link href={`/v/${tripId}/mapa`} className="text-sm font-medium underline-offset-4 hover:underline">
                Ver mapa
              </Link>
            }
          >
            Últimos lugares
          </SectionTitle>
          <div className="grid grid-cols-2 gap-2">
            {recentPlaces.map((p) => (
              <Link key={p.id} href={`/v/${tripId}/mapa?pin=${p.id}`}>
                <Card className="h-full p-3 hover:bg-muted/40">
                  <p className="text-lg" aria-hidden>
                    {placeEmoji(p)}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm font-medium leading-snug">{p.title}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">por {person(p.createdBy).name.split(' ')[0]}</p>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <ActivityFeed items={bundle.activity} />
    </div>
  );
}

function GettingStarted() {
  const { tripId, bundle } = useTrip();
  const steps = [
    { done: bundle.members.length > 1, href: `/v/${tripId}/grupo`, icon: Users, title: 'Invita a tus amigos', text: 'Comparte el link o el código.' },
    { done: false, href: `/v/${tripId}/fechas`, icon: CalendarDays, title: 'Carga tus fechas', text: 'Todos los periodos que puedas en 2027.' },
    { done: false, href: `/v/${tripId}/mapa`, icon: MapPin, title: 'Agrega lugares al mapa', text: 'Ciudades y lugares que te tinquen.' },
    { done: false, href: `/v/${tripId}/deseos`, icon: Heart, title: 'Arma tu wishlist', text: 'Lo imprescindible y lo “si se da”.' },
  ];
  return (
    <section>
      <SectionTitle>Para empezar</SectionTitle>
      <Card className="p-0">
        <ul className="divide-y">
          {steps.map((s) => (
            <li key={s.title}>
              <Link href={s.href} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
                <span className={cn('grid size-9 place-items-center rounded-full', s.done ? 'bg-green-100 text-green-700' : 'bg-muted')}>
                  <s.icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block font-medium', s.done && 'text-muted-foreground line-through')}>{s.title}</span>
                  <span className="block text-xs text-muted-foreground">{s.text}</span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

interface FeedGroup extends ActivityDTO {
  count: number;
}

const GROUPABLE = new Set(['place.added', 'wish.added', 'comment.added']);

function groupActivity(items: ActivityDTO[]): FeedGroup[] {
  const out: FeedGroup[] = [];
  for (const a of items) {
    const last = out[out.length - 1];
    const sameContext =
      a.verb !== 'place.added' || (last && last.meta.kind === a.meta.kind && (last.meta.city ?? null) === (a.meta.city ?? null));
    if (
      last &&
      GROUPABLE.has(a.verb) &&
      last.actorId === a.actorId &&
      last.verb === a.verb &&
      sameContext &&
      Math.abs(Date.parse(last.createdAt) - Date.parse(a.createdAt)) < 3 * 3600_000
    ) {
      last.count += 1;
    } else {
      out.push({ ...a, count: 1 });
    }
  }
  return out;
}

function describe(g: FeedGroup): string {
  const title = typeof g.meta.title === 'string' ? g.meta.title : '';
  const city = typeof g.meta.city === 'string' ? g.meta.city : '';
  switch (g.verb) {
    case 'trip.created':
      return 'creó el viaje';
    case 'member.joined':
      return 'se unió al viaje';
    case 'member.left':
      return 'salió del viaje';
    case 'availability.done':
      return 'terminó de cargar sus fechas';
    case 'place.added':
      if (g.meta.kind === 'city') return g.count > 1 ? `agregó ${g.count} ciudades` : `agregó la ciudad ${title}`;
      return g.count > 1 ? `agregó ${g.count} lugares${city ? ` en ${city}` : ''}` : `agregó ${title}${city ? ` en ${city}` : ''}`;
    case 'comment.added':
      return g.count > 1 ? `dejó ${g.count} comentarios` : `comentó en ${title}`;
    case 'wish.added':
      return g.count > 1 ? `agregó ${g.count} deseos` : `agregó un deseo: ${title}`;
    default:
      return 'hizo un cambio';
  }
}

function ActivityFeed({ items }: { items: ActivityDTO[] }) {
  const { person } = useTrip();
  const groups = useMemo(() => groupActivity(items).slice(0, 12), [items]);
  if (!groups.length) return null;
  return (
    <section>
      <SectionTitle>Actividad reciente</SectionTitle>
      <Card className="p-0">
        <ul className="divide-y">
          {groups.map((g) => {
            const p = person(g.actorId);
            return (
              <li key={g.id} className="flex items-center gap-3 px-4 py-3">
                <Avatar person={p} size={28} />
                <p className="min-w-0 flex-1 text-sm leading-snug">
                  <span className="font-semibold">{p.name.split(' ')[0]}</span> {describe(g)}
                </p>
                <span className="shrink-0 text-xs text-muted-foreground">{formatRelative(g.createdAt)}</span>
              </li>
            );
          })}
        </ul>
      </Card>
    </section>
  );
}
