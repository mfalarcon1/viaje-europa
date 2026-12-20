'use client';

import { MapPin, MapPinPlus, MessageCircle, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { DropdownMenu } from 'radix-ui';
import { useMemo, useState } from 'react';
import { Comments } from '@/components/shared/comments';
import { Avatar, AvatarStack } from '@/components/trip/avatar';
import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Badge, Card, EmptyState, Segmented } from '@/components/ui/misc';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { groupCoincidences, PIN_WEIGHT, PRIORITY_WEIGHT, rankCities, VOTE_WEIGHT } from '@/domain/wishes/ranking';
import { api } from '@/lib/client/api';
import { WISH_KINDS, WISH_PRIORITIES, WISH_PRIORITY_KEYS } from '@/lib/constants';
import type { WishDTO } from '@/lib/types';
import { cn } from '@/lib/utils';
import { WishFormSheet, type WishFormState } from './wish-form-sheet';

export function WishesScreen() {
  const [tab, setTab] = useState<'mine' | 'group' | 'ranking'>('mine');
  const [form, setForm] = useState<WishFormState | null>(null);
  const [commentsFor, setCommentsFor] = useState<WishDTO | null>(null);
  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <Segmented
          className="flex-1"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'mine', label: 'Míos' },
            { value: 'group', label: 'Del grupo' },
            { value: 'ranking', label: 'Ranking' },
          ]}
        />
      </div>
      {tab === 'mine' ? <MyWishes onNew={() => setForm({ mode: 'create' })} onEdit={(wish) => setForm({ mode: 'edit', wish })} onComments={setCommentsFor} /> : null}
      {tab === 'group' ? <GroupWishes onComments={setCommentsFor} /> : null}
      {tab === 'ranking' ? <WishRanking /> : null}
      <WishFormSheet state={form} onClose={() => setForm(null)} />
      <WishCommentsSheet wish={commentsFor} onClose={() => setCommentsFor(null)} />
    </div>
  );
}

