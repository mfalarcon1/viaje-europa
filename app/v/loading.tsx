import { Skeleton } from '@/components/ui/misc';

export default function TripLoading() {
  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col">
      <div className="flex h-14 items-center gap-3 border-b bg-card px-4 pt-[env(safe-area-inset-top)]">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="flex-1 space-y-4 p-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-20" />
        <Skeleton className="h-44" />
      </div>
      <div className="h-16 border-t bg-card" />
    </div>
  );
}
