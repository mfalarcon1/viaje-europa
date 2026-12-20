import { describe, expect, it } from 'vitest';
import { buildHeatmap } from './heatmap';
import type { PersonRanges } from './types';
import { findWindows, popcount } from './windows';

const YEAR = { from: '2027-01-01', to: '2027-12-31' };

const people: PersonRanges[] = [
  { userId: 'ana', ranges: [{ startDate: '2027-06-01', endDate: '2027-06-30', status: 'available' }] },
  { userId: 'beto', ranges: [{ startDate: '2027-06-10', endDate: '2027-06-20', status: 'available' }] },
  {
    userId: 'cata',
    ranges: [
      { startDate: '2027-06-15', endDate: '2027-06-18', status: 'maybe' },
      { startDate: '2027-06-19', endDate: '2027-06-25', status: 'available' },
    ],
  },
];

describe('popcount', () => {
  it('cuenta bits', () => {
    expect(popcount(0)).toBe(0);
    expect(popcount(0b1011)).toBe(3);
    expect(popcount(2 ** 30 - 1)).toBe(30);
  });
});

describe('findWindows', () => {
  it('encuentra la ventana donde coinciden las tres personas', () => {
    const res = findWindows(people, { ...YEAR, minDays: 3, minPeople: 3 });
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ startDate: '2027-06-15', endDate: '2027-06-20', days: 6 });
    expect(res[0].userIds.sort()).toEqual(['ana', 'beto', 'cata']);
    // cata está "tal vez" 4 de los 6 días
    expect(res[0].maybeDays.cata).toBe(4);
    expect(res[0].score).toBeCloseTo(1 + 1 + (2 + 0.5 * 4) / 6, 3);
  });

  it('devuelve ventanas maximales para grupos distintos y las ordena por puntaje', () => {
    const res = findWindows(people, { ...YEAR, minDays: 5, minPeople: 2 });
    // Primero la ventana con más gente (los tres), luego ana+beto (2 seguros) y después ana+cata ("tal vez").
    expect(res.map((w) => `${w.startDate}/${w.endDate}`)).toEqual([
      '2027-06-15/2027-06-20',
      '2027-06-10/2027-06-20',
      '2027-06-15/2027-06-25',
    ]);
    expect(res[1]).toMatchObject({ days: 11, score: 2 });
    // no aparecen subventanas no maximales
    expect(res.every((w) => w.days >= 5)).toBe(true);
  });

  it('respeta las personas obligatorias', () => {
    const res = findWindows(people, { ...YEAR, minDays: 2, minPeople: 1, requiredUserIds: ['cata'] });
    expect(res.length).toBeGreaterThan(0);
    expect(res.every((w) => w.userIds.includes('cata'))).toBe(true);
  });

  it('si "tal vez" no cuenta, la ventana de los tres se acorta', () => {
    const res = findWindows(people, { ...YEAR, minDays: 2, minPeople: 3, includeMaybe: false });
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ startDate: '2027-06-19', endDate: '2027-06-20', days: 2 });
  });

  it('filtra por mínimo de días', () => {
    expect(findWindows(people, { ...YEAR, minDays: 7, minPeople: 3 })).toEqual([]);
  });

  it('una persona obligatoria que no existe no da resultados', () => {
    expect(findWindows(people, { ...YEAR, minDays: 1, minPeople: 1, requiredUserIds: ['zoe'] })).toEqual([]);
  });

  it('ignora rangos fuera del periodo consultado', () => {
    const res = findWindows(people, { from: '2027-06-18', to: '2027-06-19', minDays: 1, minPeople: 3 });
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ startDate: '2027-06-18', endDate: '2027-06-19' });
  });
});

describe('buildHeatmap', () => {
  it('cuenta disponibles y "tal vez" por día', () => {
    const days = buildHeatmap(people, '2027-06-14', '2027-06-16');
    expect(days.map((d) => d.date)).toEqual(['2027-06-14', '2027-06-15', '2027-06-16']);
    expect(days[0].available.sort()).toEqual(['ana', 'beto']);
    expect(days[1].maybe).toEqual(['cata']);
    expect(days[1].weight).toBe(2.5);
  });

  it('filtra por personas', () => {
    const days = buildHeatmap(people, '2027-06-15', '2027-06-15', new Set(['cata']));
    expect(days[0]).toMatchObject({ available: [], maybe: ['cata'], weight: 0.5 });
  });
});
