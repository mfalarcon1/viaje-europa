'use client';

import { useSyncExternalStore } from 'react';

const noop = () => () => {};

/**
 * Origen de la app (https://…) para armar links que se comparten. En el servidor usa NEXT_PUBLIC_APP_URL
 * y en el navegador el origen real, sin desajustes al hidratar.
 */
export function useOrigin(): string {
  return useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => process.env.NEXT_PUBLIC_APP_URL ?? '',
  );
}
