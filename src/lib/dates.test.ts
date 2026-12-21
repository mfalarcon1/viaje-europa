import { describe, expect, it } from 'vitest';
import { monthsBetween, tripBounds, weekStart } from './dates';

describe('tripBounds', () => {
  it('usa el período si existe y si no, el año completo', () => {
    expect(tripBounds({ year: 2027, startDate: '2027-06-15', endDate: '2027-08-10' })).toEqual({
      start: '2027-06-15',
      end: '2027-08-10',
    });
    expect(tripBounds({ year: 2027, startDate: null, endDate: null })).toEqual({ start: '2027-01-01', end: '2027-12-31' });
  });
});

describe('monthsBetween', () => {
  it('lista los meses que toca un rango, también entre años', () => {
    expect(monthsBetween('2027-06-15', '2027-08-10')).toEqual([
      { year: 2027, month: 6 },
      { year: 2027, month: 7 },
      { year: 2027, month: 8 },
    ]);
    expect(monthsBetween('2027-12-20', '2028-01-05')).toEqual([
      { year: 2027, month: 12 },
      { year: 2028, month: 1 },
    ]);
    expect(monthsBetween('2027-03-01', '2027-03-31')).toEqual([{ year: 2027, month: 3 }]);
  });
});

describe('weekStart', () => {
  it('devuelve el lunes de la semana (las semanas van de lunes a domingo)', () => {
    expect(weekStart('2027-07-01')).toBe('2027-06-28'); // jueves → lunes 28 de junio
    expect(weekStart('2027-07-04')).toBe('2027-06-28'); // domingo
    expect(weekStart('2027-07-05')).toBe('2027-07-05'); // lunes
  });
});
