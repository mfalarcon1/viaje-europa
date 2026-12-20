import { describe, expect, it } from 'vitest';
import { diffRanges, paintRanges } from './paint';
import type { AvailabilityRange } from './types';

const r = (id: string | undefined, startDate: string, endDate: string, status: 'available' | 'maybe' = 'available', note: string | null = null): AvailabilityRange => ({
  ...(id ? { id } : {}),
  startDate,
  endDate,
  status,
  note,
});

describe('paintRanges', () => {
  it('agrega un rango sobre un calendario vacío', () => {
    expect(paintRanges([], { startDate: '2027-06-10', endDate: '2027-06-20', status: 'available' })).toEqual([
      r(undefined, '2027-06-10', '2027-06-20'),
    ]);
  });

  it('pintar "tal vez" en medio de un rango lo divide en tres', () => {
    const res = paintRanges([r('a', '2027-06-01', '2027-06-30')], {
      startDate: '2027-06-10',
      endDate: '2027-06-12',
      status: 'maybe',
    });
    expect(res).toEqual([
      r('a', '2027-06-01', '2027-06-09'),
      r(undefined, '2027-06-10', '2027-06-12', 'maybe'),
      r(undefined, '2027-06-13', '2027-06-30'),
    ]);
  });

  it('borrar (status null) recorta los rangos que se solapan', () => {
    const res = paintRanges([r('a', '2027-06-01', '2027-06-10'), r('b', '2027-06-15', '2027-06-20')], {
      startDate: '2027-06-08',
      endDate: '2027-06-16',
      status: null,
    });
    expect(res).toEqual([r('a', '2027-06-01', '2027-06-07'), r('b', '2027-06-17', '2027-06-20')]);
  });

  it('fusiona rangos adyacentes con el mismo estado y nota, conservando el id', () => {
    const res = paintRanges([r('a', '2027-07-01', '2027-07-05')], {
      startDate: '2027-07-06',
      endDate: '2027-07-09',
      status: 'available',
    });
    expect(res).toEqual([r('a', '2027-07-01', '2027-07-09')]);
  });

  it('no fusiona si la nota es distinta', () => {
    const res = paintRanges([r('a', '2027-07-01', '2027-07-05', 'available', 'vacaciones')], {
      startDate: '2027-07-06',
      endDate: '2027-07-09',
      status: 'available',
    });
    expect(res).toHaveLength(2);
  });

  it('un rango que cubre todo reemplaza a los anteriores', () => {
    const res = paintRanges([r('a', '2027-08-02', '2027-08-03'), r('b', '2027-08-05', '2027-08-06', 'maybe')], {
      startDate: '2027-08-01',
      endDate: '2027-08-10',
      status: 'maybe',
      note: '  depende del trabajo ',
    });
    expect(res).toEqual([r(undefined, '2027-08-01', '2027-08-10', 'maybe', 'depende del trabajo')]);
  });

  it('rechaza rangos invertidos', () => {
    expect(() => paintRanges([], { startDate: '2027-06-10', endDate: '2027-06-01', status: 'available' })).toThrow();
  });
});

describe('diffRanges', () => {
  it('calcula inserts, updates y deletes mínimos', () => {
    const before = [r('a', '2027-06-01', '2027-06-30'), r('b', '2027-07-10', '2027-07-12')];
    const after = paintRanges(before, { startDate: '2027-06-10', endDate: '2027-07-20', status: null });
    const diff = diffRanges(before, after);
    expect(diff.updates).toEqual([r('a', '2027-06-01', '2027-06-09')]);
    expect(diff.deletes).toEqual(['b']);
    expect(diff.inserts).toEqual([]);
  });

  it('marca como insert las piezas nuevas', () => {
    const before = [r('a', '2027-06-01', '2027-06-30')];
    const after = paintRanges(before, { startDate: '2027-06-10', endDate: '2027-06-12', status: null });
    const diff = diffRanges(before, after);
    expect(diff.updates).toEqual([r('a', '2027-06-01', '2027-06-09')]);
    expect(diff.inserts).toEqual([r(undefined, '2027-06-13', '2027-06-30')]);
    expect(diff.deletes).toEqual([]);
  });
});
