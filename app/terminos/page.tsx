import Link from 'next/link';
import { CONTACT_EMAIL, LegalPage } from '@/components/legal/legal-page';

export const metadata = { title: 'Términos de uso' };

export default function TermsPage() {
  return (
    <LegalPage title="Términos de uso" updated="20-12-2026">
      <p>
        Europa 27 es una app personal y sin fines comerciales para que un grupo de amigos organice un viaje: fechas, lugares y
        deseos. Al usarla aceptas estos términos.
      </p>

      <h2>Tu cuenta</h2>
      <ul>
        <li>Entras con tu cuenta de Google. Eres responsable de lo que se haga desde tu sesión.</li>
        <li>Solo las personas de un viaje ven su contenido. Comparte el link de invitación solo con quien quieras sumar.</li>
      </ul>

      <h2>Lo que publicas</h2>
      <ul>
        <li>
          Puedes subir textos, links y fotos. Debes tener derecho a usarlos y no pueden ser ilegales, ofensivos ni datos sensibles de
          otras personas.
        </li>
        <li>Quienes organizan un viaje pueden borrar contenido del grupo y sacar personas.</li>
        <li>Si sales de un viaje, tus lugares y comentarios quedan para el grupo; tus fechas, votos y deseos se borran.</li>
      </ul>

      <h2>Google Maps</h2>
      <p>
        El mapa y la búsqueda de lugares usan Google Maps. Al usar esas funciones aceptas los{' '}
        <a href="https://maps.google.com/help/terms_maps/" target="_blank" rel="noreferrer">
          Términos Adicionales de Servicio de Google Maps / Google Earth
        </a>{' '}
        y la{' '}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
          Política de Privacidad de Google
        </a>
        . La información de lugares (horarios, direcciones) puede cambiar: confírmala antes de ir.
      </p>

      <h2>Sin garantías</h2>
      <p>
        La app se entrega “tal cual”, sin garantías de disponibilidad ni de exactitud. No reemplaza reservas, pasajes ni
        confirmaciones oficiales. Podemos cambiar o cerrar la app y estos términos; si el cambio es importante, lo avisaremos en la
        app.
      </p>

      <h2>Contacto</h2>
      <p>
        {CONTACT_EMAIL ? (
          <>
            Escríbenos a <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </>
        ) : (
          'Escríbele a quien administra esta app.'
        )}{' '}
        Revisa también la <Link href="/privacidad">política de privacidad</Link>.
      </p>
    </LegalPage>
  );
}
