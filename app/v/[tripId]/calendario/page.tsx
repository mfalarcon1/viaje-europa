import { Suspense } from 'react';
import { CalendarScreen } from '@/components/calendar/calendar-screen';

export const metadata = { title: 'Calendario' };

export default function CalendarPage() {
  // useSearchParams (?dia=, ?agregar=) necesita un límite de Suspense.
  return (
    <Suspense fallback={null}>
      <CalendarScreen />
    </Suspense>
  );
}
