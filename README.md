# Europa 27 — app para organizar el viaje a Europa 2027

PWA mobile-first para que un grupo de 4–10 amigos organice un viaje por varias ciudades de Europa cuando no todos
pueden las mismas fechas. Español de Chile, fechas `dd-mm-aaaa`, semanas de lunes a domingo.

**Fase 1 (MVP) lista:** login con Google, viajes e invitaciones (link/código, roles organizador/integrante, color y
avatar por persona, ciudad de llegada y regreso), disponibilidad (rangos disponible/tal vez con nota, heatmap del grupo
filtrable, buscador de ventanas, aviso de quién falta), mapa compartido (ciudades y lugares, 9 categorías, votos “me
gusta”/“imperdible”, comentarios, fotos, eventos con fechas, filtros, clustering, vista lista, abrir en Google Maps) y
wishlists (prioridades, “yo también”, vincular o convertir en pin, ranking de ciudades del grupo).

- Producción: https://viaje-europa-2027.vercel.app
- Probar sin crear nada: entra con Google y únete con el código **`DEMO27`** (viaje demo con 5 personas, fechas, pins y deseos).

## Stack

Next.js 16 (App Router, `proxy.ts`) · React 19 · TypeScript · Tailwind 4 + componentes estilo shadcn/ui (Radix) ·
TanStack Query · Neon Postgres + Drizzle ORM (migraciones versionadas) · Neon Auth (Better Auth administrado, Google) ·
Google Maps JS con `@vis.gl/react-google-maps` (Advanced Markers + Map ID, nunca `google.maps.Marker`) · Places API (New)
con `PlaceAutocompleteElement` · Vercel (funciones en `gru1`, Blob para fotos, cron diario) · Vitest + PGlite.

## Desarrollo local

Requisitos: Node 20.9 o superior (recomendado 22).

```bash
npm install
npx vercel link                    # elige el proyecto viaje-europa-2027
npx vercel env pull .env.local     # baja las variables (BD, auth, etc.) desde Vercel
npm run dev                        # http://localhost:3000
```

Sin la CLI de Vercel: copia `.env.example` a `.env.local` y completa los valores (los mismos del proyecto en Vercel).

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Migraciones (solo en producción de Vercel) + build de Next |
| `npm test` | Tests de dominio: ventanas, pintado de rangos, ranking, ciudades |
| `npm run typecheck` | TypeScript sin emitir |
| `npm run db:check` | Valida migraciones, seed, triggers y restricciones en un Postgres en memoria (PGlite) |
| `npm run db:generate` | Genera una migración nueva desde `src/db/schema.ts` |
| `npm run db:migrate` | Aplica migraciones pendientes a `DATABASE_URL` |
| `npm run db:seed` | Recrea el viaje demo (`DEMO27`); es idempotente |

> Neon Auth permite `localhost`, así que el login con Google funciona en local contra la misma base de datos.
> Ojo: local y producción comparten la base; para separar, crea un branch en Neon y usa su `DATABASE_URL` y `NEON_AUTH_BASE_URL`.

## Configuración

### Neon (base de datos y login)

- Proyecto `viaje-europa-2027` (región AWS São Paulo, Postgres 18), branch `main`, base `neondb`.
- Migraciones en `drizzle/`: `0000_init.sql` (generada) y `0001_constraints_and_triggers.sql` (FKs compuestas con
  `ON DELETE SET NULL (columna)` y triggers que suben `trips.version` en cada cambio, usado para sincronizar).
- En Vercel el build de producción corre `scripts/migrate.mjs`, así que una migración nueva se aplica sola al deployar.
- Login: Neon Auth con Google. **Hoy usa las credenciales compartidas de Neon**, que Neon recomienda solo para
  desarrollo (la pantalla de Google muestra “Neon”). Antes de invitar al grupo, crea tus credenciales:
  1. Google Cloud → *APIs y servicios → Credenciales → Crear ID de cliente OAuth* (tipo **Aplicación web**).
  2. URI de redireccionamiento autorizado: `{NEON_AUTH_BASE_URL}/callback/google`
     (`https://ep-ancient-hall-b6pw0r2j.neonauth.c-2.sa-east-1.aws.neon.tech/neondb/auth/callback/google`).
  3. Pantalla de consentimiento: nombre “Europa 27”, correo de soporte y dominio autorizado `vercel.app` (o el tuyo).
     En modo *Testing* solo entran los correos que agregues como usuarios de prueba; publícala para que entre cualquiera
     (con los permisos básicos email/perfil no requiere verificación).
  4. Neon Console → proyecto → *Settings → Auth → OAuth providers*: quita Google (claves compartidas) y vuelve a
     agregarlo con tu Client ID y Client Secret (o `neon neon-auth oauth-provider update --provider-id google ...`).
- *Trusted domains* de Neon Auth: el dominio de producción ya está agregado. Si usas un dominio propio, agrégalo también.

