import { notFound, redirect } from 'next/navigation';
import { TripShell } from '@/components/trip/trip-shell';
import { getMembership } from '@/lib/server/authz';
import { getTripBundle } from '@/lib/server/bundle';
import { getSessionUser, syncUser } from '@/lib/server/session';
import { isUuid } from '@/lib/utils';

export const metadata = { title: 'Viaje' };

/**
 * Todas las pantallas de un viaje pasan por aquí: sesión → membresía → datos.
 * Si no eres integrante, el viaje "no existe" (404), igual que en la API.
 */
export default async function TripLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=${encodeURIComponent(`/v/${tripId}`)}`);
  if (!isUuid(tripId)) notFound();
  await syncUser(user);
  const membership = await getMembership(tripId, user.id);
  if (!membership) notFound();
  const bundle = await getTripBundle(tripId, user.id);
  return <TripShell initialBundle={bundle}>{children}</TripShell>;
}
