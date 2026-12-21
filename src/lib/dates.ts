/**
 * Fechas "de calendario" (sin hora) como strings 'AAAA-MM-DD'.
 * Toda la aritmética se hace con números de día UTC para que nunca haya desfases por zona horaria.
 */
export type ISODate = string;

const MS_DAY = 86_400_000;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
/** Semana de lunes a domingo. */
export const WEEKDAYS_SHORT = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const pad2 = (n: number) => String(n).padStart(2, '0');

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string') return false;
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

export function makeISO(year: number, month1: number, day: number): ISODate {
  return `${year}-${pad2(month1)}-${pad2(day)}`;
}

export function toDayNumber(d: ISODate): number {
  const [y, m, dd] = d.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, dd) / MS_DAY);
}

export function fromDayNumber(n: number): ISODate {
  const dt = new Date(n * MS_DAY);
  return makeISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromDayNumber(toDayNumber(d) + n);
}

/** Días desde `a` hasta `b` (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return toDayNumber(b) - toDayNumber(a);
}

/** Cantidad de días de un rango inclusivo. */
export function rangeLength(start: ISODate, end: ISODate): number {
  return diffDays(start, end) + 1;
}

export function compareISO(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function minISO(a: ISODate, b: ISODate): ISODate {
  return a <= b ? a : b;
}

export function maxISO(a: ISODate, b: ISODate): ISODate {
  return a >= b ? a : b;
}

/** 0 = lunes … 6 = domingo. El 01-01-1970 (día 0) fue jueves. */
export function weekdayIndex(d: ISODate): number {
  return (((toDayNumber(d) + 3) % 7) + 7) % 7;
}

/** Lunes de la semana de un día (las semanas van de lunes a domingo). */
export function weekStart(d: ISODate): ISODate {
  return addDays(d, -weekdayIndex(d));
}

export function yearOf(d: ISODate): number {
  return Number(d.slice(0, 4));
}

export function yearBounds(year: number): { start: ISODate; end: ISODate } {
  return { start: makeISO(year, 1, 1), end: makeISO(year, 12, 31) };
}

/** Días que abarca el viaje: su período si está definido; si no, el año completo. */
export function tripBounds(trip: { year: number; startDate: ISODate | null; endDate: ISODate | null }): {
  start: ISODate;
  end: ISODate;
} {
  return trip.startDate && trip.endDate ? { start: trip.startDate, end: trip.endDate } : yearBounds(trip.year);
}

/** Meses que toca un rango, en orden: [{ year: 2027, month: 6 }, { year: 2027, month: 7 }, …]. */
export function monthsBetween(start: ISODate, end: ISODate): { year: number; month: number }[] {
  const out: { year: number; month: number }[] = [];
  let y = yearOf(start);
  let m = Number(start.slice(5, 7));
  const endKey = yearOf(end) * 12 + Number(end.slice(5, 7));
  while (y * 12 + m <= endKey) {
    out.push({ year: y, month: m });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

export function eachDay(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let n = toDayNumber(start), e = toDayNumber(end); n <= e; n++) out.push(fromDayNumber(n));
  return out;
}

/** Celdas de un mes para una grilla lunes→domingo (null = celda vacía). */
export function monthGrid(year: number, month1: number): (ISODate | null)[] {
  const first = makeISO(year, month1, 1);
  const lead = weekdayIndex(first);
  const total = daysInMonth(year, month1);
  const cells: (ISODate | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= total; d++) cells.push(makeISO(year, month1, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** dd-mm-aaaa */
export function formatDMY(d: ISODate): string {
  const [y, m, dd] = d.split('-');
  return `${dd}-${m}-${y}`;
}

/** "12 jun" */
export function formatDayMonth(d: ISODate): string {
  const [, m, dd] = d.split('-').map(Number);
  return `${dd} ${MONTHS_SHORT[m - 1]}`;
}

/** "sábado 12 de junio de 2027" */
export function formatLong(d: ISODate): string {
  const [y, m, dd] = d.split('-').map(Number);
  return `${WEEKDAYS[weekdayIndex(d)]} ${dd} de ${MONTHS[m - 1]} de ${y}`;
}

/** "12 → 20 jun" o "28 jun → 3 jul" (sin año). */
export function formatRangeShort(start: ISODate, end: ISODate): string {
  if (start === end) return formatDayMonth(start);
  const [, m1, d1] = start.split('-').map(Number);
  const [, m2] = end.split('-').map(Number);
  if (m1 === m2) return `${d1} → ${formatDayMonth(end)}`;
  return `${formatDayMonth(start)} → ${formatDayMonth(end)}`;
}

/** "sáb 12 jun" */
export function formatWeekdayShort(d: ISODate): string {
  return `${WEEKDAYS[weekdayIndex(d)].slice(0, 3)} ${formatDayMonth(d)}`;
}

/** "12-06-2027 → 20-06-2027" */
export function formatRangeDMY(start: ISODate, end: ISODate): string {
  return start === end ? formatDMY(start) : `${formatDMY(start)} → ${formatDMY(end)}`;
}

/** Fecha de hoy en una zona horaria (por defecto Chile). */
export function todayISO(timeZone = 'America/Santiago'): ISODate {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  );
}

/** "hace 5 min", "hace 2 h", "ayer", "12 jun" — para el feed de actividad. */
export function formatRelative(isoTimestamp: string, now = new Date()): string {
  const t = new Date(isoTimestamp).getTime();
  const sec = Math.max(0, Math.round((now.getTime() - t) / 1000));
  if (sec < 60) return 'recién';
  const min = Math.round(sec / 60);
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const days = Math.round(h / 24);
  if (days === 1) return 'ayer';
  if (days < 7) return `hace ${days} días`;
  const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(t));
  return formatDayMonth(local);
}
