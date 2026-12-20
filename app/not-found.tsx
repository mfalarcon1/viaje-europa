import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-6 text-center">
      <p className="text-5xl" aria-hidden>
        🧭
      </p>
      <h1 className="mt-4 text-xl font-semibold">No encontramos esta página</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Puede que el link esté mal, que el viaje se haya eliminado o que no seas parte de él.
      </p>
      <Button asChild className="mt-6">
        <Link href="/viajes">Ir a mis viajes</Link>
      </Button>
    </main>
  );
}
