'use client';

import { Camera, Loader2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTrip } from '@/components/trip/trip-context';
import { uploadPhoto } from '@/lib/client/image';

/** Foto opcional de un pin: se comprime en el celular y se sube a Vercel Blob. */
export function PhotoInput({ value, onChange }: { value: string | null; onChange: (url: string | null) => void }) {
  const { tripId, bundle } = useTrip();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  if (!bundle.features.photos) {
    return (
      <p className="rounded-xl bg-muted px-3 py-2.5 text-xs text-muted-foreground">
        Las fotos se activan al conectar Vercel Blob al proyecto (ver README).
      </p>
    );
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadPhoto(tripId, file));
    } catch (e) {
      toast.error(e instanceof Error && e.message ? `No se pudo subir la foto: ${e.message}` : 'No se pudo subir la foto.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      {value ? (
        <div className="relative overflow-hidden rounded-xl border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Foto del lugar" className="h-44 w-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/60 text-white"
            aria-label="Quitar foto"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="flex h-24 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed bg-muted/40 text-sm text-muted-foreground hover:bg-muted disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
          {busy ? 'Subiendo…' : 'Agregar foto (opcional)'}
        </button>
      )}
    </div>
  );
}
