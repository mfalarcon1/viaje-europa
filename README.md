# Europa 27 — app para organizar el viaje a Europa 2027

PWA mobile-first para que un grupo de amigos organice **un** viaje por varias ciudades de Europa cuando no todos
pueden las mismas fechas. Español de Chile, fechas `dd-mm-aaaa`, semanas de lunes a domingo.

La app es de un solo viaje y una sola persona organiza (quien lo creó). El resto entra por el link de invitación:

1. Quien organiza comparte `https://…/unirse/CODIGO` (pantalla **Grupo** → *Copiar link* o *Compartir*).
2. El amigo toca **Entrar con Google** (o **Entrar con código por correo**) y queda dentro del viaje solo (no escribe
   el código del viaje ni aprieta “Unirme”).
3. Llega a **Inicio**, con sus tres tareas y su avance: **Tus fechas**, **Lugares** y **Tu wishlist**.

Quien entra sin el link ve “Pídele el link a …”. Nadie más puede crear viajes ni volverse organizador.

| Pestaña | Qué tiene |
| --- | --- |
| Inicio | Saludo, las tres tareas con avance, quién falta por marcar días (con recordatorio por WhatsApp), el link de invitación (solo quien organiza, mientras el grupo es chico) y los destinos fijados. |
| Calendario | Los meses del viaje. Cada día muestra arriba una franja por persona que puede (de su color, más clara si es "tal vez", siempre en el mismo orden, así se ve de corrido quién va cuándo), después el destino como banda de color y abajo las actividades en un tono más suave. Tocar un día muestra quién puede, el destino y las actividades. **Cualquiera** fija destinos (ciudad + rango de días; un día puede tener dos) y agrega actividades (título o lugar del mapa, día y hora opcional), y puede editarlos o quitarlos. Vista **Mes** o **Lista**. |
| Marcar mis días (`/fechas`) | Elegir *Puedo*, *Tal vez* o *Quitar*, tocar el primer y el último día y listo: se guarda al tiro. Cada uno marca los períodos que quiera, así el calendario muestra qué subgrupo puede cada día. |
| Mapa | Igual que antes (ciudades y lugares, votos, comentarios, fotos, eventos, filtros, lista) y, en cada lugar, **Agregar al calendario**. |
| Deseos | Wishlists: míos, del grupo y ranking de ciudades. |
| Grupo (tocando las caras del encabezado) | Quiénes están y cuántos días marcó cada uno. Quien organiza además ve el link de invitación (activar, desactivar o cambiarlo), saca a alguien y define nombre, descripción y **período del viaje** (los meses del calendario). |

- Producción: https://viaje-europa-2027-one.vercel.app (push a `main` en GitHub despliega solo, ver Vercel abajo).
- Datos de prueba: `npm run db:seed` crea el viaje demo (`DEMO27`, 5 personas ficticias, fechas, pins, deseos y
  calendario) en una base **de prueba**; se entra abriendo `/unirse/DEMO27`.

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
| `npm test` | Tests de dominio: pintado de rangos, calendario (destinos y actividades por día, colores), fechas, ranking, ciudades |
| `npm run typecheck` | TypeScript sin emitir |
| `npm run db:check` | Valida migraciones, seed, triggers y restricciones en un Postgres en memoria (PGlite) |
| `npm run db:generate` | Genera una migración nueva desde `src/db/schema.ts` |
| `npm run db:migrate` | Aplica migraciones pendientes a `DATABASE_URL` |
| `npm run db:seed` | Recrea el viaje demo (`DEMO27`) en una base de prueba; es idempotente |

> Neon Auth permite `localhost`, así que el login con Google funciona en local contra la misma base de datos.
> Ojo: local y producción comparten la base; para separar, crea un branch en Neon y usa su `DATABASE_URL` y `NEON_AUTH_BASE_URL`.

## Configuración

### Neon (base de datos y login)

- Proyecto `viaje-europa-2027` (región AWS São Paulo, Postgres 18), branch `main`, base `neondb`.
- Migraciones en `drizzle/`: `0000_init.sql` (generada), `0001_constraints_and_triggers.sql` (FKs compuestas con
  `ON DELETE SET NULL (columna)` y triggers que suben `trips.version` en cada cambio, usado para sincronizar) y
  `0002_plan_calendar.sql` (solo agrega: tabla `plan_items` para destinos y actividades del calendario, con su trigger
  de versión, y el período opcional `trips.start_date`/`end_date`).
