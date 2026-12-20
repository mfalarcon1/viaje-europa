import { CalendarDays, Heart, MapPin } from 'lucide-react';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { GoogleSignInButton } from '@/components/auth/auth-buttons';
import { LegalFooter } from '@/components/page-shell';
import { getSessionUser } from '@/lib/server/session';

export default async function LandingPage() {
  const user = await getSessionUser();
  if (user) redirect('/viajes');

  const features = [
    { icon: CalendarDays, title: 'Fechas en común', text: 'Cada uno marca cuándo puede y la app encuentra las ventanas donde coinciden más.' },
    { icon: MapPin, title: 'Mapa compartido', text: 'Ciudades y lugares de todos en un mismo mapa de Google, con votos y comentarios.' },
    { icon: Heart, title: 'Wishlists', text: 'Lo imprescindible de cada uno, los “yo también” y el ranking de ciudades del grupo.' },
  ];

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-10 pt-[calc(3rem+env(safe-area-inset-top))]">
      <Image src="/icons/icon-192.png" alt="" width={64} height={64} className="rounded-2xl shadow-lg" priority />
      <h1 className="mt-6 text-[32px] font-bold leading-tight tracking-tight">Organicen el viaje a Europa 2027</h1>
      <p className="mt-3 text-[17px] leading-relaxed text-muted-foreground">
        Para grupos de amigos con fechas distintas: no todos hacen todo el viaje, y está bien.
      </p>
      <div className="mt-8">
        <GoogleSignInButton />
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
