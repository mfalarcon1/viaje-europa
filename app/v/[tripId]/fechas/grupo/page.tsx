import { Suspense } from 'react';
import { GroupHeatmap } from '@/components/dates/group-heatmap';

export const metadata = { title: 'Fechas del grupo' };

export default function GroupDatesPage() {
  return (
    <Suspense fallback={null}>
      <GroupHeatmap />
    </Suspense>
  );
}
