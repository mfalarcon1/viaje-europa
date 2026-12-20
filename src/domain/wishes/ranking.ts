import { normalizeText } from '@/lib/utils';

export type WishPriority = 'must' | 'would_like' | 'if_possible';
export type VoteValue = 'like' | 'must';

export const PRIORITY_WEIGHT: Record<WishPriority, number> = { must: 3, would_like: 2, if_possible: 1 };
export const VOTE_WEIGHT: Record<VoteValue, number> = { must: 2, like: 1 };
export const PIN_WEIGHT = 0.5;

export interface RankPlace {
  id: string;
  kind: 'city' | 'place';
  cityId: string | null;
  title: string;
}
export interface RankVote {
  placeId: string | null;
  value: VoteValue;
}
export interface RankWish {
  id: string;
  userId: string;
  title: string;
  placeId: string | null;
  priority: WishPriority;
  plusOnes: number;
}

export interface CityScore {
  cityId: string;
  title: string;
  wishPoints: number;
  votePoints: number;
  pinPoints: number;
  total: number;
  wishCount: number;
  voteCount: number;
  placeCount: number;
}

/**
 * Ranking de ciudades por interés del grupo:
 * Σ deseos vinculados (a la ciudad o a sus lugares) × peso de prioridad × (1 + "yo también")
 * + votos en la ciudad y sus lugares (imperdible 2, me gusta 1) + 0,5 por cada lugar en el mapa.
 */
export function rankCities(places: RankPlace[], votes: RankVote[], wishes: RankWish[]): CityScore[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const cityOf = (placeId: string | null): string | null => {
    if (!placeId) return null;
    const p = byId.get(placeId);
    if (!p) return null;
    return p.kind === 'city' ? p.id : p.cityId;
  };

  const scores = new Map<string, CityScore>();
  for (const p of places) {
    if (p.kind !== 'city') continue;
    scores.set(p.id, {
      cityId: p.id,
      title: p.title,
      wishPoints: 0,
      votePoints: 0,
      pinPoints: 0,
      total: 0,
      wishCount: 0,
      voteCount: 0,
      placeCount: 0,
    });
  }

  for (const p of places) {
    if (p.kind !== 'place' || !p.cityId) continue;
    const s = scores.get(p.cityId);
    if (!s) continue;
    s.pinPoints += PIN_WEIGHT;
    s.placeCount += 1;
  }
  for (const v of votes) {
    const s = scores.get(cityOf(v.placeId) ?? '');
    if (!s) continue;
    s.votePoints += VOTE_WEIGHT[v.value];
    s.voteCount += 1;
  }
  for (const w of wishes) {
    const s = scores.get(cityOf(w.placeId) ?? '');
    if (!s) continue;
    s.wishPoints += PRIORITY_WEIGHT[w.priority] * (1 + w.plusOnes);
    s.wishCount += 1;
  }

  const out = [...scores.values()].map((s) => ({ ...s, total: s.wishPoints + s.votePoints + s.pinPoints }));
  out.sort((a, b) => b.total - a.total || a.title.localeCompare(b.title, 'es'));
  return out;
}

export interface WishGroup {
  key: string;
  label: string;
  placeId: string | null;
  wishIds: string[];
  /** dueños de los deseos + quienes marcaron "yo también" */
  userIds: string[];
}

/** Coincidencias: deseos vinculados al mismo pin, o con el mismo texto normalizado, que interesan a 2+ personas. */
export function groupCoincidences(wishes: RankWish[], plusOneUsers: Map<string, string[]>): WishGroup[] {
  const groups = new Map<string, WishGroup>();
  for (const w of wishes) {
    const norm = normalizeText(w.title);
    const key = w.placeId ? `pin:${w.placeId}` : `txt:${norm}`;
    if (!norm && !w.placeId) continue;
    let g = groups.get(key);
    if (!g) {
      g = { key, label: w.title, placeId: w.placeId, wishIds: [], userIds: [] };
      groups.set(key, g);
    }
    g.wishIds.push(w.id);
    for (const u of [w.userId, ...(plusOneUsers.get(w.id) ?? [])]) if (!g.userIds.includes(u)) g.userIds.push(u);
  }
  return [...groups.values()]
    .filter((g) => g.userIds.length >= 2)
    .sort((a, b) => b.userIds.length - a.userIds.length || a.label.localeCompare(b.label, 'es'));
}
