'use client';

import { Check, Copy, Crown, LogOut, MoreHorizontal, RefreshCw, Share2, Trash2, UserMinus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import { toast } from 'sonner';
import { mapsEnabled } from '@/components/map/maps-config';
import { PlaceSearch } from '@/components/map/place-search';
import { Avatar } from '@/components/trip/avatar';
import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Badge, Card, SectionTitle, Switch } from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/client/api';
import { CURRENCIES, MEMBER_COLORS } from '@/lib/constants';
import type { MemberDTO } from '@/lib/types';
import { cn } from '@/lib/utils';

export function GroupScreen() {
  const { isOrganizer } = useTrip();
  return (
    <div className="space-y-6">
      <InviteCard />
      <Members />
      <MyTripProfile />
      {isOrganizer ? <TripSettings /> : null}
      <DangerZone />
    </div>
  );
}

function InviteCard() {
  const { bundle, tripId, isOrganizer } = useTrip();
  const [copied, setCopied] = useState(false);
  const origin = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL ?? '');
  const link = `${origin}/unirse/${bundle.trip.inviteCode}`;

  const toggle = useTripMutation(
    (inviteEnabled: boolean) => api(`/api/trips/${tripId}`, { method: 'PATCH', body: { inviteEnabled } }),
    { success: (_r, on) => (on ? 'Invitación activada' : 'Invitación desactivada') },
  );
  const regenerate = useTripMutation(() => api(`/api/trips/${tripId}/invite`, { method: 'POST', body: {} }), {
    success: 'Código nuevo listo. El anterior dejó de funcionar.',
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('No se pudo copiar. Mantén presionado el link para copiarlo.');
    }
  };
  const share = async () => {
    const text = `¡Únete a "${bundle.trip.name}" para organizar el viaje! Código: ${bundle.trip.inviteCode}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: bundle.trip.name, text, url: link });
        return;
      } catch {
        // cancelado
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`, '_blank', 'noopener');
  };

  return (
    <section>
      <SectionTitle>Invitar</SectionTitle>
      <Card className="space-y-4">
        {bundle.trip.inviteEnabled ? (
          <>
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Código del viaje</p>
              <p className="mt-1 font-mono text-3xl font-bold tracking-[0.25em]">{bundle.trip.inviteCode}</p>
              <p className="mt-2 break-all text-xs text-muted-foreground">{link}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={copy}>
                {copied ? <Check /> : <Copy />} {copied ? 'Copiado' : 'Copiar link'}
              </Button>
              <Button onClick={share}>
                <Share2 /> Compartir
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">La invitación está desactivada: nadie nuevo puede unirse.</p>
        )}
        {isOrganizer ? (
          <div className="space-y-3 border-t pt-3">
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Invitación activa</span>
              <Switch checked={bundle.trip.inviteEnabled} onCheckedChange={(v) => toggle.mutate(v)} />
            </label>
            <Confirm
              title="¿Generar un código nuevo?"
              description="El link y el código actuales dejarán de funcionar. Quienes ya están en el viaje no se ven afectados."
              confirmLabel="Generar"
              danger={false}
              onConfirm={async () => {
                await regenerate.mutateAsync(undefined);
              }}
              trigger={
                <Button variant="ghost" size="sm" className="w-full">
                  <RefreshCw /> Generar código nuevo
                </Button>
              }
            />
          </div>
        ) : null}
      </Card>
    </section>
  );
}

