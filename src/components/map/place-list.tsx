'use client';

import { ChevronRight, MessageCircle } from 'lucide-react';
import { useTrip } from '@/components/trip/trip-context';
import { EmptyState } from '@/components/ui/misc';
import { PLACE_CATEGORIES } from '@/lib/constants';
import type { PlaceDTO } from '@/lib/types';
import { voteScore } from './filters';
import { placeEmoji } from './place-detail-sheet';
import { plural } from '@/lib/utils';

/** Vista de lista: lugares agrupados por ciudad, ordenados por votos. */
export function PlaceList({ places, onOpen }: { places: PlaceDTO[]; onOpen: (id: string) => void }) {
  const { votesByPlace, commentsByPlace, person, bundle } = useTrip();
  const cities = places.filter((p) => p.kind === 'city').sort((a, b) => a.title.localeCompare(b.title, 'es'));
  const items = places.filter((p) => p.kind === 'place');
  const byScore = (a: PlaceDTO, b: PlaceDTO) =>
    voteScore(votesByPlace.get(b.id)) - voteScore(votesByPlace.get(a.id)) || a.title.localeCompare(b.title, 'es');

  if (bundle.places.length === 0) {
    return (
      <EmptyState icon="🗺️" title="El mapa está vacío">
        Agrega la primera ciudad o lugar con el botón +. Todo el grupo lo verá al instante.
      </EmptyState>
    );
  }
  if (places.length === 0) {
    return (
      <EmptyState icon="🔎" title="Nada con esos filtros">
        Prueba quitando algún filtro.
      </EmptyState>
    );
  }

  const groups: { city: PlaceDTO | null; items: PlaceDTO[] }[] = cities.map((c) => ({
    city: c,
    items: items.filter((p) => p.cityId === c.id).sort(byScore),
  }));
  const orphans = items.filter((p) => !p.cityId || !cities.some((c) => c.id === p.cityId)).sort(byScore);
  if (orphans.length) groups.push({ city: null, items: orphans });

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <section key={g.city?.id ?? 'none'}>
          {g.city ? (
            <button
              type="button"
              onClick={() => onOpen(g.city!.id)}
              className="mb-2 flex w-full items-center gap-2 text-left"
            >
              <span aria-hidden>🏙️</span>
              <span className="flex-1 text-[15px] font-semibold">{g.city.title}</span>
              <span className="text-xs text-muted-foreground">{plural(g.items.length, 'lugar', 'lugares')}</span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>
          ) : (
            <h3 className="mb-2 text-[15px] font-semibold text-muted-foreground">Sin ciudad</h3>
          )}
          {g.items.length > 0 ? (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {g.items.map((p) => {
                const votes = votesByPlace.get(p.id) ?? [];
                const likes = votes.filter((v) => v.value === 'like').length;
                const musts = votes.filter((v) => v.value === 'must').length;
                const comments = commentsByPlace.get(p.id)?.length ?? 0;
                const author = person(p.createdBy);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(p.id)}
                      className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-muted/50"
                    >
                      <span
                        className="grid size-10 shrink-0 place-items-center rounded-full border-[3px] bg-white text-lg"
                        style={{ borderColor: author.color }}
                        aria-hidden
                      >
                        {placeEmoji(p)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{p.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {PLACE_CATEGORIES[p.category ?? 'other'].label} · {author.name.split(' ')[0]}
                          {p.lat == null ? ' · sin ubicación' : ''}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground tabular-nums">
                        {likes ? <span>👍 {likes}</span> : null}
                        {musts ? <span>⭐ {musts}</span> : null}
                        {comments ? (
                          <span className="inline-flex items-center gap-0.5">
                            <MessageCircle className="size-3.5" /> {comments}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed px-3 py-3 text-sm text-muted-foreground">Aún sin lugares.</p>
          )}
        </section>
      ))}
    </div>
  );
}
