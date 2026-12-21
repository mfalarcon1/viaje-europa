'use client';

import { CalendarDays, CalendarPlus, ExternalLink, Link2, MapPinned, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { Comments } from '@/components/shared/comments';
import { Avatar, AvatarStack } from '@/components/trip/avatar';
import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Badge, SectionTitle } from '@/components/ui/misc';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { api } from '@/lib/client/api';
import { PLACE_CATEGORIES, WISH_PRIORITIES } from '@/lib/constants';
import { compareDestinations } from '@/domain/plan/plan';
import { formatRangeDMY, formatRangeShort, formatRelative, formatWeekdayShort } from '@/lib/dates';
import type { PlaceDTO, VoteValue } from '@/lib/types';
import { cn, googleMapsUrl } from '@/lib/utils';

export function PlaceDetailSheet({
  placeId,
  onClose,
  onEdit,
  onShowOnMap,
  onOpenPlace,
}: {
  placeId: string | null;
  onClose: () => void;
  onEdit: (place: PlaceDTO) => void;
  onShowOnMap?: (place: PlaceDTO) => void;
  onOpenPlace: (placeId: string) => void;
}) {
  const { placesById } = useTrip();
  const place = placeId ? placesById.get(placeId) : undefined;
  return (
    <Sheet open={!!place} onOpenChange={(o) => !o && onClose()}>
      {place ? (
        <SheetContent title={<PlaceTitle place={place} />} description={<PlaceSubtitle place={place} />}>
          <PlaceDetail place={place} onClose={onClose} onEdit={onEdit} onShowOnMap={onShowOnMap} onOpenPlace={onOpenPlace} />
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

export function placeEmoji(place: Pick<PlaceDTO, 'kind' | 'category'>) {
  return place.kind === 'city' ? '🏙️' : PLACE_CATEGORIES[place.category ?? 'other'].emoji;
}

function PlaceTitle({ place }: { place: PlaceDTO }) {
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden>{placeEmoji(place)}</span>
      <span className="min-w-0 break-words">{place.title}</span>
    </span>
  );
}

function PlaceSubtitle({ place }: { place: PlaceDTO }) {
  const { placesById } = useTrip();
  const city = place.cityId ? placesById.get(place.cityId) : null;
  if (place.kind === 'city') return <>Ciudad</>;
  return (
    <>
      {PLACE_CATEGORIES[place.category ?? 'other'].label}
      {city ? ` · ${city.title}` : ' · sin ciudad'}
    </>
  );
}

function PlaceDetail({
  place,
  onClose,
  onEdit,
  onShowOnMap,
  onOpenPlace,
}: {
  place: PlaceDTO;
  onClose: () => void;
  onEdit: (place: PlaceDTO) => void;
  onShowOnMap?: (place: PlaceDTO) => void;
  onOpenPlace: (placeId: string) => void;
}) {
  const { tripId, person, canModify, placesByCity, wishesByPlace, plusOnesByWish, planByPlace, colorOf } = useTrip();
  const author = person(place.createdBy);
  const planned = [...(planByPlace.get(place.id) ?? [])].sort(compareDestinations);
  const childPlaces = place.kind === 'city' ? (placesByCity.get(place.id) ?? []) : [];
  const wishes = wishesByPlace.get(place.id) ?? [];

  const remove = useTripMutation(() => api(`/api/trips/${tripId}/places/${place.id}`, { method: 'DELETE' }), {
    success: place.kind === 'city' ? 'Ciudad borrada' : 'Lugar borrado',
    onSuccess: onClose,
  });

  return (
    <div className="space-y-5">
      {place.eventStart ? (
        <Badge tone="blue" className="text-[13px]">
          <CalendarDays className="size-3.5" /> {formatRangeDMY(place.eventStart, place.eventEnd ?? place.eventStart)}
        </Badge>
      ) : null}

      {place.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={place.photoUrl} alt={`Foto de ${place.title}`} className="max-h-64 w-full rounded-2xl object-cover" />
      ) : null}

      <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
        <Avatar person={author} size={26} />
        <span>
          Agregado por <span className="font-medium text-foreground">{author.name}</span> · {formatRelative(place.createdAt)}
        </span>
      </div>

      {place.note ? <p className="whitespace-pre-wrap break-words leading-relaxed">{place.note}</p> : null}
      {place.url ? (
        <a
          href={place.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 truncate text-sm font-medium text-blue-700 underline-offset-4 hover:underline"
        >
          <Link2 className="size-4 shrink-0" />
          <span className="truncate">{safeHost(place.url)}</span>
        </a>
      ) : null}

      <section>
        <SectionTitle>En el calendario</SectionTitle>
        {planned.length ? (
          <ul className="mb-3 divide-y rounded-2xl border">
            {planned.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/v/${tripId}/calendario?dia=${item.startDate}`}
                  onClick={onClose}
                  className="flex items-center gap-2.5 px-3 py-2.5 text-sm hover:bg-muted/60"
                >
                  {item.kind === 'destination' ? (
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(item.title) }} aria-hidden />
                  ) : (
                    <span aria-hidden>📌</span>
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    {item.kind === 'destination' ? 'Destino' : item.title}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {item.kind === 'destination'
                      ? formatRangeShort(item.startDate, item.endDate)
                      : `${formatWeekdayShort(item.startDate)}${item.startTime ? ` · ${item.startTime}` : ''}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        <Button asChild size="sm" className="w-full">
          <Link href={`/v/${tripId}/calendario?agregar=${place.id}`} onClick={onClose}>
            <CalendarPlus /> {place.kind === 'city' ? 'Fijar como destino en el calendario' : 'Agregar al calendario'}
          </Link>
        </Button>
      </section>

      <div className="flex flex-wrap gap-2">
        {place.lat != null || place.googlePlaceId ? (
          <Button asChild variant="outline" size="sm">
            <a
              href={googleMapsUrl({ lat: place.lat, lng: place.lng, placeId: place.googlePlaceId, title: place.title })}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink /> Abrir en Google Maps
            </a>
          </Button>
        ) : null}
        {onShowOnMap && place.lat != null ? (
          <Button variant="outline" size="sm" onClick={() => onShowOnMap(place)}>
            <MapPinned /> Ver en el mapa
          </Button>
        ) : null}
        {canModify(place.createdBy) ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => onEdit(place)}>
              <Pencil /> Editar
            </Button>
            <Confirm
              title={place.kind === 'city' ? `¿Borrar ${place.title}?` : '¿Borrar este lugar?'}
              description={
                place.kind === 'city' && childPlaces.length > 0
                  ? `Sus ${childPlaces.length} lugares quedarán sin ciudad. Votos y comentarios de la ciudad se borran.`
                  : 'Se borran también sus votos y comentarios.'
              }
              confirmLabel="Borrar"
              onConfirm={async () => {
                await remove.mutateAsync(undefined);
              }}
              trigger={
                <Button variant="ghost" size="sm" className="text-danger">
                  <Trash2 /> Borrar
                </Button>
              }
            />
          </>
        ) : null}
      </div>

      <section>
        <SectionTitle>Votos</SectionTitle>
        <VoteButtons place={place} />
      </section>

      {childPlaces.length > 0 ? (
        <section>
          <SectionTitle>Lugares en {place.title}</SectionTitle>
          <ul className="divide-y rounded-2xl border">
            {childPlaces.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-muted/60"
                  onClick={() => onOpenPlace(p.id)}
                >
                  <span aria-hidden>{placeEmoji(p)}</span>
                  <span className="min-w-0 flex-1 truncate">{p.title}</span>
                  <span className="text-xs text-muted-foreground">{PLACE_CATEGORIES[p.category ?? 'other'].label}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {wishes.length > 0 ? (
        <section>
          <SectionTitle>En la wishlist de</SectionTitle>
          <ul className="space-y-2">
            {wishes.map((w) => {
              const extra = plusOnesByWish.get(w.id) ?? [];
              return (
                <li key={w.id} className="flex items-center gap-2.5 text-sm">
                  <AvatarStack people={[person(w.userId), ...extra.map(person)]} size={24} />
                  <span className="min-w-0 flex-1 truncate">{w.title}</span>
                  <Badge tone={w.priority === 'must' ? 'red' : 'muted'}>{WISH_PRIORITIES[w.priority].label}</Badge>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section>
        <SectionTitle>Comentarios</SectionTitle>
        <Comments target={{ placeId: place.id }} />
      </section>
    </div>
  );
}

function VoteButtons({ place }: { place: PlaceDTO }) {
  const { tripId, votesByPlace, bundle, person } = useTrip();
  const votes = votesByPlace.get(place.id) ?? [];
  const mine = votes.find((v) => v.userId === bundle.me.userId)?.value ?? null;

  const vote = useTripMutation(
    (value: VoteValue | null) => api(`/api/trips/${tripId}/votes`, { body: { placeId: place.id, value } }),
    {
      optimistic: (b, value) => ({
        ...b,
        votes: [
          ...b.votes.filter((v) => !(v.placeId === place.id && v.userId === b.me.userId)),
          ...(value ? [{ id: `tmp-${Date.now()}`, userId: b.me.userId, value, placeId: place.id, wishId: null }] : []),
        ],
      }),
    },
  );

  const options: { value: VoteValue; emoji: string; label: string }[] = [
    { value: 'like', emoji: '👍', label: 'Me gusta' },
    { value: 'must', emoji: '⭐', label: 'Imperdible' },
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((o) => {
        const voters = votes.filter((v) => v.value === o.value).map((v) => person(v.userId));
        const active = mine === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => vote.mutate(active ? null : o.value)}
            className={cn(
              'flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition',
              active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted/60',
            )}
          >
            <span className="flex w-full items-center justify-between text-sm font-semibold">
              <span>
                {o.emoji} {o.label}
              </span>
              <span className="tabular-nums">{voters.length}</span>
            </span>
            {voters.length > 0 ? (
              <AvatarStack people={voters} size={22} max={6} />
            ) : (
              <span className={cn('text-xs', active ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                Nadie todavía
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function safeHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
