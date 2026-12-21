import Image from 'next/image';
import { redirect } from 'next/navigation';
import { SignInOptions } from '@/components/auth/auth-buttons';
import { LegalFooter } from '@/components/page-shell';
import { signInMethods } from '@/lib/auth/server';
import { safeNext } from '@/lib/safe-next';
import { getSessionUser } from '@/lib/server/session';

export const metadata = { title: 'Entrar' };

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const user = await getSessionUser();
  if (user) redirect(next);
  const error = params.error;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-5 py-10 text-center">
      <Image src="/icons/icon-192.png" alt="" width={56} height={56} className="rounded-2xl shadow-md" />
      <h1 className="mt-5 text-2xl font-bold">Entra para seguir</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {signInMethods.emailCode ? 'Con Google o con un código a tu correo.' : 'Con tu cuenta de Google.'} Solo lo usamos para
        identificarte en el grupo.
      </p>
      {error ? (
        <p className="mt-4 w-full rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
          No pudimos completar el inicio de sesión. Intenta de nuevo.
        </p>
      ) : null}
      <div className="mt-6 w-full">
        <SignInOptions methods={signInMethods} next={next} />
      </div>
      <LegalFooter />
    </main>
  );
}
