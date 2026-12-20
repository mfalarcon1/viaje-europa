import { redirect } from 'next/navigation';
import { PageShell } from '@/components/page-shell';
import { NewTripForm } from '@/components/trips-forms';
import { getSessionUser } from '@/lib/server/session';

export const metadata = { title: 'Nuevo viaje' };

export default async function NewTripPage() {
  const user = await getSessionUser();
  if (!user) redirect('/auth/sign-in?next=/viajes/nuevo');
  return (
    <PageShell user={user}>
      <h1 className="mb-1 text-2xl font-bold">Nuevo viaje</h1>
      <p className="mb-6 text-muted-foreground">Quedarás como organizador. Después invitas al resto con un link.</p>
      <NewTripForm />
    </PageShell>
  );
}
