import type { ISODate } from '@/lib/dates';

export type AvailabilityStatus = 'available' | 'maybe';

export interface AvailabilityRange {
  id?: string;
  startDate: ISODate;
  endDate: ISODate;
  status: AvailabilityStatus;
  note: string | null;
}

export interface PersonRanges {
  userId: string;
  ranges: Pick<AvailabilityRange, 'startDate' | 'endDate' | 'status'>[];
}
