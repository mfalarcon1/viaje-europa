import type { PlaceCategory } from '@/lib/constants';
import type { PlaceDTO, VoteDTO } from '@/lib/types';

export interface PlaceFilters {
  people: string[];
  categories: PlaceCategory[];
  cityId: string;
  votes: 'all' | 'voted' | 'must';
}

export const EMPTY_FILTERS: PlaceFilters = { people: [], categories: [], cityId: '', votes: 'all' };

export function activeFilterCount(f: PlaceFilters): number {
  return (f.people.length ? 1 : 0) + (f.categories.length ? 1 : 0) + (f.cityId ? 1 : 0) + (f.votes !== 'all' ? 1 : 0);
}

/** Filtra los pins: los filtros aplican a lugares; las ciudades se muestran siempre (salvo filtro de ciudad). */
export function applyFilters(places: PlaceDTO[], votesByPlace: Map<string, VoteDTO[]>, f: PlaceFilters): PlaceDTO[] {
  return places.filter((p) => {
    if (p.kind === 'city') return !f.cityId || p.id === f.cityId;
    if (f.people.length && !f.people.includes(p.createdBy)) return false;
    if (f.categories.length && (!p.category || !f.categories.includes(p.category))) return false;
    if (f.cityId && p.cityId !== f.cityId) return false;
    if (f.votes !== 'all') {
      const v = votesByPlace.get(p.id) ?? [];
      if (f.votes === 'voted' && v.length === 0) return false;
      if (f.votes === 'must' && !v.some((x) => x.value === 'must')) return false;
    }
    return true;
  });
}

export function voteScore(votes: VoteDTO[] | undefined): number {
  return (votes ?? []).reduce((s, v) => s + (v.value === 'must' ? 2 : 1), 0);
}