function Members() {
  const { bundle, person, me, isOrganizer } = useTrip();
  const withRanges = new Set(bundle.availability.map((a) => a.userId));
  return (
    <section>
      <SectionTitle>Integrantes · {bundle.members.length}</SectionTitle>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {bundle.members.map((m) => {
          const p = person(m.userId);
          const hasDates = !!m.availabilityDoneAt || withRanges.has(m.userId);
          return (
            <li key={m.userId} className="flex items-center gap-3 px-3 py-3">
              <Avatar person={p} size={40} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate font-medium">
                  {m.name}
                  {m.userId === me.userId ? <span className="text-xs font-normal text-muted-foreground">(tú)</span> : null}
                  {m.role === 'organizer' ? (
                    <Badge tone="amber" className="px-1.5">
                      <Crown className="size-3" /> Organiza
                    </Badge>
                  ) : null}
                </p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{originText(m)}</p>
                <p className={cn('text-xs', hasDates ? 'text-muted-foreground' : 'text-amber-700')}>
                  {m.availabilityDoneAt ? '📅 Fechas listas' : hasDates ? '📅 Cargando fechas' : '📅 Aún sin fechas'}
                </p>
              </div>
              {isOrganizer && m.userId !== me.userId ? <MemberMenu member={m} /> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function originText(m: MemberDTO): string {
  const from = m.arriveFromLabel;
  const back = m.returnToLabel;
  if (!from && !back) return 'Sin ciudad de origen';
  if (from && back) return from === back ? `✈️ ${from}, ida y vuelta` : `✈️ Llega desde ${from} · vuelve a ${back}`;
  return from ? `✈️ Llega desde ${from}` : `✈️ Vuelve a ${back}`;
}

function MemberMenu({ member }: { member: MemberDTO }) {
  const { tripId } = useTrip();
  const [confirm, setConfirm] = useState(false);
  const role = useTripMutation(
    (r: 'organizer' | 'member') => api(`/api/trips/${tripId}/members/${member.userId}`, { method: 'PATCH', body: { role: r } }),
    { success: (_x, r) => (r === 'organizer' ? `${member.name} ahora organiza` : `${member.name} ya no organiza`) },
  );
  const remove = useTripMutation(() => api(`/api/trips/${tripId}/members/${member.userId}`, { method: 'DELETE' }), {
    success: `${member.name} salió del viaje`,
  });
  const item =
    'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-muted [&_svg]:size-4';
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button type="button" className="rounded-full p-2 text-muted-foreground hover:bg-muted" aria-label={`Opciones para ${member.name}`}>
            <MoreHorizontal className="size-5" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-52 rounded-xl border bg-card p-1 shadow-xl">
            {member.role === 'organizer' ? (
              <DropdownMenu.Item className={item} onSelect={() => role.mutate('member')}>
                <Crown /> Quitar rol de organizador
              </DropdownMenu.Item>
            ) : (
              <DropdownMenu.Item className={item} onSelect={() => role.mutate('organizer')}>
                <Crown /> Hacer organizador
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item className={cn(item, 'text-danger')} onSelect={() => setConfirm(true)}>
              <UserMinus /> Sacar del viaje
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <Confirm
        open={confirm}
        onOpenChange={setConfirm}
        title={`¿Sacar a ${member.name}?`}
        description="Se borran su disponibilidad, votos y deseos. Sus pins y comentarios se quedan para el grupo."
        confirmLabel="Sacar"
        onConfirm={async () => {
          await remove.mutateAsync(undefined);
        }}
      />
    </>
  );
}

function MyTripProfile() {
  const { tripId, me, bundle } = useTrip();
  const takenBy = new Map(bundle.members.filter((m) => m.userId !== me.userId).map((m) => [m.color, m.name]));
  const [emoji, setEmoji] = useState(me.avatarEmoji ?? '');
  const update = useTripMutation(
    (body: Record<string, unknown>) => api(`/api/trips/${tripId}/members/me`, { method: 'PATCH', body }),
    {
      success: 'Guardado',
      optimistic: (b, body) => ({ ...b, members: b.members.map((m) => (m.userId === b.me.userId ? { ...m, ...body } : m)) }),
    },
  );

  return (
    <section>
      <SectionTitle>Tú en este viaje</SectionTitle>
      <Card className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-medium">Tu color</p>
          <div className="grid grid-cols-6 gap-2">
            {MEMBER_COLORS.map((c) => {
              const taken = takenBy.get(c);
              const active = me.color === c;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={!!taken}
                  onClick={() => update.mutate({ color: c })}
                  aria-pressed={active}
                  aria-label={taken ? `Color de ${taken}` : 'Elegir este color'}
                  title={taken ? `Lo tiene ${taken}` : undefined}
                  className={cn(
                    'grid aspect-square place-items-center rounded-full transition',
                    taken && 'opacity-25',
                    active && 'ring-2 ring-offset-2',
                  )}
                  style={{ backgroundColor: c, ['--tw-ring-color' as string]: c }}
                >
                  {active ? <Check className="size-4 text-white" /> : null}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Se usa en tus pins, el calendario y el resto de la app.</p>
        </div>

        <Field label="Emoji como avatar (opcional)" htmlFor="emoji" hint="Si lo dejas vacío se usa tu foto de Google.">
          <div className="flex gap-2">
            <Input
              id="emoji"
              value={emoji}
              maxLength={8}
              onChange={(e) => setEmoji(e.target.value)}
              placeholder="🎒"
              className="w-24 text-center text-lg"
            />
            <Button variant="outline" onClick={() => update.mutate({ avatarEmoji: emoji.trim() || null })}>
              Guardar
            </Button>
          </div>
        </Field>

        <OriginField
          label="Llego desde"
          value={me.arriveFromLabel}
          onSave={(label, placeId) => update.mutate({ arriveFromLabel: label, arriveFromPlaceId: placeId })}
        />
        <OriginField
          label="Vuelvo a"
          value={me.returnToLabel}
          onSave={(label, placeId) => update.mutate({ returnToLabel: label, returnToPlaceId: placeId })}
        />
      </Card>
    </section>
  );
}

function OriginField({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string | null;
  onSave: (label: string | null, placeId: string | null) => void;
}) {
  const [editing, setEditing] = useState(!value);
  const [text, setText] = useState(value ?? '');
  return (
    <Field label={label}>
      {!editing && value ? (
        <div className="flex items-center gap-2">
          <p className="flex-1 rounded-xl border bg-muted/40 px-3.5 py-2.5 text-[15px]">{value}</p>
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            Cambiar
          </Button>
        </div>
      ) : mapsEnabled ? (
        <PlaceSearch
          mode="city"
          bias="none"
          placeholder="Busca tu ciudad…"
          onPick={(p) => {
            onSave(p.city ?? p.googleName ?? null, p.googlePlaceId);
            setEditing(false);
          }}
        />
      ) : (
        <div className="flex gap-2">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ej: Santiago" maxLength={80} />
          <Button
            variant="outline"
            onClick={() => {
              onSave(text.trim() || null, null);
              setEditing(false);
            }}
          >
            Guardar
          </Button>
        </div>
      )}
    </Field>
  );
}

function TripSettings() {
  const { bundle, tripId } = useTrip();
  const [name, setName] = useState(bundle.trip.name);
  const [description, setDescription] = useState(bundle.trip.description ?? '');
  const [currency, setCurrency] = useState(bundle.trip.baseCurrency);
  const save = useTripMutation(
    () =>
      api(`/api/trips/${tripId}`, {
        method: 'PATCH',
        body: { name: name.trim(), description: description.trim() || null, baseCurrency: currency },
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
        <Field label="Descripción" htmlFor="trip-desc">
          <Textarea id="trip-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
        </Field>
        <Field label="Moneda base (gastos, Fase 3)" htmlFor="trip-currency">
          <Select id="trip-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Button onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!name.trim()}>
          Guardar
        </Button>
      </Card>
    </section>
  );
}

function DangerZone() {
  const { tripId, me, isOrganizer, bundle } = useTrip();
  const router = useRouter();
  const organizers = bundle.members.filter((m) => m.role === 'organizer').length;
  const onlyOne = bundle.members.length === 1;

  const leave = async () => {
    try {
      await api(`/api/trips/${tripId}/members/${me.userId}`, { method: 'DELETE' });
      toast.success('Saliste del viaje');
      router.push('/viajes');
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const remove = async () => {
    try {
      await api(`/api/trips/${tripId}`, { method: 'DELETE' });
      toast.success('Viaje eliminado');
      router.push('/viajes');
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <section>
      <SectionTitle>Zona de cuidado</SectionTitle>
      <Card className="space-y-2">
        {!onlyOne ? (
          <Confirm
            title="¿Salir del viaje?"
            description={
              isOrganizer && organizers <= 1
                ? 'Eres la única persona que organiza: antes nombra a otra persona organizadora.'
                : 'Se borran tu disponibilidad, tus votos y tus deseos. Tus pins y comentarios se quedan.'
            }
            confirmLabel="Salir"
            onConfirm={leave}
            trigger={
              <Button variant="ghost" className="w-full justify-start text-danger">
                <LogOut /> Salir del viaje
              </Button>
            }
          />
        ) : null}
        {isOrganizer ? (
          <Confirm
            title={`¿Eliminar "${bundle.trip.name}"?`}
            description="Se borra todo: fechas, pins, votos, comentarios y deseos de todo el grupo. No se puede deshacer."
            confirmLabel="Eliminar viaje"
            onConfirm={remove}
            trigger={
              <Button variant="ghost" className="w-full justify-start text-danger">
                <Trash2 /> Eliminar viaje
              </Button>
            }
          />
        ) : null}
      </Card>
    </section>
  );
}
