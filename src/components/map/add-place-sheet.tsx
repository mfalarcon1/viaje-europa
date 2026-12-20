'use client';

import { Hand, PenLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/misc';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { mapsEnabled } from './maps-config';
import { PlaceSearch } from './place-search';
import type { PickedPlace } from './place-utils';

/** Paso 1 de "agregar al mapa": buscar (ciudad o lugar), tocar el mapa, o agregar sin ubicación. */
export function AddPlaceSheet({
  open,
  onOpenChange,
  kind,
  onKindChange,
  onPicked,
  onStartPlacing,
  onManual,
  wishTitle,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  kind: 'city' | 'place';
  onKindChange: (k: 'city' | 'place') => void;
  onPicked: (picked: PickedPlace, kind: 'city' | 'place') => void;
  onStartPlacing: () => void;
  onManual: (kind: 'city' | 'place') => void;
  wishTitle?: string | null;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title="Agregar al mapa"
        description={wishTitle ? `Convirtiendo tu deseo «${wishTitle}» en un pin.` : 'Lo que agregues lo ve todo el grupo.'}
      >
        <div className="space-y-4">
          <Segmented
            value={kind}
            onChange={onKindChange}
            options={[
              { value: 'city', label: '🏙️ Ciudad' },
              { value: 'place', label: '📍 Lugar' },
            ]}
          />
          {mapsEnabled ? (
            <>
              <PlaceSearch
                key={kind}
                mode={kind}
                onPick={(picked) => onPicked(picked, kind === 'place' && picked.isCity ? 'city' : kind)}
              />
              {kind === 'place' ? (
                <Button variant="outline" className="w-full" onClick={onStartPlacing}>
                  <Hand /> Elegir tocando el mapa
                </Button>
              ) : null}
              <button
                type="button"
                onClick={() => onManual(kind)}
                className="flex w-full items-center justify-center gap-1.5 py-1 text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                <PenLine className="size-3.5" /> Agregar sin ubicación
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                El buscador y el mapa necesitan la API key de Google Maps (ver README). Por ahora puedes agregarlo sin
                ubicación y completarlo después.
              </p>
              <Button className="w-full" onClick={() => onManual(kind)}>
                <PenLine /> Agregar {kind === 'city' ? 'ciudad' : 'lugar'} sin ubicación
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
