'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import { toast } from 'sonner';
import type { PersonRanges } from '@/domain/availability/types';
import { errorMessage } from '@/lib/client/api';
import { buildDestinationColors, compareDestinations, destinationColor, destinationKey } from '@/domain/plan/plan';
import { eachDay, maxISO, minISO, tripBounds, type ISODate } from '@/lib/dates';
import type { CommentDTO, MemberDTO, PlaceDTO, PlanItemDTO, TripBundle, VoteDTO, WishDTO } from '@/lib/types';

export const tripKey = (tripId: string) => ['trip', tripId] as const;

export interface Person {
  userId: string;
  name: string;
  imageUrl: string | null;
  color: string;
  emoji: string | null;
  isMember: boolean;
}

function groupBy<T, K>(items: T[], key: (t: T) => K | null | undefined): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const it of items) {
    const k = key(it);
    if (k == null) continue;
    const arr = m.get(k);
    if (arr) arr.push(it);
    else m.set(k, [it]);
  }
  return m;
}

/** Días cubiertos por eventos del mapa con fecha (se marcan en el calendario), dentro de [from, to]. */
function buildEventDays(places: PlaceDTO[], from: ISODate, to: ISODate): Map<ISODate, string[]> {
  const map = new Map<ISODate, string[]>();
  for (const p of places) {
    if (p.category !== 'event' || !p.eventStart) continue;
    const a = maxISO(p.eventStart, from);
    const b = minISO(p.eventEnd ?? p.eventStart, to);
    if (a > b) continue;
    for (const d of eachDay(a, b)) map.set(d, [...(map.get(d) ?? []), p.title]);
  }
  return map;
}

export function buildTripData(bundle: TripBundle) {
  const membersById = new Map(bundle.members.map((m) => [m.userId, m]));
  const person = (userId: string): Person => {
    const m = membersById.get(userId);
    if (m) return { userId, name: m.name, imageUrl: m.imageUrl, color: m.color, emoji: m.avatarEmoji, isMember: true };
    const p = bundle.people[userId];
    return { userId, name: p?.name ?? 'Ex integrante', imageUrl: p?.imageUrl ?? null, color: '#94A3B8', emoji: null, isMember: false };
  };
  const placesById = new Map(bundle.places.map((p) => [p.id, p]));
  const cities = bundle.places.filter((p) => p.kind === 'city').sort((a, b) => a.title.localeCompare(b.title, 'es'));
  const peopleRanges: PersonRanges[] = bundle.members.map((m) => ({
    userId: m.userId,
    ranges: bundle.availability.filter((a) => a.userId === m.userId),
  }));
  const me = membersById.get(bundle.me.userId) as MemberDTO;
  /** Días del viaje: el período si está definido; si no, el año completo. */
  const bounds = tripBounds(bundle.trip);
  const destColors = buildDestinationColors([
    ...bundle.places
      .filter((p) => p.kind === 'city')
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))
      .map((p) => p.title),
    ...bundle.plan
      .filter((i) => i.kind === 'destination')
      .sort(compareDestinations)
      .map((i) => i.title),
  ]);

  return {
    bundle,
    tripId: bundle.trip.id,
    me,
    isOrganizer: bundle.me.role === 'organizer',
    membersById,
    person,
    placesById,
    cities,
    peopleRanges,
    votesByPlace: groupBy<VoteDTO, string>(bundle.votes, (v) => v.placeId),
    commentsByPlace: groupBy<CommentDTO, string>(bundle.comments, (c) => c.placeId),
    commentsByWish: groupBy<CommentDTO, string>(bundle.comments, (c) => c.wishId),
    wishesByPlace: groupBy<WishDTO, string>(bundle.wishes, (w) => w.placeId),
    placesByCity: groupBy<PlaceDTO, string>(bundle.places, (p) => (p.kind === 'place' ? p.cityId : null)),
    planByPlace: groupBy<PlanItemDTO, string>(bundle.plan, (i) => i.placeId),
    eventDays: buildEventDays(bundle.places, bounds.start, bounds.end),
    /** Color de un destino (o ciudad) en este viaje: el mismo en el calendario, el inicio y el mapa. */
    colorOf: (title: string) => destColors.get(destinationKey(title)) ?? destinationColor(title),
    bounds,
    plusOnesByWish: new Map(
      [...groupBy(bundle.plusOnes, (p) => p.wishId)].map(([k, v]) => [k, v.map((x) => x.userId)] as const),
    ),
    canModify: (ownerId: string) => ownerId === bundle.me.userId || bundle.me.role === 'organizer',
  };
}

export type TripData = ReturnType<typeof buildTripData>;

export const TripContext = createContext<TripData | null>(null);

export function useTrip(): TripData {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTrip debe usarse dentro de un viaje');
  return ctx;
}

/**
 * Mutación del viaje: muestra errores como toast, opcionalmente aplica un cambio optimista al bundle
 * y al terminar recarga los datos del viaje (que trae la versión nueva, así el sync no recarga dos veces).
 */
export function useTripMutation<TVars, TRes = unknown>(
  fn: (vars: TVars) => Promise<TRes>,
  opts: {
    success?: string | ((res: TRes, vars: TVars) => string | null);
    onSuccess?: (res: TRes, vars: TVars) => void;
    onError?: (e: unknown, vars: TVars) => boolean | void;
    optimistic?: (bundle: TripBundle, vars: TVars) => TripBundle;
  } = {},
) {
  const qc = useQueryClient();
  const { tripId } = useTrip();
  return useMutation({
    mutationFn: fn,
    onMutate: async (vars: TVars) => {
      if (!opts.optimistic) return { prev: undefined as TripBundle | undefined };
      await qc.cancelQueries({ queryKey: tripKey(tripId) });
      const prev = qc.getQueryData<TripBundle>(tripKey(tripId));
      if (prev) qc.setQueryData(tripKey(tripId), opts.optimistic(prev, vars));
      return { prev };
    },
    onError: (e, vars, context) => {
      if (context?.prev) qc.setQueryData(tripKey(tripId), context.prev);
      const handled = opts.onError?.(e, vars);
      if (!handled) toast.error(errorMessage(e));
    },
    onSuccess: (res, vars) => {
      const msg = typeof opts.success === 'function' ? opts.success(res, vars) : opts.success;
      if (msg) toast.success(msg);
      opts.onSuccess?.(res, vars);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: tripKey(tripId) }),
  });
}
