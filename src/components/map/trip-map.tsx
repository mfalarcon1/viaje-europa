'use client';

import { MarkerClusterer, type Renderer } from '@googlemaps/markerclusterer';
import {
  AdvancedMarker,
  APILoadingStatus,
  Map,
  type MapMouseEvent,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { useQueryClient } from '@tanstack/react-query';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { tripKey, useTrip } from '@/components/trip/trip-context';
import { api } from '@/lib/client/api';
import { EUROPE_CENTER } from '@/lib/constants';
import type { PlaceDTO } from '@/lib/types';
import { cn } from '@/lib/utils';
import { MAP_ID, usePlacesLibrary } from './maps-config';
import { placeEmoji } from './place-detail-sheet';
import { customPick, PICK_FIELDS, toPicked, type PickedPlace } from './place-utils';

export interface MapFocus {
  lat: number;
  lng: number;
  zoom: number;
  nonce: number;
}

type Located = PlaceDTO & { lat: number; lng: number };
const isLocated = (p: PlaceDTO): p is Located => p.lat != null && p.lng != null;

export function TripMap({
  places,
  selectedId,
  onSelect,
  placing,
  onPick,
  focus,
}: {
  places: PlaceDTO[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  placing: boolean;
  onPick: (picked: PickedPlace) => void;
  focus: MapFocus | null;
}) {
  const status = useApiLoadingStatus();
  const placesLib = usePlacesLibrary();
  useCoordsHealing(places, placesLib);
  const located = useMemo(() => places.filter(isLocated), [places]);
  const cities = useMemo(() => located.filter((p) => p.kind === 'city'), [located]);
  const spots = useMemo(() => located.filter((p) => p.kind === 'place'), [located]);

  const handleClick = useCallback(
    async (ev: MapMouseEvent) => {
      if (!placing) return;
      ev.stop(); // sin la ficha por defecto de Google
      const { placeId, latLng } = ev.detail;
      if (placeId && placesLib) {
        try {
          const place = new placesLib.Place({ id: placeId });
          await place.fetchFields({ fields: PICK_FIELDS });
          const picked = toPicked(place);
          if (picked) return onPick(picked);
        } catch {
          toast.error('No pudimos leer ese lugar; se usará el punto exacto.');
        }
      }
      if (latLng) onPick(customPick(latLng.lat, latLng.lng));
    },
    [placing, placesLib, onPick],
  );

  if (status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
    return (
      <div className="grid h-full place-items-center bg-muted p-6 text-center">
        <div className="max-w-xs">
          <p className="text-3xl" aria-hidden>
            🗺️
          </p>
          <p className="mt-2 font-semibold">Google Maps no cargó</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Revisa que la API key esté bien configurada y restringida a este dominio (ver README). Mientras tanto puedes usar la
            vista de lista.
          </p>
        </div>
      </div>
    );
  }

  return (
    <Map
      mapId={MAP_ID}
      defaultCenter={EUROPE_CENTER}
      defaultZoom={4}
      gestureHandling="greedy"
      disableDefaultUI
      clickableIcons
      reuseMaps
      className={cn('h-full w-full', placing && '[&_*]:!cursor-crosshair')}
      onClick={handleClick}
    >
      <FitOnce points={located} />
      <FocusController focus={focus} />
      <ClusteredSpots spots={spots} selectedId={selectedId} onSelect={onSelect} />
      {cities.map((c) => (
        <CityMarker key={c.id} city={c} selected={c.id === selectedId} onSelect={onSelect} />
      ))}
    </Map>
  );
}

/**
 * Las coordenadas de lugares de Google se borran a los 30 días (términos de Google). Si no hay key de
 * servidor para el cron, el mapa las vuelve a pedir (Place Details, solo `location`) y las guarda.
 * Cada lugar se intenta una sola vez por sesión.
 */
function useCoordsHealing(places: PlaceDTO[], placesLib: google.maps.PlacesLibrary | null) {
  const { tripId } = useTrip();
  const queryClient = useQueryClient();
  const tried = useRef(new Set<string>());
  useEffect(() => {
    if (!placesLib) return;
    const missing = places.filter((p) => p.googlePlaceId && p.lat == null && !tried.current.has(p.id)).slice(0, 20);
    if (!missing.length) return;
    for (const p of missing) tried.current.add(p.id);
    let cancelled = false;
    (async () => {
      const items: { id: string; lat: number; lng: number }[] = [];
      for (const p of missing) {
        try {
          const place = new placesLib.Place({ id: p.googlePlaceId! });
          await place.fetchFields({ fields: ['location'] });
          if (place.location) items.push({ id: p.id, lat: place.location.lat(), lng: place.location.lng() });
        } catch {
          // lugar que ya no existe en Google: queda en la lista, sin pin
        }
      }
      if (cancelled || !items.length) return;
      await api(`/api/trips/${tripId}/places/coords`, { body: { items } }).catch(() => undefined);
      queryClient.invalidateQueries({ queryKey: tripKey(tripId) });
    })();
    return () => {
      cancelled = true;
    };
  }, [places, placesLib, tripId, queryClient]);
}

/** Encuadra todos los pins la primera vez que hay datos. */
function FitOnce({ points }: { points: Located[] }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (!map || done.current || points.length === 0) return;
    done.current = true;
    if (points.length === 1) {
      map.setCenter({ lat: points[0].lat, lng: points[0].lng });
      map.setZoom(12);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    for (const p of points) bounds.extend({ lat: p.lat, lng: p.lng });
    map.fitBounds(bounds, 56);
  }, [map, points]);
  return null;
}

function FocusController({ focus }: { focus: MapFocus | null }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !focus) return;
    map.panTo({ lat: focus.lat, lng: focus.lng });
    if ((map.getZoom() ?? 0) < focus.zoom) map.setZoom(focus.zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focus?.nonce]);
  return null;
}

