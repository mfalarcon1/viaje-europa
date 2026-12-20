'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink, MapPin } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PhotoInput } from '@/components/shared/photo-input';
import { tripKey, useTrip } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { findCityByName, nearestCity } from '@/domain/places/address';
import { ApiError, api, errorMessage } from '@/lib/client/api';
import { PLACE_CATEGORIES, PLACE_CATEGORY_KEYS, type PlaceCategory } from '@/lib/constants';
import { yearBounds } from '@/lib/dates';
import type { PlaceDTO } from '@/lib/types';
import { googleMapsUrl } from '@/lib/utils';
import { usePlacesLibrary } from './maps-config';
import { categoryFromTypes, resolveCity, type PickedPlace } from './place-utils';

const NEW_CITY = '__new__';

export type PlaceFormState =
  | { mode: 'create'; kind: 'city' | 'place'; picked: PickedPlace | null; wishId?: string | null; initialTitle?: string }
  | { mode: 'edit'; place: PlaceDTO };

export function PlaceFormSheet({
  state,
  onClose,
  onSaved,
  onDuplicate,
}: {
  state: PlaceFormState | null;
  onClose: () => void;
  onSaved: (placeId: string) => void;
  onDuplicate: (placeId: string) => void;
}) {
  const kind = state ? (state.mode === 'edit' ? state.place.kind : state.kind) : 'place';
  const title = !state
    ? ''
    : state.mode === 'edit'
      ? kind === 'city'
        ? 'Editar ciudad'
        : 'Editar lugar'
      : kind === 'city'
        ? 'Agregar ciudad'
        : 'Agregar lugar';
  return (
    <Sheet open={!!state} onOpenChange={(o) => !o && onClose()}>
      {state ? (
        <SheetContent title={title}>
          <PlaceForm
            key={state.mode === 'edit' ? state.place.id : `${state.picked?.googlePlaceId ?? state.picked?.lat ?? 'manual'}`}
            state={state}
            onClose={onClose}
            onSaved={onSaved}
            onDuplicate={onDuplicate}
          />
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

function PlaceForm({
  state,
  onClose,
  onSaved,
  onDuplicate,
}: {
  state: PlaceFormState;
  onClose: () => void;
  onSaved: (placeId: string) => void;
  onDuplicate: (placeId: string) => void;
}) {
  const { tripId, cities, bundle } = useTrip();
  const qc = useQueryClient();
  const placesLib = usePlacesLibrary();
  const isEdit = state.mode === 'edit';
  const existing = isEdit ? state.place : null;
  const kind = isEdit ? state.place.kind : state.kind;
  const picked = isEdit ? null : state.picked;
  const { start: minDate, end: maxDate } = yearBounds(bundle.trip.year);

  const detectedCity =
    !isEdit && kind === 'place' && picked?.city ? findCityByName(cities, picked.city, picked.countryCode) : null;
  const near = !isEdit && kind === 'place' && picked && !detectedCity ? nearestCity(cities, picked) : null;

  const [title, setTitle] = useState(
    isEdit
      ? existing!.title
      : (state.initialTitle ?? (kind === 'city' ? (picked?.city ?? picked?.googleName ?? '') : '')),
  );
  const [category, setCategory] = useState<PlaceCategory>(
    isEdit ? (existing!.category ?? 'attraction') : picked ? categoryFromTypes(picked.types) : 'attraction',
  );
  const [cityChoice, setCityChoice] = useState<string>(
    isEdit ? (existing!.cityId ?? '') : (detectedCity?.id ?? near?.id ?? (picked?.city ? NEW_CITY : '')),
  );
  const [note, setNote] = useState(existing?.note ?? '');
  const [url, setUrl] = useState(existing?.url ?? '');
  const [photoUrl, setPhotoUrl] = useState<string | null>(existing?.photoUrl ?? null);
  const [eventStart, setEventStart] = useState(existing?.eventStart ?? '');
  const [eventEnd, setEventEnd] = useState(existing?.eventEnd ?? '');
  const [saving, setSaving] = useState(false);

  const isEvent = kind === 'place' && category === 'event';

  async function save() {
    if (!title.trim()) {
      toast.error('Escribe un título.');
      return;
    }
    if (url.trim() && !/^https?:\/\//i.test(url.trim())) {
      toast.error('El link debe empezar con http:// o https://');
      return;
    }
    setSaving(true);
    try {
      const common = {
        title: title.trim(),
        note: note.trim() || null,
        url: url.trim() || null,
        photoUrl,
      };
      const eventFields = {
        eventStart: isEvent ? eventStart || null : null,
        eventEnd: isEvent && eventStart ? eventEnd || null : null,
      };
      let savedId: string;
      if (isEdit) {
        await api(`/api/trips/${tripId}/places/${existing!.id}`, {
          method: 'PATCH',
          body: kind === 'place' ? { ...common, category, cityId: cityChoice || null, ...eventFields } : common,
        });
        savedId = existing!.id;
        toast.success('Cambios guardados');
      } else {
        const cityPayload: Record<string, unknown> = {};
        if (kind === 'place') {
          if (cityChoice === NEW_CITY && picked?.city) {
            const resolved = placesLib
              ? await resolveCity(placesLib, picked.city, picked.countryName, picked.countryCode)
              : null;
            if (resolved) cityPayload.newCity = resolved;
            else toast.message('No encontramos la ciudad; el lugar queda sin ciudad (puedes asignarla después).');
          } else if (cityChoice) {
            cityPayload.cityId = cityChoice;
          }
        }
        const res = await api<{ id: string }>(`/api/trips/${tripId}/places`, {
          body: {
            kind,
            category: kind === 'place' ? category : null,
            ...common,
            googlePlaceId: picked?.googlePlaceId ?? null,
            lat: picked?.lat ?? null,
            lng: picked?.lng ?? null,
            countryCode: picked?.countryCode ?? null,
            ...cityPayload,
            ...eventFields,
            wishId: state.wishId ?? null,
          },
        });
        savedId = res.id;
        toast.success(kind === 'city' ? 'Ciudad agregada' : 'Lugar agregado');
      }
      await qc.invalidateQueries({ queryKey: tripKey(tripId) });
      onClose();
      onSaved(savedId);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && typeof e.data?.placeId === 'string') {
        toast.info('Ese lugar ya estaba en el mapa.');
        onClose();
        onDuplicate(e.data.placeId);
      } else {
        toast.error(errorMessage(e));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {picked ? (
        <div className="rounded-xl border bg-muted/50 p-3 text-sm">
          {picked.googleName ? (
            <>
              <p className="font-medium">{picked.googleName}</p>
              {picked.address ? <p className="mt-0.5 text-xs text-muted-foreground">{picked.address}</p> : null}
              <p className="mt-1.5 text-[11px] font-medium text-muted-foreground">Datos de Google Maps</p>
            </>
          ) : (
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="size-4" /> Punto elegido en el mapa ({picked.lat.toFixed(4)}, {picked.lng.toFixed(4)})
            </p>
          )}
        </div>
      ) : null}
      {existing?.googlePlaceId ? (
        <a
          href={googleMapsUrl({ lat: existing.lat, lng: existing.lng, placeId: existing.googlePlaceId, title: existing.title })}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
        >
          Ver en Google Maps <ExternalLink className="size-3.5" />
        </a>
      ) : null}

      <Field
        label={kind === 'city' ? 'Nombre de la ciudad' : 'Título'}
        htmlFor="place-title"
        hint={
          kind === 'place' && !isEdit && picked?.googleName
            ? 'Escríbelo como quieran verlo en el grupo. Por los términos de Google no guardamos su nombre oficial.'
            : undefined
        }
      >
        <Input
          id="place-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder={kind === 'city' ? 'Ej: Lisboa' : 'Ej: la pastelería de los pastéis de nata'}
          autoFocus={!title}
          required
        />
      </Field>

      {kind === 'place' ? (
        <>
          <Field label="Categoría" htmlFor="place-category">
            <Select id="place-category" value={category} onChange={(e) => setCategory(e.target.value as PlaceCategory)}>
              {PLACE_CATEGORY_KEYS.map((k) => (
                <option key={k} value={k}>
                  {PLACE_CATEGORIES[k].emoji} {PLACE_CATEGORIES[k].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Ciudad"
            htmlFor="place-city"
            hint={
              cityChoice === NEW_CITY
                ? `Se agregará ${picked?.city} como ciudad nueva del viaje.`
                : detectedCity && cityChoice === detectedCity.id
                  ? 'Asignada automáticamente.'
                  : undefined
            }
          >
            <Select id="place-city" value={cityChoice} onChange={(e) => setCityChoice(e.target.value)}>
              {picked?.city && !detectedCity ? <option value={NEW_CITY}>{picked.city} (nueva ciudad)</option> : null}
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
              <option value="">Sin ciudad</option>
            </Select>
          </Field>
          {isEvent ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Desde" htmlFor="event-start">
                <Input
                  id="event-start"
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={eventStart}
                  onChange={(e) => setEventStart(e.target.value)}
                />
              </Field>
              <Field label="Hasta" htmlFor="event-end">
                <Input
                  id="event-end"
                  type="date"
                  min={eventStart || minDate}
                  max={maxDate}
                  value={eventEnd}
                  disabled={!eventStart}
                  onChange={(e) => setEventEnd(e.target.value)}
                />
              </Field>
              <p className="col-span-2 -mt-1 text-xs text-muted-foreground">
                Los eventos con fecha aparecen también en el calendario del grupo.
              </p>
            </div>
          ) : null}
        </>
      ) : null}

      <Field label="Nota" htmlFor="place-note">
        <Textarea
          id="place-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={2000}
          placeholder="Por qué vale la pena, horarios, tips…"
        />
      </Field>
      <Field label="Link" htmlFor="place-url">
        <Input
          id="place-url"
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
        />
      </Field>
      <Field label="Foto">
        <PhotoInput value={photoUrl} onChange={setPhotoUrl} />
      </Field>

      <Button type="submit" className="w-full" size="lg" loading={saving}>
        {isEdit ? 'Guardar cambios' : kind === 'city' ? 'Agregar ciudad' : 'Agregar al mapa'}
      </Button>
    </form>
  );
}
