import { Skeleton } from '@/components/ui/misc';

export default function TripsLoading() {
  return (
    <div className="mx-auto max-w-lg space-y-3 px-4 pt-20">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-4 h-[72px]" />
      <Skeleton className="h-[72px]" />
      <Skeleton className="h-12" />
    </div>
  );
}
