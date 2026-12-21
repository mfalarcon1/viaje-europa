'use client';

import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { api } from '@/lib/client/api';
import type { ISODate } from '@/lib/dates';
import type { PlanItemDTO, PlanKind } from '@/lib/types';

export interface PlanInput {
  kind: PlanKind;
  title: string;
  startDate: ISODate;
  endDate: ISODate;
  startTime: string | null;
  placeId: string | null;
  note: string | null;
}

export type PlanPatch = Partial<Omit<PlanInput, 'kind'>>;

/** Crear, editar y quitar destinos o actividades, con el cambio visible al instante. */
export function usePlanMutations() {
  const { tripId } = useTrip();

  const create = useTripMutation(
    (input: PlanInput) => api<{ id: string }>(`/api/trips/${tripId}/plan`, { body: input }),
    {
      success: (_r, v) => (v.kind === 'destination' ? `${v.title} quedó en el calendario` : 'Actividad agregada'),
      optimistic: (b, v) => ({
        ...b,
        plan: [
          ...b.plan,
          {
            id: `tmp-${Date.now()}`,
            ...v,
            endDate: v.kind === 'activity' ? v.startDate : v.endDate,
            startTime: v.kind === 'activity' ? v.startTime : null,
            createdBy: b.me.userId,
            createdAt: new Date().toISOString(),
          } satisfies PlanItemDTO,
        ],
      }),
    },
  );

  const update = useTripMutation(
    ({ id, patch }: { id: string; patch: PlanPatch }) =>
      api(`/api/trips/${tripId}/plan/${id}`, { method: 'PATCH', body: patch }),
    {
      success: 'Cambios guardados',
      optimistic: (b, { id, patch }) => ({
        ...b,
        plan: b.plan.map((i) => {
          if (i.id !== id) return i;
          const next = { ...i, ...patch };
          return i.kind === 'activity' ? { ...next, endDate: next.startDate } : { ...next, startTime: null };
        }),
      }),
    },
  );

  const remove = useTripMutation((id: string) => api(`/api/trips/${tripId}/plan/${id}`, { method: 'DELETE' }), {
    success: 'Quitado del calendario',
    optimistic: (b, id) => ({ ...b, plan: b.plan.filter((i) => i.id !== id) }),
  });

  return { create, update, remove };
}