const clusterRenderer: Renderer = {
  render: ({ count, position }) => {
    const el = document.createElement('div');
    el.className = 'cluster-badge';
    el.textContent = String(count);
    return new google.maps.marker.AdvancedMarkerElement({ position, content: el, zIndex: 1000 + count });
  },
};

/** Lugares agrupados con @googlemaps/markerclusterer (patrón oficial de vis.gl con Advanced Markers). */
function ClusteredSpots({
  spots,
  selectedId,
  onSelect,
}: {
  spots: Located[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const map = useMap();
  const markerLib = useMapsLibrary('marker');
  const [markers, setMarkers] = useState<Record<string, google.maps.marker.AdvancedMarkerElement>>({});
  const clusterer = useMemo(
    () => (map && markerLib ? new MarkerClusterer({ map, renderer: clusterRenderer }) : null),
    [map, markerLib],
  );

  useEffect(() => () => clusterer?.setMap(null), [clusterer]);
  useEffect(() => {
    if (!clusterer) return;
    clusterer.clearMarkers();
    clusterer.addMarkers(Object.values(markers));
  }, [clusterer, markers]);

  const setMarkerRef = useCallback((marker: google.maps.marker.AdvancedMarkerElement | null, key: string) => {
    setMarkers((prev) => {
      if ((marker && prev[key] === marker) || (!marker && !prev[key])) return prev;
      if (marker) return { ...prev, [key]: marker };
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  return (
    <>
      {spots.map((p) => (
        <SpotMarker key={p.id} place={p} selected={p.id === selectedId} onSelect={onSelect} setMarkerRef={setMarkerRef} />
      ))}
    </>
  );
}

const SpotMarker = memo(function SpotMarker({
  place,
  selected,
  onSelect,
  setMarkerRef,
}: {
  place: Located;
  selected: boolean;
  onSelect: (id: string) => void;
  setMarkerRef: (m: google.maps.marker.AdvancedMarkerElement | null, key: string) => void;
}) {
  const { person, votesByPlace } = useTrip();
  const color = person(place.createdBy).color;
  const musts = (votesByPlace.get(place.id) ?? []).filter((v) => v.value === 'must').length;
  const ref = useCallback(
    (m: google.maps.marker.AdvancedMarkerElement | null) => setMarkerRef(m, place.id),
    [setMarkerRef, place.id],
  );
  return (
    <AdvancedMarker
      ref={ref}
      position={{ lat: place.lat, lng: place.lng }}
      title={place.title}
      onClick={() => onSelect(place.id)}
      anchorLeft="-50%"
      anchorTop="-50%"
      zIndex={selected ? 900 : undefined}
    >
      <div
        className={cn(
          'relative grid size-9 place-items-center rounded-full border-[3px] bg-white text-[17px] shadow-md transition-transform',
          selected && 'scale-125 shadow-xl',
        )}
        style={{ borderColor: color }}
      >
        <span aria-hidden>{placeEmoji(place)}</span>
        {musts > 0 ? (
          <span className="absolute -right-1.5 -top-1.5 grid size-[18px] place-items-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground ring-2 ring-white">
            ★
          </span>
        ) : null}
      </div>
    </AdvancedMarker>
  );
});

const CityMarker = memo(function CityMarker({
  city,
  selected,
  onSelect,
}: {
  city: Located;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <AdvancedMarker
      position={{ lat: city.lat, lng: city.lng }}
      title={city.title}
      onClick={() => onSelect(city.id)}
      anchorLeft="-50%"
      anchorTop="-50%"
      zIndex={selected ? 950 : 500}
    >
      <div
        className={cn(
          'whitespace-nowrap rounded-full border-2 border-slate-900 px-2.5 py-1 text-xs font-bold shadow-md transition',
          selected ? 'scale-110 bg-slate-900 text-white' : 'bg-white text-slate-900',
        )}
      >
        {city.title}
      </div>
    </AdvancedMarker>
  );
});
