import Link from 'next/link';

/** Contenedor de las páginas de términos y privacidad. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 pb-16 pt-[calc(2rem+env(safe-area-inset-top))]">
      <Link href="/" className="text-sm text-muted-foreground hover:underline">
        ← Europa 27
      </Link>
      <h1 className="mt-4 text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Última actualización: {updated}</p>
      <div className="mt-6 space-y-5 text-[15px] leading-relaxed [&_a]:underline [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
        {children}
      </div>
    </main>
  );
}

export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || null;
