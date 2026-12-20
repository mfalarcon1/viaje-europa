import Image from 'next/image';
import Link from 'next/link';
import { initials } from '@/lib/constants';
import type { SessionUser } from '@/lib/server/session';

/** Marco para las páginas fuera de un viaje (mis viajes, perfil, unirse…). */
export function PageShell({
  user,
  children,
  wide = false,
}: {
  user?: SessionUser | null;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b bg-card/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className={`mx-auto flex h-14 items-center gap-3 px-4 ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
          <Link href={user ? '/viajes' : '/'} className="flex items-center gap-2 font-semibold">
            <Image src="/icons/icon-192.png" alt="" width={28} height={28} className="rounded-lg" />
            Europa 27
          </Link>
          <div className="flex-1" />
          {user ? (
            <Link href="/perfil" aria-label="Mi perfil" className="rounded-full">
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.image} alt="" referrerPolicy="no-referrer" className="size-8 rounded-full object-cover" />
              ) : (
                <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {initials(user.name)}
                </span>
              )}
            </Link>
          ) : null}
        </div>
      </header>
      <main className={`mx-auto px-4 pb-16 pt-5 ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>{children}</main>
    </div>
  );
}

export function LegalFooter() {
  return (
    <footer className="mt-10 flex justify-center gap-4 text-xs text-muted-foreground">
      <Link href="/terminos" className="hover:underline">
        Términos
      </Link>
      <Link href="/privacidad" className="hover:underline">
        Privacidad
      </Link>
    </footer>
  );
}
