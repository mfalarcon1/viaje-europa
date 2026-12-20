import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/auth/auth-buttons';
import { LegalFooter, PageShell } from '@/components/page-shell';
import { Card } from '@/components/ui/misc';
import { initials } from '@/lib/constants';
import { getSessionUser } from '@/lib/server/session';

export const metadata = { title: 'Mi perfil' };

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect('/auth/sign-in?next=/perfil');
  return (
    <PageShell user={user}>
      <Card className="flex flex-col items-center text-center">
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.image} alt="" referrerPolicy="no-referrer" className="size-20 rounded-full object-cover" />
        ) : (
          <span className="grid size-20 place-items-center rounded-full bg-primary text-2xl font-semibold text-primary-foreground">
            {initials(user.name)}
          </span>
        )}
        <h1 className="mt-3 text-xl font-semibold">{user.name}</h1>
        {user.email ? <p className="text-sm text-muted-foreground">{user.email}</p> : null}
        <p className="mt-3 text-xs text-muted-foreground">
          Tu nombre y foto vienen de tu cuenta de Google. Tu color y emoji se eligen en cada viaje, en la pestaña Grupo.
        </p>
      </Card>
      <div className="mt-4 space-y-2">
        <Link href="/viajes" className="block rounded-2xl border bg-card px-4 py-3 font-medium hover:bg-muted/40">
          Mis viajes
        </Link>
        <SignOutButton />
      </div>
      <LegalFooter />
    </PageShell>
  );
}
