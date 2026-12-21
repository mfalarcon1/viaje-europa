import Link from 'next/link';
import { CONTACT_EMAIL, LegalPage } from '@/components/legal/legal-page';

export const metadata = { title: 'Privacidad' };

export default function PrivacyPage() {
  return (
    <LegalPage title="Política de privacidad" updated="21-12-2026">
      <p>Esta página explica qué datos guarda Europa 27, para qué y cómo puedes borrarlos.</p>

      <h2>Qué guardamos</h2>
      <ul>
        <li>
          <strong>De tu cuenta:</strong> nombre y email, y si entras con Google también la dirección de tu foto de perfil. No
          accedemos a tu Gmail, Drive ni contactos.
        </li>
        <li>
          <strong>Lo que cargas en cada viaje:</strong> tu disponibilidad y notas, ciudad de origen y regreso, lugares, votos,
          comentarios, deseos y fotos.
        </li>
        <li>
          <strong>De Google Maps:</strong> el identificador de cada lugar (place ID) y sus coordenadas. Las coordenadas de lugares de
          Google se actualizan o se borran a los 30 días, como exigen sus términos. Los nombres de los lugares los escribe el grupo.
        </li>
      </ul>

      <h2>Quién lo ve</h2>
      <ul>
        <li>Solo las personas que integran cada viaje ven su contenido.</li>
        <li>
          Las fotos se guardan con direcciones largas y difíciles de adivinar, pero quien tenga el link de una foto puede verla. No
          subas fotos privadas o sensibles.
        </li>
        <li>No vendemos ni compartimos tus datos con fines publicitarios. No usamos analítica ni publicidad.</li>
      </ul>

      <h2>Proveedores</h2>
      <ul>
        <li>Neon: base de datos, incluidas las sesiones iniciadas (servidores en São Paulo, Brasil).</li>
        <li>Vercel: aloja la app y las fotos.</li>
        <li>
          Google: inicio de sesión con Google, el correo con tu código si entras por correo (sale desde Gmail) y los mapas. Su
          uso se rige por la{' '}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
            Política de Privacidad de Google
          </a>{' '}
          y los{' '}
          <a href="https://maps.google.com/help/terms_maps/" target="_blank" rel="noreferrer">
            Términos de Google Maps
          </a>
          .
        </li>
      </ul>

      <h2>Cookies</h2>
      <p>
        Usamos solo las cookies necesarias para mantener tu sesión iniciada. El mapa de Google puede usar las suyas, según la
        política de Google.
      </p>

      <h2>Borrar tus datos</h2>
      <ul>
        <li>Al salir de un viaje se borran tus fechas, votos y deseos de ese viaje.</li>
        <li>Quien organiza puede eliminar el viaje completo, con todo su contenido.</li>
        <li>
          Para borrar tu cuenta y todo lo que hayas publicado,{' '}
          {CONTACT_EMAIL ? (
            <>
              escribe a <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </>
          ) : (
            'escríbele a quien administra esta app'
          )}
          .
        </li>
      </ul>
      <p>
        Ver también los <Link href="/terminos">términos de uso</Link>.
      </p>
    </LegalPage>
  );
}
