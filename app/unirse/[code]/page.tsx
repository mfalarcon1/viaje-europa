import { Users } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignInOptions } from '@/components/auth/auth-buttons';
import { AutoJoin } from '@/components/join/auto-join';
import { LegalFooter, PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/misc';
import { signInMethods } from '@/lib/auth/server';
import { normalizeInviteCode } from '@/lib/invite';
import { getMembership } from '@/lib/server/authz';
import { getSessionUser } from '@/lib/server/session';
import { findTripByInviteCode } from '@/lib/server/trips';

export const metadata = { title: 'Invitación' };

/**
 * El link que comparte quien organiza. Sin sesión: entrar con Google o con código por correo (ambos vuelven
 * aquí). Con sesión: se une
 * solo y entra al viaje (sin escribir el código ni apretar "Unirme").
 */
export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const code = normalizeInviteCode(decodeURIComponent(rawCode));
  const [user, preview] = await Promise.all([getSessionUser(), findTripByInviteCode(code)]);

  if (preview && user) {
    const membership = await getMembership(preview.id, user.id);
    if (membership) redirect(`/v/${preview.id}`);
  }

  const organizer = preview?.organizerName ? preview.organizerName.split(' ')[0] : null;

  return (
    <PageShell user={user}>
      {!preview || !preview.inviteEnabled ? (
        <Card className="mt-6 text-center">
          <p className="text-4xl" aria-hidden>
            🔒
          </p>
          <h1 className="mt-3 text-lg font-semibold">{preview ? 'Esta invitación está desactivada' : 'Invitación no válida'}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {preview
              ? `Pídele a ${organizer ?? 'quien organiza'} que la vuelva a activar.`
              : 'El link está incompleto o fue cambiado. Pide el link nuevo a quien organiza el viaje.'}
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/">Ir al inicio</Link>
          </Button>
        </Card>
      ) : (
        <>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {organizer ? `${organizer} te invitó a` : 'Te invitaron a'}
          </p>
          <Card className="mt-3 text-center">
            <p className="text-4xl" aria-hidden>
              ✈️
            </p>
            <h1 className="mt-3 text-2xl font-bold">{preview.name}</h1>
            {preview.description ? <p className="mt-2 text-sm text-muted-foreground">{preview.description}</p> : null}
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <Users className="size-4" /> {preview.memberCount} {preview.memberCount === 1 ? 'persona' : 'personas'} en el viaje
            </p>
            <div className="mt-6">
              {user ? (
                <AutoJoin code={code} />
              ) : (
                <>
                  <SignInOptions methods={signInMethods} next={`/unirse/${code}`} googleLabel="Entrar con Google" askName />
                  <p className="mt-4 text-xs text-muted-foreground">Después de entrar quedas dentro del viaje automáticamente.</p>
                </>
              )}
            </div>
          </Card>
          {!user ? <LegalFooter /> : null}
        </>
      )}
    </PageShell>
  );
}
