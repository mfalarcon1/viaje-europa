'use client';

import { useMapsLibrary } from '@vis.gl/react-google-maps';

export const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';
/** Advanced Markers exige un Map ID; DEMO_MAP_ID sirve para desarrollo. */
export const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || 'DEMO_MAP_ID';
export const mapsEnabled = MAPS_KEY.length > 0;

/**
 * Librería de Places solo si hay API key (sin key no se monta el APIProvider).
 * `mapsEnabled` es una constante de compilación, así que el hook se llama siempre igual.
 */
export function usePlacesLibrary(): google.maps.PlacesLibrary | null {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return mapsEnabled ? useMapsLibrary('places') : null;
}
