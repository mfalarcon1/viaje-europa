import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { trips } from '@/db/schema';
import { formatDMY, tripBounds, type ISODate } from '@/lib/dates';
import { badRequest, notFound } from './http';

export interface TripPeriod {
  year: number;
  startDate: ISODate | null;
  endDate: ISODate | null;
}

export function tripPeriodQuery(tripId: string) {
  return db
    .select({ year: trips.year, startDate: trips.startDate, endDate: trips.endDate })
    .from(trips)
    .where(eq(trips.id, tripId))
    .limit(1);
}

/** Exige que [start, end] caiga dentro del período del viaje (o de su año, si no hay período). */
export function assertWithinTrip(trip: TripPeriod | undefined, start: ISODate, end: ISODate): void {
  if (!trip) throw notFound('Viaje no encontrado.');
  const bounds = tripBounds(trip);
  if (start < bounds.start || end > bounds.end) {
    throw badRequest(
      trip.startDate
        ? `Las fechas deben estar entre el ${formatDMY(bounds.start)} y el ${formatDMY(bounds.end)}.`
        : `Las fechas deben estar dentro de ${trip.year}.`,
    );
  }
}
