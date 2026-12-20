import { ChevronRight, Crown, Plus } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PageShell } from '@/components/page-shell';
import { JoinByCodeForm } from '@/components/trips-forms';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/misc';
import { getSessionUser, syncUser } from '@/lib/server/session';
import { listMyTrips } from '@/lib/server/trips';

export const metadata = { title: 'Mis viajes' };

export default async function TripsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/auth/sign-in?next=/viajes');
  await syncUser(user);
  const trips = await listMyTrips(user.id);

  return (
    <PageShell user={user}>
      <h1 className="text-2xl font-bold">Hola, {user.name.split(' ')[0]} 👋</h1>
      <p className="mt-1 text-muted-foreground">{trips.length ? 'Tus viajes' : 'Crea un viaje o únete al de tus amigos.'}</p>

      {trips.length ? (
        <ul className="mt-5 space-y-2.5">
          {trips.map((t) => (
            <li key={t.id}>
              <Link href={`/v/${t.id}`}>
                <Card className="flex items-center gap-3 hover:bg-muted/30">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl text-lg text-white" style={{ background: t.color }}>
                    ✈️
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{t.name}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      {t.memberCount} {t.memberCount === 1 ? 'persona' : 'personas'}
                      {t.role === 'organizer' ? (
                        <>
                          {' · '}
                          <Crown className="size-3" /> organizas
                        </>
                      ) : null}
                    </span>
                  </span>
                  <ChevronRight className="size-5 text-muted-foreground" />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-6 space-y-4">
        <Button asChild size="lg" className="w-full">
          <Link href="/viajes/nuevo">
            <Plus /> Crear un viaje
          </Link>
        </Button>
        <Card className="space-y-2">
          <p className="text-sm font-medium">¿Te invitaron? Ingresa el código</p>
          <JoinByCodeForm />
          {trips.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              ¿Quieres probar la app primero? Usa el código <span className="font-mono font-semibold">DEMO27</span> para entrar al viaje de
              demostración.
            </p>
          ) : null}
        </Card>
      </div>
    </PageShell>
  );
}
