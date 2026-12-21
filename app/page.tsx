import { CalendarDays, Heart, MapPin } from 'lucide-react';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { SignInOptions, SignOutButton } from '@/components/auth/auth-buttons';
import { LegalFooter, PageShell } from '@/components/page-shell';
import { Card } from '@/components/ui/misc';
import { signInMethods } from '@/lib/auth/server';
import { getSessionUser, syncUser } from '@/lib/server/session';
import { getMyTripId, getSoleOrganizerName } from '@/lib/server/trips';

export default async function LandingPage() {
  const user = await getSessionUser();

  if (user) {
    await syncUser(user);
    const tripId = await getMyTripId(user.id);
    if (tripId) redirect(`/v/${tripId}`);

    // Entró sin el link de invitación: no hay viajes que crear ni códigos que escribir.
    const organizer = await getSoleOrganizerName();
    const who = organizer ? organizer.split(' ')[0] : 'quien organiza el viaje';
    return (
      <PageShell user={user}>
        <Card className="mt-6 text-center">
          <p className="text-4xl" aria-hidden>
            ✉️
          </p>
          <h1 className="mt-3 text-lg font-semibold">Todavía no estás en el viaje</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Pídele el link a {who}. Al abrirlo quedas dentro automáticamente.
          </p>
        </Card>
        <p className="mt-6 text-center text-xs text-muted-foreground">Entraste como {user.email ?? user.name}.</p>
        <div className="mx-auto mt-3 max-w-60">
          <SignOutButton />
        </div>
      </PageShell>
    );
  }

  const features = [
    { icon: CalendarDays, title: 'Tus fechas', text: 'Cada uno marca los días que puede. No todos tienen que hacer todo el viaje.' },
    { icon: MapPin, title: 'Calendario y mapa', text: 'Cualquiera fija destinos y actividades por día, y suma lugares al mapa del grupo.' },
    { icon: Heart, title: 'Wishlists', text: 'Lo imprescindible de cada uno, los “yo también” y el ranking de ciudades.' },
  ];

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-10 pt-[calc(3rem+env(safe-area-inset-top))]">
      <Image src="/icons/icon-192.png" alt="" width={64} height={64} className="rounded-2xl shadow-lg" priority />
      <h1 className="mt-6 text-[32px] font-bold leading-tight tracking-tight">Organicemos el viaje a Europa 2027</h1>
      <p className="mt-3 text-[17px] leading-relaxed text-muted-foreground">
        Si te llegó el link de invitación, ábrelo para entrar directo al viaje.
      </p>
      <div className="mt-8">
        <SignInOptions methods={signInMethods} />
      </div>
      <ul className="mt-10 space-y-5">
        {features.map((f) => (
          <li key={f.title} className="flex gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-card shadow-sm">
              <f.icon className="size-5" />
            </span>
            <span>
              <span className="block font-semibold">{f.title}</span>
              <span className="block text-sm leading-relaxed text-muted-foreground">{f.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex-1" />
      <LegalFooter />
    </main>
  );
}
