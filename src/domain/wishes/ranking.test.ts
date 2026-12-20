import { describe, expect, it } from 'vitest';
import { groupCoincidences, rankCities, type RankPlace, type RankWish } from './ranking';

const places: RankPlace[] = [
  { id: 'lis', kind: 'city', cityId: null, title: 'Lisboa' },
  { id: 'par', kind: 'city', cityId: null, title: 'París' },
  { id: 'belem', kind: 'place', cityId: 'lis', title: 'Torre de Belém' },
  { id: 'louvre', kind: 'place', cityId: 'par', title: 'Louvre' },
  { id: 'suelto', kind: 'place', cityId: null, title: 'Sin ciudad' },
];

const wishes: RankWish[] = [
  { id: 'w1', userId: 'ana', title: 'Ver la Torre de Belém', placeId: 'belem', priority: 'must', plusOnes: 2 },
  { id: 'w2', userId: 'beto', title: 'París', placeId: 'par', priority: 'if_possible', plusOnes: 0 },
  { id: 'w3', userId: 'cata', title: 'Comer pasteles de nata', placeId: null, priority: 'would_like', plusOnes: 0 },
  { id: 'w4', userId: 'beto', title: 'comer pasteles de NATA', placeId: null, priority: 'must', plusOnes: 0 },
];

describe('rankCities', () => {
  it('combina deseos, votos y pins con sus pesos', () => {
    const res = rankCities(
      places,
      [
        { placeId: 'louvre', value: 'must' },
        { placeId: 'louvre', value: 'like' },
        { placeId: 'suelto', value: 'must' },
      ],
      wishes,
    );
    const lis = res.find((c) => c.cityId === 'lis')!;
    const par = res.find((c) => c.cityId === 'par')!;
    expect(lis).toMatchObject({ wishPoints: 9, votePoints: 0, pinPoints: 0.5, total: 9.5, wishCount: 1 });
    expect(par).toMatchObject({ wishPoints: 1, votePoints: 3, pinPoints: 0.5, total: 4.5, voteCount: 2 });
    expect(res[0].cityId).toBe('lis');
  });

  it('incluye ciudades sin interés con puntaje 0', () => {
    const res = rankCities([{ id: 'x', kind: 'city', cityId: null, title: 'Praga' }], [], []);
    expect(res).toEqual([expect.objectContaining({ cityId: 'x', total: 0 })]);
  });
});

describe('groupCoincidences', () => {
  it('agrupa por pin o por texto normalizado y suma a quienes marcaron "yo también"', () => {
    const groups = groupCoincidences(wishes, new Map([['w1', ['beto', 'cata']]]));
    expect(groups.map((g) => g.key)).toEqual(['pin:belem', 'txt:comer pasteles de nata']);
    expect(groups[0].userIds).toEqual(['ana', 'beto', 'cata']);
    expect(groups[1].wishIds).toEqual(['w3', 'w4']);
  });
});
