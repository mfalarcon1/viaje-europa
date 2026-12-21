'use client';

import { Crown, UserMinus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { SignOutButton } from '@/components/auth/auth-buttons';
import { Avatar } from '@/components/trip/avatar';
import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Badge, Card, SectionTitle } from '@/components/ui/misc';
import { api } from '@/lib/client/api';
import { formatRangeDMY, rangeLength, yearBounds } from '@/lib/dates';
import type { MemberDTO } from '@/lib/types';
import { cn, plural } from '@/lib/utils';
import { InviteCard } from './invite-card';

/** Quiénes están y si ya marcaron días. Quien organiza además invita, saca gente y ajusta el viaje. */
export function GroupScreen() {
  const { isOrganizer } = useTrip();
  return (
    <div className="space-y-6">
      <Members />
      {isOrganizer ? <InviteCard manage /> : null}
      {isOrganizer ? <TripSettings /> : null}
      <Account />
    </div>
  );
}

function Members() {
  const { bundle, person, me, isOrganizer } = useTrip();
  const daysByUser = new Map<string, number>();
  for (const a of bundle.availability) {
    daysByUser.set(a.userId, (daysByUser.get(a.userId) ?? 0) + rangeLength(a.startDate, a.endDate));
  }
  return (
    <section>
      <SectionTitle>Grupo · {plural(bundle.members.length, 'persona')}</SectionTitle>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {bundle.members.map((m) => {
          const days = daysByUser.get(m.userId) ?? 0;
          return (
            <li key={m.userId} className="flex items-center gap-3 px-3 py-3">
              <Avatar person={person(m.userId)} size={40} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-medium">
                  <span className="truncate">{m.name}</span>
                  {m.userId === me.userId ? <span className="shrink-0 text-xs font-normal text-muted-foreground">(tú)</span> : null}
                  {m.role === 'organizer' ? (
                    <Badge tone="amber" className="shrink-0 px-1.5">
                      <Crown className="size-3" /> Organiza
                    </Badge>
                  ) : null}
                </p>
                <p className={cn('text-xs', days ? 'text-muted-foreground' : 'text-amber-700')}>
                  📅 {days ? plural(days, 'día marcado', 'días marcados') : 'Aún sin días marcados'}
                </p>
              </div>
              {isOrganizer && m.role !== 'organizer' ? <RemoveMember member={m} /> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function RemoveMember({ member }: { member: MemberDTO }) {
  const { tripId } = useTrip();
  const remove = useTripMutation(() => api(`/api/trips/${tripId}/members/${member.userId}`, { method: 'DELETE' }), {
    success: `${member.name} salió del viaje`,
    optimistic: (b) => ({
      ...b,
      members: b.members.filter((m) => m.userId !== member.userId),
      availability: b.availability.filter((a) => a.userId !== member.userId),
    }),
  });
  return (
    <Confirm
      title={`¿Sacar a ${member.name}?`}
      description="Se borran sus días marcados, votos y deseos. Sus lugares, comentarios y lo que fijó en el calendario se quedan para el grupo."
      confirmLabel="Sacar"
      onConfirm={async () => {
        await remove.mutateAsync(undefined);
      }}
      trigger={
        <button type="button" className="rounded-full p-2 text-muted-foreground hover:bg-muted" aria-label={`Sacar a ${member.name} del viaje`}>
          <UserMinus className="size-5" />
        </button>
      }
    />
  );
}

function TripSettings() {
  const { bundle, tripId } = useTrip();
  const { start: yearStart, end: yearEnd } = yearBounds(bundle.trip.year);
  const [name, setName] = useState(bundle.trip.name);
  const [description, setDescription] = useState(bundle.trip.description ?? '');
  const [startDate, setStartDate] = useState(bundle.trip.startDate ?? '');
  const [endDate, setEndDate] = useState(bundle.trip.endDate ?? '');

  const periodError =
    !startDate !== !endDate
      ? 'Completa las dos fechas o deja las dos vacías.'
      : startDate && (startDate < yearStart || endDate > yearEnd)
        ? `El período debe estar dentro de ${bundle.trip.year}.`
        : startDate && endDate < startDate
          ? 'El período termina antes de empezar.'
          : null;

  const save = useTripMutation(
    () =>
      api(`/api/trips/${tripId}`, {
        method: 'PATCH',
        body: {
          name: name.trim(),
          description: description.trim() || null,
          startDate: startDate || null,
          endDate: endDate || null,
        },
      }),
    { success: 'Viaje actualizado' },
  );

  return (
    <section>
      <SectionTitle>Ajustes del viaje</SectionTitle>
      <Card className="space-y-4">
        <Field label="Nombre" htmlFor="trip-name">
          <Input id="trip-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </Field>
        <Field label="Descripción (opcional)" htmlFor="trip-desc">
          <Textarea id="trip-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium">Período del viaje</p>
          <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
            Los meses que muestra el calendario. Sin período se muestra todo {bundle.trip.year}.
            {bundle.trip.startDate && bundle.trip.endDate ? ` Hoy: ${formatRangeDMY(bundle.trip.startDate, bundle.trip.endDate)}.` : ''}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde" htmlFor="trip-start">
              <Input
                id="trip-start"
                type="date"
                min={yearStart}
                max={yearEnd}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </Field>
            <Field label="Hasta" htmlFor="trip-end">
              <Input
                id="trip-end"
                type="date"
                min={startDate || yearStart}
                max={yearEnd}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </Field>
          </div>
          {startDate || endDate ? (
            <button
              type="button"
              className="mt-2 text-xs text-muted-foreground underline underline-offset-2"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
            >
              Quitar período
            </button>
          ) : null}
          {periodError ? <p className="mt-2 text-xs text-danger">{periodError}</p> : null}
        </div>
        <Button onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!name.trim() || !!periodError}>
          Guardar
        </Button>
      </Card>
    </section>
  );
}

function Account() {
  const { me } = useTrip();
  return (
    <section>
      <SectionTitle>Tu cuenta</SectionTitle>
      <Card className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Entraste como <span className="font-medium text-foreground">{me.name}</span> con tu cuenta de Google.
        </p>
        <SignOutButton />
      </Card>
      <p className="mt-4 flex justify-center gap-4 text-xs text-muted-foreground">
        <Link href="/terminos" className="hover:underline">
          Términos
        </Link>
        <Link href="/privacidad" className="hover:underline">
          Privacidad
        </Link>
      </p>
    </section>
  );
}