- En Vercel el build de producción corre `scripts/migrate.mjs`, así que una migración nueva se aplica sola al deployar.
- Base nueva sin viaje: no hay pantalla para crear viajes. Entra una vez con Google (así existe tu fila en `users`) y
  crea el viaje con SQL, con tu id de `users.id` y un código de 6 letras/números (sin 0, O, 1, I ni L):

  ```sql
  WITH t AS (
    INSERT INTO trips (name, year, invite_code, created_by)
    VALUES ('Eurotrip', 2027, 'ABC234', '<tu users.id>') RETURNING id
  )
  INSERT INTO trip_members (trip_id, user_id, role, color)
  SELECT id, '<tu users.id>', 'organizer', '#1D4ED8' FROM t;
  ```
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
- Código por correo (Email OTP de Neon Auth): necesita *Settings → Auth → Email and password* activado (con
  *Require email verification* para que una cuenta con contraseña sin verificar no pueda entrar). Todo pasa por el proxy
  `/api/auth`, sin salir a Google ni a neon.tech. Es el respaldo para Safari 26 en iPhone/Mac: ahí el login con Google
  puede terminar en `{"message":"State integrity check failed"}` en neon.tech, porque Safari pierde la cookie
  particionada que Neon deja al empezar después de varios saltos entre sitios
  ([WebKit 306194](https://bugs.webkit.org/show_bug.cgi?id=306194)). El correo sale de “Neon Auth” (remitente
  compartido de Neon); para mandarlo con tu dominio configura SMTP propio en Neon.
- *Trusted domains* de Neon Auth: solo `https://viaje-europa-2027-one.vercel.app` y `localhost`. Desde otro dominio
  (alias de Vercel, previews) el login falla con “Invalid callbackURL”; si usas un dominio propio, agrégalo.

### Google Maps Platform

El mapa, la búsqueda y la vista de lugares necesitan una key. Sin ella todo funciona en **vista lista**.

1. Google Cloud → crea un proyecto y asócialo a una cuenta de facturación (Maps lo exige, aunque el uso del grupo cabe
   holgado en la cuota gratis mensual: 10.000 cargas de mapa y 10.000 sesiones de autocompletado aprox.).
2. Habilita **Maps JavaScript API** y **Places API (New)**.
3. *Google Maps Platform → Map management → Create Map ID*: tipo JavaScript, **Vector**. Ese es `NEXT_PUBLIC_GOOGLE_MAP_ID`.
4. *Credenciales → Crear API key* (navegador) → `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, con restricciones:
   - Sitios web: `https://viaje-europa-2027-one.vercel.app/*`, `http://localhost:3000/*` (y tu dominio, si tienes).
     Ojo con el `/*` final: sin él Google solo autoriza la portada y el mapa falla con `RefererNotAllowedMapError`.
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
| `NEXT_PUBLIC_APP_URL` | `https://viaje-europa-2027-one.vercel.app` |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAP_ID`, `GOOGLE_MAPS_SERVER_KEY` | De Google Cloud (arriba) |
| `BLOB_READ_WRITE_TOKEN` | Lo crea el Blob store conectado al proyecto (fotos) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Opcional: correo de contacto en términos y privacidad |

Las variables `NEXT_PUBLIC_*` se incrustan al compilar: después de cambiarlas hay que hacer **Redeploy**.

**GitHub:** el proyecto despliega desde `main` del repositorio `viaje-europa`. Cada push a `main` es un deploy a
producción **y corre las migraciones pendientes** en la base de producción. Trabaja en una rama, prueba
(`npm test`, `npm run typecheck`, `npm run db:check`, `npm run build`) y mergea a `main` solo cuando esté listo.

## Arquitectura

```
app/                 páginas (App Router) y API (app/api/**/route.ts)
  page.tsx           portada; con sesión lleva directo al viaje (o pide el link)
  unirse/[code]/     link de invitación: login con Google y unión automática
  v/[tripId]/        pantallas del viaje: inicio, calendario, fechas (marcar mis días), mapa, deseos, grupo
src/domain/          lógica pura y testeada: disponibilidad (pintado, heatmap), calendario (plan por día, carriles de destinos), ranking, ciudades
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
- **Calendario:** `plan_items` guarda destinos (ciudad + rango) y actividades (un día, hora opcional), opcionalmente
  enlazados a un pin del mapa (si el pin se borra, el ítem queda sin pin). Fechas siempre dentro del período del viaje
  (o del año, si no hay período). Cualquiera del viaje crea, edita o quita.
- **Rutas antiguas** (`/viajes`, `/perfil`, `/v/…/fechas/grupo`, `/v/…/fechas/ventanas`) redirigen a la nueva
  pantalla equivalente (`next.config.ts`).

## Próximas fases

- **Fase 2:** transportes, alojamientos, Gantt de quién está dónde, encuestas (el calendario de destinos y actividades ya cubre el itinerario básico).
- **Fase 3:** gastos multi-moneda con transferencias mínimas, feed y notificaciones, exportar `.ics`/KML, modo viaje offline, sugerencia de ruta.