function MyWishes({
  onNew,
  onEdit,
  onComments,
}: {
  onNew: () => void;
  onEdit: (w: WishDTO) => void;
  onComments: (w: WishDTO) => void;
}) {
  const { bundle, me } = useTrip();
  const mine = bundle.wishes.filter((w) => w.userId === me.userId);
  return (
    <div className="space-y-5">
      <Button className="w-full" size="lg" onClick={onNew}>
        <Plus /> Nuevo deseo
      </Button>
      {mine.length === 0 ? (
        <EmptyState icon="✨" title="Tu wishlist está vacía">
          Ciudades, lugares, actividades o experiencias que te gustaría vivir. Marca qué es imprescindible y qué es “si se da”.
        </EmptyState>
      ) : (
        WISH_PRIORITY_KEYS.map((prio) => {
          const items = mine.filter((w) => w.priority === prio);
          if (!items.length) return null;
          return (
            <section key={prio}>
              <h2 className="mb-2 text-[15px] font-semibold">
                {WISH_PRIORITIES[prio].emoji} {WISH_PRIORITIES[prio].label}
              </h2>
              <ul className="space-y-2">
                {items.map((w) => (
                  <WishCard key={w.id} wish={w} own onEdit={() => onEdit(w)} onComments={() => onComments(w)} />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

function GroupWishes({ onComments }: { onComments: (w: WishDTO) => void }) {
  const { bundle, me, person } = useTrip();
  const members = [...bundle.members].sort((a, b) => (a.userId === me.userId ? 1 : b.userId === me.userId ? -1 : 0));
  if (bundle.wishes.length === 0) {
    return (
      <EmptyState icon="✨" title="Nadie ha agregado deseos aún">
        Cuando alguien agregue algo a su wishlist aparecerá aquí, y podrás marcar “yo también”.
      </EmptyState>
    );
  }
  return (
    <div className="space-y-6">
      {members.map((m) => {
        const items = bundle.wishes
          .filter((w) => w.userId === m.userId)
          .sort((a, b) => WISH_PRIORITY_KEYS.indexOf(a.priority) - WISH_PRIORITY_KEYS.indexOf(b.priority));
        return (
          <section key={m.userId}>
            <div className="mb-2 flex items-center gap-2">
              <Avatar person={person(m.userId)} size={28} />
              <h2 className="flex-1 text-[15px] font-semibold">
                {m.userId === me.userId ? 'Tú' : m.name}
                <span className="font-normal text-muted-foreground"> · {items.length}</span>
              </h2>
            </div>
            {items.length ? (
              <ul className="space-y-2">
                {items.map((w) => (
                  <WishCard key={w.id} wish={w} own={w.userId === me.userId} onComments={() => onComments(w)} />
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed px-3 py-3 text-sm text-muted-foreground">Sin deseos todavía.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

function WishCard({
  wish,
  own,
  onEdit,
  onComments,
}: {
  wish: WishDTO;
  own: boolean;
  onEdit?: () => void;
  onComments: () => void;
}) {
  const { tripId, placesById, plusOnesByWish, commentsByWish, person, bundle, canModify } = useTrip();
  const place = wish.placeId ? placesById.get(wish.placeId) : null;
  const plusOnes = plusOnesByWish.get(wish.id) ?? [];
  const meToo = plusOnes.includes(bundle.me.userId);
  const comments = commentsByWish.get(wish.id)?.length ?? 0;
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggle = useTripMutation(
    (on: boolean) => api(`/api/trips/${tripId}/wishes/${wish.id}/plus-one`, { body: { on } }),
    {
      optimistic: (b, on) => ({
        ...b,
        plusOnes: on
          ? [...b.plusOnes, { wishId: wish.id, userId: b.me.userId }]
          : b.plusOnes.filter((p) => !(p.wishId === wish.id && p.userId === b.me.userId)),
      }),
    },
  );
  const remove = useTripMutation(() => api(`/api/trips/${tripId}/wishes/${wish.id}`, { method: 'DELETE' }), {
    success: 'Deseo borrado',
    optimistic: (b) => ({ ...b, wishes: b.wishes.filter((w) => w.id !== wish.id) }),
  });

  return (
    <li>
      <Card className="space-y-2.5 p-3.5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="break-words font-medium leading-snug">{wish.title}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge tone={wish.priority === 'must' ? 'red' : wish.priority === 'would_like' ? 'amber' : 'muted'}>
                {WISH_PRIORITIES[wish.priority].label}
              </Badge>
              <Badge>{WISH_KINDS[wish.kind]}</Badge>
              {place ? (
                <Link href={`/v/${tripId}/mapa?pin=${place.id}`} className="inline-flex">
                  <Badge tone="blue">
                    <MapPin className="size-3" /> {place.title}
                  </Badge>
                </Link>
              ) : null}
            </div>
          </div>
          {own || canModify(wish.userId) ? (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button type="button" className="-mr-1 rounded-full p-1.5 text-muted-foreground hover:bg-muted" aria-label="Opciones del deseo">
                  <MoreHorizontal className="size-5" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={4}
                  className="z-50 min-w-52 rounded-xl border bg-card p-1 shadow-xl data-[state=open]:animate-pop-in"
                >
                  {own && onEdit ? (
                    <MenuItem onSelect={onEdit} icon={<Pencil />}>
                      Editar
                    </MenuItem>
                  ) : null}
                  {own && !place ? (
                    <MenuItem asLink href={`/v/${tripId}/mapa?nuevo=1&deseo=${wish.id}`} icon={<MapPinPlus />}>
                      Convertir en pin del mapa
                    </MenuItem>
                  ) : null}
                  <DropdownMenu.Item
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-danger outline-none hover:bg-muted data-[highlighted]:bg-muted [&_svg]:size-4"
                    onSelect={() => setConfirmDelete(true)}
                  >
                    <Trash2 /> Borrar
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : null}
          <Confirm
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            title="¿Borrar este deseo?"
            description="También se borran sus “yo también” y comentarios."
            confirmLabel="Borrar"
            onConfirm={async () => {
              await remove.mutateAsync(undefined);
            }}
          />
        </div>
        {wish.note ? <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{wish.note}</p> : null}
        <div className="flex items-center gap-2">
          {!own ? (
            <Button
              size="sm"
              variant={meToo ? 'default' : 'outline'}
              aria-pressed={meToo}
              onClick={() => toggle.mutate(!meToo)}
            >
              {meToo ? '🙌 Yo también' : '🙋 Yo también'}
            </Button>
          ) : null}
          {plusOnes.length ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <AvatarStack people={plusOnes.map(person)} size={22} />
              {own ? `${plusOnes.length} también ${plusOnes.length === 1 ? 'quiere' : 'quieren'}` : null}
            </span>
          ) : null}
          <div className="flex-1" />
          <button
            type="button"
            onClick={onComments}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
            aria-label={`Comentarios (${comments})`}
          >
            <MessageCircle className="size-4" /> {comments || ''}
          </button>
        </div>
      </Card>
    </li>
  );
}

function MenuItem({
  children,
  icon,
  onSelect,
  asLink,
  href,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  onSelect?: () => void;
  asLink?: boolean;
  href?: string;
}) {
  const cls =
    'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm outline-none hover:bg-muted data-[highlighted]:bg-muted [&_svg]:size-4';
  if (asLink && href) {
    return (
      <DropdownMenu.Item asChild>
        <Link href={href} className={cls}>
          {icon}
          {children}
        </Link>
      </DropdownMenu.Item>
    );
  }
  return (
    <DropdownMenu.Item className={cls} onSelect={onSelect}>
      {icon}
      {children}
    </DropdownMenu.Item>
  );
}

function WishCommentsSheet({ wish, onClose }: { wish: WishDTO | null; onClose: () => void }) {
  const { person } = useTrip();
  return (
    <Sheet open={!!wish} onOpenChange={(o) => !o && onClose()}>
      {wish ? (
        <SheetContent title={wish.title} description={`Deseo de ${person(wish.userId).name}`}>
          {wish.note ? <p className="mb-4 whitespace-pre-wrap text-sm text-muted-foreground">{wish.note}</p> : null}
          <Comments target={{ wishId: wish.id }} />
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

function WishRanking() {
  const { bundle, plusOnesByWish, person, tripId } = useTrip();
  const ranking = useMemo(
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
      ),
    [bundle.places, bundle.votes, bundle.wishes, plusOnesByWish],
  );
  const coincidences = useMemo(
    () =>
      groupCoincidences(
        bundle.wishes.map((w) => ({ id: w.id, userId: w.userId, title: w.title, placeId: w.placeId, priority: w.priority, plusOnes: 0 })),
        plusOnesByWish,
      ),
    [bundle.wishes, plusOnesByWish],
  );
  const max = Math.max(1, ...ranking.map((r) => r.total));

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 text-[15px] font-semibold">Ciudades con más interés</h2>
        {ranking.length === 0 ? (
          <EmptyState icon="🏙️" title="Aún no hay ciudades en el mapa">
            Agrega ciudades en el mapa y vincula tus deseos para ver el ranking.
          </EmptyState>
        ) : (
          <ol className="space-y-2">
            {ranking.map((c, i) => (
              <li key={c.cityId}>
                <Link href={`/v/${tripId}/mapa?pin=${c.cityId}`} className="block">
                  <Card className="space-y-2 p-3 hover:bg-muted/30">
                    <div className="flex items-center gap-3">
                      <span className="w-5 text-center text-sm font-semibold text-muted-foreground">{i + 1}</span>
                      <span className="flex-1 font-medium">{c.title}</span>
                      <span className="text-sm font-semibold tabular-nums">{formatPoints(c.total)} pts</span>
                    </div>
                    <div className="ml-8 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(c.total / max) * 100}%` }} />
                    </div>
                    <p className="ml-8 text-xs text-muted-foreground">
                      Deseos {formatPoints(c.wishPoints)} · votos {formatPoints(c.votePoints)} · pins {formatPoints(c.pinPoints)}
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ol>
        )}
        <details className="mt-3 rounded-xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">¿Cómo se calcula?</summary>
          Cada deseo vinculado a la ciudad (o a un lugar de ella) suma según prioridad: imprescindible {PRIORITY_WEIGHT.must}, me
          gustaría {PRIORITY_WEIGHT.would_like}, si se da {PRIORITY_WEIGHT.if_possible}, multiplicado por 1 + los “yo también”. Cada
          voto suma (imperdible {VOTE_WEIGHT.must}, me gusta {VOTE_WEIGHT.like}) y cada lugar en el mapa {PIN_WEIGHT}.
        </details>
      </section>

      <section>
        <h2 className="mb-2 text-[15px] font-semibold">Coincidencias</h2>
        {coincidences.length === 0 ? (
          <p className="rounded-2xl border border-dashed px-3 py-3 text-sm text-muted-foreground">
            Cuando dos o más personas quieran lo mismo (mismo pin o mismo deseo, o con “yo también”) aparecerá aquí.
          </p>
        ) : (
          <ul className="space-y-2">
            {coincidences.map((g) => (
              <li key={g.key}>
                <Card className="flex items-center gap-3 p-3">
                  <AvatarStack people={g.userIds.map(person)} size={26} />
                  <span className={cn('min-w-0 flex-1 truncate font-medium')}>{g.label}</span>
                  <Badge tone="green">{g.userIds.length} personas</Badge>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function formatPoints(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
}
