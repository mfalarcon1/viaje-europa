'use client';

import { Check, Copy, RefreshCw, Share2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Card, SectionTitle, Switch } from '@/components/ui/misc';
import { api } from '@/lib/client/api';
import { useOrigin } from '@/lib/client/use-origin';

/**
 * El link de invitación (solo lo ve quien organiza). Quien lo abre entra con Google y queda dentro del
 * viaje sin escribir nada. Con `manage` muestra además activar/desactivar y generar un link nuevo.
 */
export function InviteCard({ manage = false }: { manage?: boolean }) {
  const { bundle, tripId } = useTrip();
  const [copied, setCopied] = useState(false);
  const code = bundle.trip.inviteCode;
  const origin = useOrigin();

  const toggle = useTripMutation(
    (inviteEnabled: boolean) => api(`/api/trips/${tripId}`, { method: 'PATCH', body: { inviteEnabled } }),
    {
      success: (_r, on) => (on ? 'Invitación activada' : 'Invitación desactivada'),
      optimistic: (b, inviteEnabled) => ({ ...b, trip: { ...b.trip, inviteEnabled } }),
    },
  );
  const regenerate = useTripMutation(() => api(`/api/trips/${tripId}/invite`, { method: 'POST', body: {} }), {
    success: 'Link nuevo listo. El anterior dejó de funcionar.',
  });

  if (!code) return null;
  const link = `${origin}/unirse/${code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('No se pudo copiar. Mantén presionado el link para copiarlo.');
    }
  };
  const share = async () => {
    const text = `¡Súmate a "${bundle.trip.name}"! Entra con tu cuenta de Google y marca los días que puedes viajar:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: bundle.trip.name, text, url: link });
        return;
      } catch {
        // cancelado
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`, '_blank', 'noopener');
  };

  return (
    <section>
      <SectionTitle>Invitar al grupo</SectionTitle>
      <Card className="space-y-4">
        {bundle.trip.inviteEnabled ? (
          <>
            <div>
              <p className="text-sm text-muted-foreground">
                Mándales este link. Entran con Google y quedan dentro del viaje, listos para marcar sus días.
              </p>
              <p className="mt-2 break-all rounded-xl bg-muted/60 px-3 py-2 font-mono text-[13px]">{link}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={copy}>
                {copied ? <Check /> : <Copy />} {copied ? 'Copiado' : 'Copiar link'}
              </Button>
              <Button onClick={share}>
                <Share2 /> Compartir
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">La invitación está desactivada: nadie nuevo puede entrar al viaje.</p>
        )}
        {manage ? (
          <div className="space-y-3 border-t pt-3">
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Invitación activa</span>
              <Switch checked={bundle.trip.inviteEnabled} onCheckedChange={(v) => toggle.mutate(v)} />
            </label>
            <Confirm
              title="¿Generar un link nuevo?"
              description="El link actual dejará de funcionar. Quienes ya están en el viaje no se ven afectados."
              confirmLabel="Generar"
              danger={false}
              onConfirm={async () => {
                await regenerate.mutateAsync(undefined);
              }}
              trigger={
                <Button variant="ghost" size="sm" className="w-full">
                  <RefreshCw /> Generar link nuevo
                </Button>
              }
            />
          </div>
        ) : null}
      </Card>
    </section>
  );
}
