'use client';

import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { EUROPE_BOUNDS } from '@/lib/constants';
import { PICK_FIELDS, toPicked, type PickedPlace } from './place-utils';

/**
 * Buscador con PlaceAutocompleteElement (Places API New). El widget maneja solo las sesiones de
 * autocompletado (la búsqueda + el detalle final se cobran como una sesión) e incluye la atribución.
 */
export function PlaceSearch({
  mode,
  onPick,
  placeholder,
  bias = 'europe',
}: {
  mode: 'city' | 'place';
  onPick: (picked: PickedPlace) => void;
  placeholder?: string;
  bias?: 'europe' | 'none';
}) {
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!placesLib || !containerRef.current) return;
    const options: google.maps.places.PlaceAutocompleteElementOptions = {
      includedPrimaryTypes: mode === 'city' ? ['locality', 'postal_town', 'administrative_area_level_3'] : undefined,
      locationBias: bias === 'europe' ? EUROPE_BOUNDS : undefined,
      requestedLanguage: 'es',
    };
    const el = new placesLib.PlaceAutocompleteElement(options);
    el.setAttribute('placeholder', placeholder ?? (mode === 'city' ? 'Buscar ciudad…' : 'Buscar lugar, museo, bar…'));

    const handler = async (event: Event) => {
      const { placePrediction } = event as unknown as { placePrediction: google.maps.places.PlacePrediction };
      if (!placePrediction) return;
      setBusy(true);
      try {
        const place = placePrediction.toPlace();
        await place.fetchFields({ fields: PICK_FIELDS });
        const picked = toPicked(place);
        if (picked) onPickRef.current(picked);
        else toast.error('Ese resultado no tiene ubicación. Prueba con otro.');
      } catch {
        toast.error('No pudimos obtener ese lugar. Intenta de nuevo.');
      } finally {
        setBusy(false);
      }
    };
    const onError = () => toast.error('El buscador de Google no respondió (revisa la API key).');

    el.addEventListener('gmp-select', handler);
    el.addEventListener('gmp-error', onError);
    containerRef.current.replaceChildren(el);
    return () => {
      el.removeEventListener('gmp-select', handler);
      el.removeEventListener('gmp-error', onError);
      el.remove();
    };
  }, [placesLib, mode, placeholder, bias]);

  return (
    <div className="relative">
      <div ref={containerRef} className="min-h-11">
        {!placesLib ? <div className="h-11 animate-pulse rounded-xl bg-muted" /> : null}
      </div>
      {busy ? (
        <div className="absolute inset-y-0 right-3 flex items-center" aria-live="polite">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
          <span className="sr-only">Cargando lugar…</span>
        </div>
      ) : null}
    </div>
  );
}