### Google Maps Platform

El mapa, la búsqueda y la vista de lugares necesitan una key. Sin ella todo funciona en **vista lista**.

1. Google Cloud → crea un proyecto y asócialo a una cuenta de facturación (Maps lo exige, aunque el uso del grupo cabe
   holgado en la cuota gratis mensual: 10.000 cargas de mapa y 10.000 sesiones de autocompletado aprox.).
2. Habilita **Maps JavaScript API** y **Places API (New)**.
3. *Google Maps Platform → Map management → Create Map ID*: tipo JavaScript, **Vector**. Ese es `NEXT_PUBLIC_GOOGLE_MAP_ID`.
4. *Credenciales → Crear API key* (navegador) → `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, con restricciones:
   - Sitios web: `https://viaje-europa-2027.vercel.app/*`, `http://localhost:3000/*` (y tu dominio, si tienes).
   - APIs: solo Maps JavaScript API y Places API (New).
5. (Opcional) Segunda key para el cron → `GOOGLE_MAPS_SERVER_KEY`, restringida solo a Places API (New).
6. *Presupuestos y alertas*: crea un presupuesto bajo (p. ej. USD 5) con alertas, y si quieres pon cuotas diarias por API.

Términos de Google que la app respeta: los títulos de los lugares los escribe el grupo (no se guardan nombres ni
direcciones de Google); se guarda el `place_id` (permitido indefinidamente) y las coordenadas máximo 30 días: el cron
diario las refresca a los 25 días con la key de servidor y las borra a los 29; si no hay key de servidor, el mapa las
vuelve a pedir solo al abrirse. La atribución de Google la muestran el mapa y el buscador. Términos y privacidad de la
app (`/terminos`, `/privacidad`) incorporan los de Google.

### Vercel

Proyecto `viaje-europa-2027` (Hobby), funciones en `gru1` (São Paulo, junto a la base de datos).

| Variable | Valor |
| --- | --- |
| `DATABASE_URL` | Connection string *pooled* de Neon |
| `NEON_AUTH_BASE_URL` | Auth URL del branch |
| `NEON_AUTH_COOKIE_SECRET` | 32+ caracteres aleatorios (`openssl rand -base64 32`) |
| `CRON_SECRET` | Aleatorio; Vercel lo manda como `Bearer` al cron |
| `NEXT_PUBLIC_APP_URL` | `https://viaje-europa-2027.vercel.app` |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAP_ID`, `GOOGLE_MAPS_SERVER_KEY` | De Google Cloud (arriba) |
| `BLOB_READ_WRITE_TOKEN` | Lo crea el Blob store conectado al proyecto (fotos) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Opcional: correo de contacto en términos y privacidad |

Las variables `NEXT_PUBLIC_*` se incrustan al compilar: después de cambiarlas hay que hacer **Redeploy**.

**GitHub:** el primer deploy se subió directo. Para deploys automáticos en cada push:

```bash
git init && git add . && git commit -m "Fase 1"
git branch -M main
git remote add origin https://github.com/<tu-usuario>/viaje-europa-2027.git   # repo vacío y privado creado antes en GitHub
git push -u origin main
```

Luego en Vercel → proyecto → *Settings → Git → Connect Git Repository*.

## Arquitectura

```
app/                 páginas (App Router) y API (app/api/**/route.ts)
  v/[tripId]/        pantallas del viaje: inicio, fechas (mis fechas, grupo, ventanas), mapa, deseos, grupo
src/domain/          lógica pura y testeada: disponibilidad (pintado, ventanas, heatmap), ranking, ciudades
src/db/              esquema Drizzle y cliente Neon (HTTP)
src/lib/server/      sesión, autorización (tripRoute), validación (Zod), bundle del viaje, actividad
src/components/      UI por pantalla + primitivas en ui/
drizzle/             migraciones SQL versionadas
scripts/             migrate, seed, validación SQL con PGlite
```

- **Autorización en el servidor:** toda ruta de un viaje pasa por `tripRoute()` (sesión → membresía → rol); si no eres
  integrante el viaje responde 404. Las FKs compuestas `(trip_id, id)` impiden referencias cruzadas entre viajes.
  Las mutaciones exigen mismo origen.
- **Sincronización sin recargar:** un trigger sube `trips.version` en cada cambio; el cliente consulta
  `/api/trips/:id/version` cada 15 s solo con la pestaña visible (y al volver a ella) y recarga los datos si cambió.
  Las acciones propias son optimistas.
- **Fechas** como `DATE` (sin zona horaria) y lógica de días en UTC.

## Próximas fases

- **Fase 2:** itinerario por paradas con validación, Gantt de quién está dónde, transportes, alojamientos, plan del día, encuestas.
- **Fase 3:** gastos multi-moneda con transferencias mínimas, feed y notificaciones, exportar `.ics`/KML, modo viaje offline, sugerencia de ruta.
