import type { Metadata, Viewport } from 'next';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Europa 27 · Organiza el viaje', template: '%s · Europa 27' },
  description: 'Encuentren fechas en común, armen un mapa compartido y junten sus wishlists para el viaje a Europa 2027.',
  applicationName: 'Europa 27',
  appleWebApp: { capable: true, title: 'Europa 27', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#0f172a',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL">
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
