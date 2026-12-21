'use client';

import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTrip } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Field, Input, Select } from '@/components/ui/field';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { formatDMY, formatRangeDMY, rangeLength, type ISODate } from '@/lib/dates';
import type { PlanItemDTO, PlanKind } from '@/lib/types';
import { cn, normalizeText, plural } from '@/lib/utils';
import { usePlanMutations, type PlanInput } from './plan-mutations';

/** Qué abre la hoja: crear (con valores iniciales) o editar un ítem existente. */
export type PlanFormState =
  | {
      mode: 'create';
      kind: PlanKind;
      startDate: ISODate;
      endDate?: ISODate;
      title?: string;
      placeId?: string | null;
      /** Día al que volver después de guardar (si se abrió desde un día). */
      returnTo?: ISODate | null;
    }
  | { mode: 'edit'; item: PlanItemDTO; returnTo?: ISODate | null };

export interface PlanFormResult {
  returnTo: ISODate | null;
  /** Fecha de inicio de lo guardado (null si se quitó). */
  date: ISODate | null;
}

export function PlanItemSheet({
  state,
  onClose,
  onDone,
}: {
  state: PlanFormState | null;
  onClose: () => void;
  /** Después de guardar o quitar: el día al que volver (si se abrió desde uno) y la fecha guardada. */
  onDone: (result: PlanFormResult) => void;
}) {
  const kind = state ? (state.mode === 'edit' ? state.item.kind : state.kind) : 'destination';
  const title = !state
    ? ''
    : state.mode === 'edit'
      ? kind === 'destination'
        ? 'Editar destino'
        : 'Editar actividad'
      : kind === 'destination'
        ? 'Fijar destino'
        : 'Agregar actividad';
  return (
    <Sheet open={!!state} onOpenChange={(o) => !o && onClose()}>
      {state ? (
        <SheetContent
          title={title}
          description={kind === 'destination' ? 'A qué ciudad van y qué días. Cualquiera del grupo puede cambiarlo.' : undefined}
        >
          <PlanForm key={state.mode === 'edit' ? state.item.id : `${state.kind}-${state.startDate}-${state.placeId ?? ''}`} state={state} onDone={onDone} />
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

function PlanForm({ state, onDone }: { state: PlanFormState; onDone: (result: PlanFormResult) => void }) {
  const { cities, bundle, placesById, bounds, colorOf } = useTrip();
  const { create, update, remove } = usePlanMutations();
  const item = state.mode === 'edit' ? state.item : null;
  const kind: PlanKind = item ? item.kind : (state as Extract<PlanFormState, { mode: 'create' }>).kind;
  const init = item ?? (state as Extract<PlanFormState, { mode: 'create' }>);

  const [title, setTitle] = useState(init.title ?? '');
  const [placeId, setPlaceId] = useState<string | null>(init.placeId ?? null);
  const [startDate, setStartDate] = useState<ISODate>(init.startDate);
  const [endDate, setEndDate] = useState<ISODate>(init.endDate ?? init.startDate);
  const [startTime, setStartTime] = useState(item?.startTime ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const returnTo = state.returnTo ?? null;

  // Lugares del mapa (no ciudades) para enlazar una actividad, agrupados por ciudad.
  const placeGroups = useMemo(() => {
    const groups = new Map<string, { label: string; places: { id: string; title: string }[] }>();
    for (const p of bundle.places) {
      if (p.kind !== 'place') continue;
      const city = p.cityId ? placesById.get(p.cityId) : null;
      const key = city?.id ?? '';
      const g = groups.get(key) ?? { label: city?.title ?? 'Sin ciudad', places: [] };
      g.places.push({ id: p.id, title: p.title });
      groups.set(key, g);
    }
    return [...groups.values()]
      .map((g) => ({ ...g, places: g.places.sort((a, b) => a.title.localeCompare(b.title, 'es')) }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [bundle.places, placesById]);

  const isDestination = kind === 'destination';
  const finalEnd = isDestination ? endDate : startDate;
  const cleanTitle = title.trim();
  const error = !cleanTitle
    ? isDestination
      ? 'Escribe la ciudad o elige una del mapa.'
      : 'Escribe qué van a hacer o elige un lugar del mapa.'
    : !startDate || !finalEnd
      ? 'Elige las fechas.'
      : startDate < bounds.start || finalEnd > bounds.end
        ? `Las fechas deben estar entre el ${formatDMY(bounds.start)} y el ${formatDMY(bounds.end)}.`
        : finalEnd < startDate
          ? 'La fecha final es anterior a la inicial.'
          : null;

  // Si escribe el nombre de una ciudad del mapa, queda enlazada a ella.
  const onCityText = (text: string) => {
    setTitle(text);
    const match = cities.find((c) => normalizeText(c.title) === normalizeText(text));
    setPlaceId(match?.id ?? null);
  };

  const onPickPlace = (id: string) => {
    const prev = placeId ? placesById.get(placeId) : null;
    setPlaceId(id || null);
    const next = id ? placesById.get(id) : null;
    if (next && (!cleanTitle || (prev && cleanTitle === prev.title))) setTitle(next.title);
  };

  const submit = () => {
    if (error) return;
    const input: PlanInput = {
      kind,
      title: cleanTitle,
      startDate,
      endDate: finalEnd,
      startTime: isDestination ? null : startTime || null,
      placeId,
      note: note.trim() || null,
    };
    if (item) {
      const { title: t, startDate: s, endDate: e, startTime: h, placeId: p, note: n } = input;
      update.mutate({ id: item.id, patch: { title: t, startDate: s, endDate: e, startTime: h, placeId: p, note: n } });
    } else {
      create.mutate(input);
    }
    onDone({ returnTo, date: startDate });
  };

  return (
    <div className="space-y-4">
      {isDestination ? (
        <>
          <Field label="Ciudad" htmlFor="plan-title">
            <Input
              id="plan-title"
              value={title}
              maxLength={120}
              onChange={(e) => onCityText(e.target.value)}
              placeholder="Ej: Lisboa"
              autoComplete="off"
            />
          </Field>
          {cities.length ? (
            <div>
              <p className="mb-2 text-xs text-muted-foreground">Ciudades del mapa</p>
              <div className="flex flex-wrap gap-1.5">
                {cities.map((c) => {
                  const active = placeId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setTitle(c.title);
                        setPlaceId(c.id);
                      }}
                      className={cn(
                        'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition',
                        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted',
                      )}
                    >
                      <span className="size-2 rounded-full" style={{ background: colorOf(c.title) }} aria-hidden />
                      {c.title}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde" htmlFor="plan-start">
              <Input
                id="plan-start"
                type="date"
                min={bounds.start}
                max={bounds.end}
                value={startDate}
                onChange={(e) => {
                  const v = e.target.value;
                  setStartDate(v);
                  if (v && endDate < v) setEndDate(v);
                }}
              />
            </Field>
            <Field label="Hasta" htmlFor="plan-end">
              <Input
                id="plan-end"
                type="date"
                min={startDate || bounds.start}
                max={bounds.end}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </Field>
          </div>
          {!error ? (
            <p className="text-xs text-muted-foreground">
              {formatRangeDMY(startDate, endDate)} · {plural(rangeLength(startDate, endDate), 'día')}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <Field label="¿Qué van a hacer?" htmlFor="plan-title">
            <Input
              id="plan-title"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Tour en bici, cena de cumpleaños…"
              autoComplete="off"
            />
          </Field>
          {placeGroups.length ? (
            <Field label="Lugar del mapa (opcional)" htmlFor="plan-place">
              <Select id="plan-place" value={placeId ?? ''} onChange={(e) => onPickPlace(e.target.value)}>
                <option value="">Ninguno</option>
                {placeGroups.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.places.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </Field>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Día" htmlFor="plan-start">
              <Input
                id="plan-start"
                type="date"
                min={bounds.start}
                max={bounds.end}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </Field>
            <Field label="Hora (opcional)" htmlFor="plan-time">
              <Input id="plan-time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </Field>
          </div>
        </>
      )}

      <Field label="Nota (opcional)" htmlFor="plan-note">
        <Input
          id="plan-note"
          value={note}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
          placeholder={isDestination ? 'Ej: Javi llega el segundo día' : 'Ej: comprar entradas antes'}
        />
      </Field>

      {error && (title || item) ? <p className="text-sm text-danger">{error}</p> : null}

      <Button className="w-full" size="lg" disabled={!!error} onClick={submit}>
        {item ? 'Guardar cambios' : isDestination ? 'Fijar destino' : 'Agregar actividad'}
      </Button>

      {item ? (
        <Confirm
          title={`¿Quitar ${item.title} del calendario?`}
          description="Lo pueden volver a agregar cuando quieran."
          confirmLabel="Quitar"
          onConfirm={async () => {
            remove.mutate(item.id);
            onDone({ returnTo, date: null });
          }}
          trigger={
            <Button variant="ghost" className="w-full text-danger">
              <Trash2 /> Quitar del calendario
            </Button>
          }
        />
      ) : null}
    </div>
  );
}
