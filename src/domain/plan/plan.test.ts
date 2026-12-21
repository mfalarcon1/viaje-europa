import { describe, expect, it } from 'vitest';
import {
  buildDestinationColors,
  compareActivities,
  DESTINATION_COLORS,
  destinationColor,
  destinationLanes,
  destinationKey,
  outsidePeriod,
  planByDay,
  shortTime,
  type PlanLike,
} from './plan';

const item = (p: Partial<PlanLike> & Pick<PlanLike, 'kind' | 'title' | 'startDate'>): PlanLike & { id: string } => ({
  id: p.title,
  endDate: p.startDate,
  startTime: null,
  createdAt: '2026-12-21T10:00:00.000Z',
  ...p,
});

describe('planByDay', () => {
  it('repite un destino en cada día de su rango y pone la actividad en su día', () => {
    const lisboa = item({ kind: 'destination', title: 'Lisboa', startDate: '2027-07-01', endDate: '2027-07-03' });
    const belem = item({ kind: 'activity', title: 'Belém', startDate: '2027-07-02' });
    const map = planByDay([lisboa, belem], '2027-06-01', '2027-08-31');
    expect([...map.keys()].sort()).toEqual(['2027-07-01', '2027-07-02', '2027-07-03']);
    expect(map.get('2027-07-02')?.destinations.map((d) => d.title)).toEqual(['Lisboa']);
    expect(map.get('2027-07-02')?.activities.map((d) => d.title)).toEqual(['Belém']);
    expect(map.get('2027-07-03')?.activities).toEqual([]);
  });

  it('recorta al período y deja fuera lo que no cae en él', () => {
    const largo = item({ kind: 'destination', title: 'Roma', startDate: '2027-06-28', endDate: '2027-07-02' });
    const antes = item({ kind: 'activity', title: 'Antes', startDate: '2027-05-01' });
    const map = planByDay([largo, antes], '2027-07-01', '2027-07-31');
    expect([...map.keys()].sort()).toEqual(['2027-07-01', '2027-07-02']);
    expect(outsidePeriod([largo, antes], '2027-07-01', '2027-07-31').map((i) => i.title)).toEqual(['Antes']);
  });

  it('admite dos destinos el mismo día (viaje o grupo separado), ordenados por inicio', () => {
    const paris = item({ kind: 'destination', title: 'París', startDate: '2027-07-10', endDate: '2027-07-12' });
    const lyon = item({ kind: 'destination', title: 'Lyon', startDate: '2027-07-12', endDate: '2027-07-14' });
    const day = planByDay([lyon, paris], '2027-07-01', '2027-07-31').get('2027-07-12');
    expect(day?.destinations.map((d) => d.title)).toEqual(['París', 'Lyon']);
  });
});

describe('compareActivities', () => {
  it('ordena por hora y deja las sin hora al final', () => {
    const list = [
      item({ kind: 'activity', title: 'Sin hora', startDate: '2027-07-02' }),
      item({ kind: 'activity', title: 'Tarde', startDate: '2027-07-02', startTime: '18:00' }),
      item({ kind: 'activity', title: 'Mañana', startDate: '2027-07-02', startTime: '09:30' }),
    ];
    expect([...list].sort(compareActivities).map((a) => a.title)).toEqual(['Mañana', 'Tarde', 'Sin hora']);
  });
});

describe('utilidades', () => {
  it('da el mismo color al mismo destino aunque cambien tildes o mayúsculas', () => {
    expect(destinationColor('París')).toBe(destinationColor('paris '));
  });
  it('acorta la hora de Postgres', () => {
    expect(shortTime('09:30:00')).toBe('09:30');
    expect(shortTime(null)).toBeNull();
  });
});

describe('buildDestinationColors', () => {
  it('da un color distinto a cada destino, en orden, sin importar tildes ni mayúsculas', () => {
    const colors = buildDestinationColors(['Lisboa', 'Madrid', 'París', 'lisboa', 'paris']);
    expect(colors.size).toBe(3);
    expect(colors.get(destinationKey('Lisboa'))).toBe(DESTINATION_COLORS[0]);
    expect(colors.get(destinationKey('Madrid'))).toBe(DESTINATION_COLORS[1]);
    expect(colors.get(destinationKey('PARÍS'))).toBe(DESTINATION_COLORS[2]);
  });

  it('vuelve a empezar la paleta después del noveno destino', () => {
    const titles = Array.from({ length: DESTINATION_COLORS.length + 1 }, (_, i) => `Ciudad ${i}`);
    const colors = buildDestinationColors(titles);
    expect(colors.get(destinationKey(titles[DESTINATION_COLORS.length]))).toBe(DESTINATION_COLORS[0]);
  });
});

describe('destinationLanes', () => {
  it('mantiene el carril de un destino toda la semana y reparte de nuevo en la siguiente', () => {
    // Lisboa jue 1 → dom 4 de julio; Madrid dom 4 → mié 7 (el 4 es día de viaje).
    const lisboa = item({ kind: 'destination', title: 'Lisboa', startDate: '2027-07-01', endDate: '2027-07-04' });
    const madrid = item({ kind: 'destination', title: 'Madrid', startDate: '2027-07-04', endDate: '2027-07-07' });
    const lanes = destinationLanes([madrid, lisboa], '2027-06-15', '2027-08-15');
    expect(lanes.get('2027-06-28|Lisboa')).toBe(0);
    expect(lanes.get('2027-06-28|Madrid')).toBe(1);
    expect(lanes.get('2027-07-05|Madrid')).toBe(0);
    expect(lanes.has('2027-07-05|Lisboa')).toBe(false);
  });

  it('reusa un carril libre y abre otro solo si hace falta', () => {
    const a = item({ kind: 'destination', title: 'A', startDate: '2027-07-05', endDate: '2027-07-06' });
    const b = item({ kind: 'destination', title: 'B', startDate: '2027-07-07', endDate: '2027-07-08' });
    const c = item({ kind: 'destination', title: 'C', startDate: '2027-07-06', endDate: '2027-07-07' });
    const act = item({ kind: 'activity', title: 'Museo', startDate: '2027-07-06' });
    const lanes = destinationLanes([a, b, c, act], '2027-07-01', '2027-07-31');
    expect(lanes.get('2027-07-05|A')).toBe(0);
    expect(lanes.get('2027-07-05|C')).toBe(1);
    expect(lanes.get('2027-07-05|B')).toBe(0);
    expect(lanes.has('2027-07-05|Museo')).toBe(false);
  });

  it('ignora lo que queda fuera del período', () => {
    const fuera = item({ kind: 'destination', title: 'Roma', startDate: '2027-05-01', endDate: '2027-05-03' });
    expect(destinationLanes([fuera], '2027-07-01', '2027-07-31').size).toBe(0);
  });
});
