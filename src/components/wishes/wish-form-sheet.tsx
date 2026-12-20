'use client';

import { useState } from 'react';
import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Segmented } from '@/components/ui/misc';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { api } from '@/lib/client/api';
import { WISH_KIND_KEYS, WISH_KINDS, WISH_PRIORITIES, WISH_PRIORITY_KEYS, type WishKind, type WishPriority } from '@/lib/constants';
import type { WishDTO } from '@/lib/types';

export type WishFormState = { mode: 'create' } | { mode: 'edit'; wish: WishDTO };

export function WishFormSheet({ state, onClose }: { state: WishFormState | null; onClose: () => void }) {
  return (
    <Sheet open={!!state} onOpenChange={(o) => !o && onClose()}>
      {state ? (
        <SheetContent title={state.mode === 'create' ? 'Nuevo deseo' : 'Editar deseo'} description="Tu wishlist la ve todo el grupo.">
          <WishForm key={state.mode === 'edit' ? state.wish.id : 'new'} state={state} onClose={onClose} />
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

function WishForm({ state, onClose }: { state: WishFormState; onClose: () => void }) {
  const { tripId, cities, bundle, placesById } = useTrip();
  const w = state.mode === 'edit' ? state.wish : null;
  const [title, setTitle] = useState(w?.title ?? '');
  const [kind, setKind] = useState<WishKind>(w?.kind ?? 'experience');
  const [priority, setPriority] = useState<WishPriority>(w?.priority ?? 'would_like');
  const [note, setNote] = useState(w?.note ?? '');
  const [placeId, setPlaceId] = useState(w?.placeId ?? '');

  const save = useTripMutation(
    () =>
      w
        ? api(`/api/trips/${tripId}/wishes/${w.id}`, {
            method: 'PATCH',
            body: { title: title.trim(), kind, priority, note: note.trim() || null, placeId: placeId || null },
          })
        : api(`/api/trips/${tripId}/wishes`, {
            body: { title: title.trim(), kind, priority, note: note.trim() || null, placeId: placeId || null },
          }),
    { success: w ? 'Deseo actualizado' : 'Deseo agregado', onSuccess: onClose },
  );

  const spots = bundle.places.filter((p) => p.kind === 'place').sort((a, b) => a.title.localeCompare(b.title, 'es'));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) save.mutate(undefined);
      }}
    >
      <Field label="¿Qué te gustaría?" htmlFor="wish-title">
        <Input
          id="wish-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder="Ej: ver la aurora boreal, Praga, un partido en el Bernabéu…"
          autoFocus={!w}
          required
        />
      </Field>
      <Field label="Prioridad">
        <Segmented
          value={priority}
          onChange={setPriority}
          size="sm"
          options={WISH_PRIORITY_KEYS.map((k) => ({ value: k, label: `${WISH_PRIORITIES[k].emoji} ${WISH_PRIORITIES[k].label}` }))}
        />
      </Field>
      <Field label="Tipo" htmlFor="wish-kind">
        <Select id="wish-kind" value={kind} onChange={(e) => setKind(e.target.value as WishKind)}>
          {WISH_KIND_KEYS.map((k) => (
            <option key={k} value={k}>
              {WISH_KINDS[k]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Vincular a un pin del mapa (opcional)" htmlFor="wish-place" hint="Así suma en el ranking de ciudades.">
        <Select id="wish-place" value={placeId} onChange={(e) => setPlaceId(e.target.value)}>
          <option value="">Sin vincular</option>
          {cities.length ? (
            <optgroup label="Ciudades">
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </optgroup>
          ) : null}
          {spots.length ? (
            <optgroup label="Lugares">
              {spots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                  {p.cityId && placesById.get(p.cityId) ? ` · ${placesById.get(p.cityId)!.title}` : ''}
                </option>
              ))}
            </optgroup>
          ) : null}
        </Select>
      </Field>
      <Field label="Nota (opcional)" htmlFor="wish-note">
        <Textarea id="wish-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
      </Field>
      <Button type="submit" className="w-full" size="lg" loading={save.isPending} disabled={!title.trim()}>
        {w ? 'Guardar' : 'Agregar a mi wishlist'}
      </Button>
    </form>
  );
}
