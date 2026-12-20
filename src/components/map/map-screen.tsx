'use client';

import { List, Map as MapIcon, Plus, SlidersHorizontal, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTrip } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AddPlaceSheet } from './add-place-sheet';
import { activeFilterCount, applyFilters, EMPTY_FILTERS, type PlaceFilters } from './filters';
import { FiltersSheet } from './filters-sheet';
import { mapsEnabled } from './maps-config';
import { PlaceDetailSheet } from './place-detail-sheet';
import { PlaceFormSheet, type PlaceFormState } from './place-form-sheet';
import { PlaceList } from './place-list';
import type { PickedPlace } from './place-utils';
import { TripMap, type MapFocus } from './trip-map';

/** Pantalla del mapa compartido. Vive en el layout del viaje y no se desmonta al cambiar de pestaña. */
export function MapScreen({ active }: { active: boolean }) {
  const trip = useTrip();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [view, setView] = useState<'map' | 'list'>(mapsEnabled ? 'map' : 'list');
  const [filters, setFilters] = useState<PlaceFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addKind, setAddKind] = useState<'city' | 'place'>('place');
  const [form, setForm] = useState<PlaceFormState | null>(null);
  const [placing, setPlacing] = useState(false);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [pendingWish, setPendingWish] = useState<{ id: string; title: string } | null>(null);

  const filtered = useMemo(
    () => applyFilters(trip.bundle.places, trip.votesByPlace, filters),
    [trip.bundle.places, trip.votesByPlace, filters],
  );

  const focusOn = useCallback(
    (placeId: string) => {
      const p = trip.placesById.get(placeId);
      if (p?.lat != null && p.lng != null) {
        setFocus({ lat: p.lat, lng: p.lng, zoom: p.kind === 'city' ? 11 : 14, nonce: Date.now() });
      }
    },
    [trip.placesById],
  );

  const openPlace = useCallback(
    (placeId: string, moveMap = false) => {
      setSelectedId(placeId);
      setDetailId(placeId);
      if (moveMap) focusOn(placeId);
    },
    [focusOn],
  );

  // Links profundos: ?pin=ID abre un pin; ?nuevo=1&deseo=ID convierte un deseo en pin.
  useEffect(() => {
    if (!active) return;
    const pin = searchParams.get('pin');
    const nuevo = searchParams.get('nuevo');
    if (!pin && !nuevo) return;
    if (pin && trip.placesById.has(pin)) {
      setView((v) => (mapsEnabled ? 'map' : v));
      openPlace(pin, true);
    }
    if (nuevo) {
      const wish = trip.bundle.wishes.find((w) => w.id === searchParams.get('deseo'));
      setPendingWish(wish ? { id: wish.id, title: wish.title } : null);
      setAddKind(wish?.kind === 'city' ? 'city' : 'place');
      setAddOpen(true);
    }
    router.replace(`/v/${trip.tripId}/mapa`, { scroll: false });
  }, [active, searchParams, trip.placesById, trip.bundle.wishes, trip.tripId, router, openPlace]);

  const startForm = (picked: PickedPlace | null, kind: 'city' | 'place') => {
    setAddOpen(false);
    setPlacing(false);
    setForm({ mode: 'create', kind, picked, wishId: pendingWish?.id ?? null, initialTitle: pendingWish?.title });
    setPendingWish(null);
  };

  const nFilters = activeFilterCount(filters);

  return (
    <div className="relative h-full w-full">
      {mapsEnabled ? (
        <div className={cn('absolute inset-0', view !== 'map' && 'invisible')}>
          <TripMap
            places={filtered}
            selectedId={selectedId}
            onSelect={(id) => openPlace(id)}
            placing={placing}
            onPick={(picked) => startForm(picked, picked.isCity ? 'city' : 'place')}
            focus={focus}
          />
        </div>
      ) : null}

      {view === 'list' ? (
        <div className="absolute inset-0 overflow-y-auto bg-background px-4 pb-28 pt-[4.25rem]">
          {!mapsEnabled ? (
            <p className="mb-4 rounded-2xl border bg-card p-3 text-sm text-muted-foreground">
              🗺️ El mapa se activa al configurar la API key de Google Maps (ver README). Mientras tanto, todo funciona en
              esta lista.
            </p>
          ) : null}
          <PlaceList places={filtered} onOpen={(id) => openPlace(id)} />
        </div>
      ) : null}

      {/* Barra superior */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center gap-2 p-3">
        {mapsEnabled ? (
          <div className="pointer-events-auto flex rounded-xl bg-card p-1 shadow-md">
            <ViewButton active={view === 'map'} onClick={() => setView('map')} icon={<MapIcon />} label="Mapa" />
            <ViewButton active={view === 'list'} onClick={() => setView('list')} icon={<List />} label="Lista" />
          </div>
        ) : null}
        <div className="flex-1" />
        <Button
          variant="outline"
          size="sm"
          className="pointer-events-auto h-10 shadow-md"
          onClick={() => setFiltersOpen(true)}
        >
          <SlidersHorizontal /> Filtros
          {nFilters ? (
            <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">
              {nFilters}
            </span>
          ) : null}
        </Button>
      </div>

      {placing ? (
        <div className="absolute inset-x-3 top-16 z-20 flex items-center gap-3 rounded-2xl bg-primary p-3 text-sm text-primary-foreground shadow-lg">
          <span className="flex-1">Toca un lugar del mapa (o un punto exacto) para agregarlo.</span>
          <Button size="sm" variant="secondary" onClick={() => setPlacing(false)}>
            <X /> Cancelar
          </Button>
        </div>
      ) : null}

      {!placing ? (
        <Button
          size="icon"
          className="absolute bottom-5 right-4 z-10 size-14 rounded-full shadow-xl [&_svg]:size-6"
          onClick={() => {
            setPendingWish(null);
            setAddOpen(true);
          }}
          aria-label="Agregar ciudad o lugar"
        >
          <Plus />
        </Button>
      ) : null}

      <AddPlaceSheet
        open={addOpen}
        onOpenChange={(o) => {
          setAddOpen(o);
          if (!o) setPendingWish(null);
        }}
        kind={addKind}
        onKindChange={setAddKind}
        onPicked={(picked, kind) => startForm(picked, kind)}
        onStartPlacing={() => {
          setAddOpen(false);
          setView('map');
          setPlacing(true);
        }}
        onManual={(kind) => startForm(null, kind)}
        wishTitle={pendingWish?.title}
      />

      <PlaceFormSheet
        state={form}
        onClose={() => setForm(null)}
        onSaved={(id) => {
          setSelectedId(id);
          setTimeout(() => {
            focusOn(id);
            setDetailId(id);
          }, 250);
        }}
        onDuplicate={(id) => openPlace(id, true)}
      />

      <PlaceDetailSheet
        placeId={detailId}
        onClose={() => setDetailId(null)}
        onEdit={(place) => {
          setDetailId(null);
          setForm({ mode: 'edit', place });
        }}
        onShowOnMap={
          mapsEnabled
            ? (place) => {
                setDetailId(null);
                setView('map');
                setSelectedId(place.id);
                focusOn(place.id);
              }
            : undefined
        }
        onOpenPlace={(id) => openPlace(id, view === 'map')}
      />

      <FiltersSheet open={filtersOpen} onOpenChange={setFiltersOpen} filters={filters} onChange={setFilters} />
    </div>
  );
}

function ViewButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition [&_svg]:size-4',
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
      )}
    >
      {icon}
      {label}
    </button>
  );
}
