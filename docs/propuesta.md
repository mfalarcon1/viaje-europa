# Propuesta técnica · App Viaje Europa 2027

**Fase 0**: arquitectura, esquema de BD y pantallas, para tu OK antes de escribir código.
19-12-2026 · Basada en `docs/prompt-original.md`.

---

## 0. Resumen

- **Stack:** el del prompt, con las versiones actuales verificadas: Next.js 16.5 (App Router, React 19) · TypeScript · Tailwind 4 · shadcn/ui · Drizzle ORM 0.45 + drizzle-kit · Neon Postgres · Neon Auth (SDK `@neon/auth`, Better Auth gestionado por Neon) · `@vis.gl/react-google-maps` 1.10 con Advanced Markers · `PlaceAutocompleteElement` (Places API New) · Vercel.
- **Cinco ajustes que propongo:**
  1. **Sync por polling** de un contador de versión por viaje: cada 15 s y solo con la app visible. Neon Realtime existe, pero está en beta y exige Postgres 18 con replicación lógica.
  2. **El título de cada lugar lo escribe el grupo.** La política de Places prohíbe guardar nombres y direcciones de negocios. Se guarda el `place_id` (sin límite de tiempo) y lat/lng (máx. 30 días, con refresco automático).
  3. **Votos y comentarios con FK reales** (*arco exclusivo*: una columna FK por tipo de objeto + CHECK "exactamente una") en vez de `tipo + id` polimórfico. Los borrados se propagan en cascada y no quedan registros huérfanos.
  4. **`trip_id` en todas las tablas y FK compuestas `(trip_id, id)`.** La BD rechaza cualquier referencia entre viajes distintos, además del chequeo de membresía de cada endpoint.
  5. **Fotos propias en Vercel Blob**, comprimidas en el celular. Las fotos de Google se ven con "Abrir en Google Maps".
- **Costo esperado: US$0/mes** (Vercel Hobby, Neon Free, Google dentro de los topes gratuitos), con alerta de presupuesto y cuotas diarias como tope duro.

---

## 1. Arquitectura

```
Celular (PWA instalable)
  React 19 · TanStack Query · Maps JS API (mapa, markers, autocompletado)
        │  HTTPS + cookie de sesión
        ▼
Vercel · Next.js 16 (región iad1)
  ├─ Server Components ........... layout, shell del viaje, gate de sesión
  ├─ /api/auth/[...path] ......... Neon Auth (handler del SDK)
  ├─ /api/trips/[tripId]/** ...... REST: Zod + withTripMember() en cada handler
  ├─ /api/cron/refresh-coords .... cron diario: refresca coords de Places con > 25 días
  └─ proxy.ts .................... sin sesión → /auth/sign-in
        │  drizzle-orm/neon-http (db.batch() para escrituras atómicas)
        ▼
Neon Postgres (aws-us-east-1, junto a iad1)
  schema public (app) · schema neon_auth (lo administra Neon Auth)

Externos: Google Places API (New) y Geocoding · Vercel Blob (fotos)
```

**Decisiones**

- **Datos en el cliente.** Las pantallas interactivas (mapa, calendario, listas) son Client Components con TanStack Query: updates optimistas y, en F3, caché persistida para el modo offline. Layout y sesión van en Server Components.
- **API y autorización.** Route Handlers REST bajo `/api/trips/[tripId]/…`. Cada uno pasa por `withTripMember(handler, { role? })`: sesión → membresía → rol. Si no eres miembro, responde 404 (no revela que el viaje existe). Toda query filtra por `trip_id`. Nada depende de la UI.
- **Integridad.** `trip_id` en todas las tablas del viaje, con FK compuestas `(trip_id, x_id) → x(trip_id, id)`. Si fallara un chequeo, la BD igual impide mezclar viajes.
- **Driver y migraciones.** `drizzle-orm/neon-http` (sin pool que administrar en serverless). `drizzle-kit generate` produce SQL versionado en `drizzle/`, y `drizzle-kit migrate` lo aplica en local y en el build de producción. Triggers y CHECK especiales van en migraciones custom.
- **Sync.** El trigger `bump_trip_version()` en todas las tablas del viaje incrementa `trips.version`. El cliente consulta `GET /api/trips/:id/version` cada 15 s (solo con la pestaña visible) y al volver a la app; si cambió, recarga los datos. Tus propias acciones se reflejan al instante. Es una lectura por PK, y Neon puede escalar a cero cuando nadie tiene la app abierta. Pasar a Realtime más adelante solo toca el `SyncProvider`.
- **Auth.** Neon Auth con Google. En desarrollo se usan las credenciales compartidas de Neon (cero configuración). En producción: cliente OAuth propio en Google Cloud (redirect `{NEON_AUTH_BASE_URL}/callback/google`) y dominio en *trusted domains*. Tabla propia `users` (id = id de Neon Auth), sincronizada en cada login: sin FK al schema que administra Neon, y el seed crea personas demo sin tocar auth. Plan B si el beta da problemas: Better Auth autohospedado (misma API, mismo login con Google).
- **Fechas.** `DATE` en Postgres ↔ string `'AAAA-MM-DD'` en TypeScript (Drizzle `mode: 'string'`). Nunca `Date` para días. UI en dd-mm-aaaa, semanas de lunes a domingo (date-fns `es`, `weekStartsOn: 1`). Traslados en `timestamptz` + zona IANA de cada ciudad, calculada offline desde sus coordenadas y guardada en la ciudad.
- **Mapa.** Un solo `APIProvider` en el layout del viaje. El `<Map>` no se desmonta: lista y detalle van en query params (`?vista=lista`, `?pin=…`), porque cada carga de mapa se cobra. Advanced Markers con el color y avatar de quien agregó el pin, clustering con `@googlemaps/markerclusterer`, ruta del itinerario como polyline.
- **Búsqueda de lugares.** `PlaceAutocompleteElement` (maneja solo las sesiones de autocompletado) en dos modos: *ciudad* (solo tipos de ciudad) y *lugar*. Al elegir: `toPlace()` → `fetchFields` con lo mínimo (`id`, `location`, `addressComponents`, `types`, y `displayName` solo para mostrarlo en el formulario). Tocar un POI del mapa sigue el mismo flujo. Tocar un punto vacío crea un pin con coordenadas propias, que no tienen límite de tiempo.
- **Ciudad automática.** Se toma la localidad desde `addressComponents`. Si esa ciudad ya está en el viaje, el lugar se vincula a ella; si no, se crea el pin de ciudad (una geocodificación). Se puede corregir a mano.
- **Fotos.** Se comprimen en el navegador (~1600 px, WebP) y se suben directo a Vercel Blob (Hobby: 1 GB y 2.000 subidas/mes).
- **PWA.** F1: `app/manifest.ts`, íconos y un service worker mínimo (instalable). F3: Serwist para el modo viaje sin conexión.
- **Accesibilidad.** Contraste AA, objetivos táctiles de 44 px o más, el color nunca es la única señal (siempre va con avatar o iniciales), etiquetas ARIA y foco visible.
- **Tests.** Vitest sobre funciones puras de `src/domain/`, sin BD.

---

## 2. Google Maps: costos y términos

Verificado en la documentación de Google, dic 2026.

| SKU | Gratis/mes | Uso estimado (10 personas) |
|---|---|---|
| Dynamic Maps (Essentials) | 10.000 cargas | ~1.500 |
| Autocomplete Requests (Essentials) | 10.000 | < 2.000 |
| Place Details Pro (al crear un pin, por `displayName`) | 5.000 | ~300 |
| Place Details Essentials (refresco de coordenadas) | 10.000 | ~300 |
| Geocoding (Essentials) | 10.000 | ~30 (ciudades nuevas) |

Precio pasado el tope, por cada 1.000: Dynamic Maps US$7, Autocomplete US$2,83, Place Details Essentials US$5.

**Protecciones.** Alerta de presupuesto en Cloud Billing. Cuota diaria por API (tope duro). Key de navegador restringida por dominio (producción, previews de Vercel, localhost) y por API (Maps JavaScript + Places API (New)). Key de servidor aparte, restringida por API y guardada solo en Vercel.

**Términos que respeta el diseño**

- `place_id`: se guarda indefinidamente.
- lat/lng de Places: máximo 30 días seguidos. Columna `coords_cached_at` + cron diario que refresca las de más de 25 días.
- Nombres, direcciones y reseñas de Places: **no se guardan**. El título del pin lo escribe quien lo agrega; el formulario muestra el nombre de Google solo como referencia, con atribución. El nombre de una ciudad no es un negocio ni una dirección: se precarga y queda editable.
- Atribución: el mapa y el autocompletado ya la incluyen. Donde se muestren datos de Places fuera del mapa va el texto "Google Maps".
- La app necesita páginas públicas de Términos y Privacidad que incorporen los de Google. Van en F1.

---

## 3. Esquema de base de datos

**Convenciones.** PK `uuid` (`gen_random_uuid()`) salvo `users`. `created_at`/`updated_at` en `timestamptz`. Toda tabla del viaje tiene `trip_id` (FK `ON DELETE CASCADE` + índice). Enums de Postgres. Dinero en unidades mínimas (`bigint`) + `currency char(3)`. Días en `DATE`. Las columnas de F2/F3 se agregan con la migración de su fase.

```
── Fase 1 ───────────────────────────────────────────────────────────────
users              id text PK (id de Neon Auth) · name · email · image_url · created_at · updated_at

trips              id · name · description · year smallint (2027) · base_currency char(3) ('EUR')
                   · invite_code UNIQUE · invite_enabled · version bigint (0)
                   · created_by → users · created_at · updated_at

trip_members       PK (trip_id, user_id) · role (organizer | member)
                   · color (paleta de 10 colores accesibles, UNIQUE por viaje) · avatar_emoji null
                   · arrive_from_* y return_to_* (label, place_id, lat, lng, coords_cached_at)
                     → desde dónde llega y adónde vuelve (pueden ser distintos)
                   · availability_done_at null · budget_minor null (F3) · joined_at

availability       id · trip_id · user_id · start_date · end_date · status (available | maybe) · note
                   · CHECK (end_date >= start_date) · índice (trip_id, user_id, start_date)
                   · sin solapes por persona: el servidor "pinta" (§4)

places  (pins)     id · trip_id · kind (city | place)
                   · category (attraction | museum | food | nightlife | nature | shopping | event
                     | lodging | other), null en ciudades
                   · title (escrito por el grupo) · note · url · photo_url
                   · google_place_id null · lat · lng · coords_cached_at (null = coordenadas propias)
                   · city_id null → places (FK compuesta) · country_code · timezone (solo ciudades)
                   · event_start / event_end null (solo eventos)
                   · created_by · created_at · updated_at
                   · UNIQUE (trip_id, google_place_id) · CHECK coherencia kind/category/city_id

votes              id · trip_id · user_id · value (like | must)
                   · place_id | wish_id | stop_id (F2) | accommodation_id (F2)
                     → exactamente uno: CHECK (num_nonnulls(...) = 1)
                   · UNIQUE (persona, objetivo)

comments           id · trip_id · author_id · body · mismo arco exclusivo · created_at · updated_at

wishlist_items     id · trip_id · user_id · title · kind (city | place | activity | experience)
                   · priority (must | would_like | if_possible) · note · place_id null
                   · created_at · updated_at
wishlist_plus_ones PK (wish_id, user_id) · trip_id · created_at        ("yo también")

activity_log       id · trip_id · actor_id · verb · entity_type · entity_id · meta jsonb · created_at
                   (se escribe desde F1 para que el feed de F3 tenga historia)

── Fase 2 ───────────────────────────────────────────────────────────────
stops                id · trip_id · city_id → places · arrive_date · depart_date · position · note
                     · chosen_accommodation_id null · CHECK (depart_date >= arrive_date)
stop_participants    PK (stop_id, user_id) · trip_id
                     · from_date / to_date null (si alguien llega o se va a mitad del tramo)
transports           id · trip_id · from_stop_id null · to_stop_id null (null = origen/regreso)
                     · mode (flight | train | bus | car | ferry | other)
                     · depart_at timestamptz + depart_tz · arrive_at timestamptz + arrive_tz
                     · price_minor · currency · url · responsible_id · status (idea | to_book | booked) · note
transport_passengers PK (transport_id, user_id) · trip_id          (por si el grupo se separa)
accommodations       id · trip_id · stop_id · name · url · total_price_minor · currency · note
                     · google_place_id null · created_by    (por persona = total / participantes, calculado;
                       al elegir uno se crea su pin con categoría lodging)
day_plan_items       id · trip_id · stop_id · date · position · place_id null · wish_id null
                     · title null · start_time null · note
polls                id · trip_id · question · kind (cities | dates | accommodation | custom)
                     · multi · closes_at · created_by
poll_options         id · poll_id · trip_id · label · place_id | accommodation_id | start/end_date · position
poll_votes           PK (option_id, user_id) · poll_id · trip_id

── Fase 3 ───────────────────────────────────────────────────────────────
expenses             id · trip_id · description · paid_by · amount_minor · currency · spent_on
                     · fx_to_base numeric · fx_date · base_amount_minor · clp_per_base numeric
                     · split_method (equal | amounts | percent) · stop_id null · created_by
expense_splits       PK (expense_id, user_id) · trip_id · share_minor · percent null
fx_rates             PK (date, base, quote) · rate                  (caché diaria de tipos de cambio)
places (+)           daily_cost_minor · daily_cost_currency          (gasto diario estimado por ciudad)
checklist_items      id · trip_id · title · category (documents | insurance | bookings | other)
                     · assignee_id null · due_date null · done_at null · done_by null · position
push_subscriptions   id · user_id · endpoint UNIQUE · p256dh · auth · created_at
```

**Cambios respecto del modelo sugerido:** votos/comentarios con arco exclusivo; `trip_id` en todo + FK compuestas; `users` propia; `stop_participants.from/to_date` y `transport_passengers` (grupos que se separan); `activity_log` desde F1; coordenadas con fecha de caché y zona horaria en las ciudades; `trips.version` para el sync.

---

## 4. Lógica de dominio (con tests)

- **Disponibilidad: "pintar".** Guardar un rango sobrescribe los días propios que se solapan (recorta o divide los rangos existentes); borrar es pintar vacío. Nunca hay solapes y el calendario se comporta como pintar con el dedo.
- **Buscador de ventanas.** Por día, una máscara de bits de quién puede (10 personas caben en un entero). Para cada día de inicio, la ventana se alarga mientras el grupo común cumpla "≥ K personas" o "incluye a las personas elegidas". Solo se guardan ventanas maximales (no se pueden alargar con el mismo grupo) de al menos N días. Puntaje por persona = (días disponible + 0,5 × días tal vez) / duración. Orden: puntaje total ↓, duración ↓, fecha ↑. Son ~130 mil pasos para todo 2027: instantáneo en el celular.
- **Heatmap.** Por día: disponibles + 0,5 × tal vez, con intensidad relativa al grupo filtrado. Tocar un día muestra quiénes pueden y quiénes "tal vez".
- **Validación de tramos (F2).** Por persona: días fuera de su disponibilidad (error si no hay rango, aviso si es "tal vez"), solapes entre tramos (el día de traslado, salida = llegada siguiente, no cuenta) y días sin tramo entre su primer y último tramo. Global: días sin cubrir entre tramos.
- **Gastos (F3).** Montos en unidades mínimas. Partes iguales con reparto del resto para que sume exacto; los montos deben sumar el total y los porcentajes, 100. Balances en moneda base con la tasa guardada del día. **Mínimo exacto de transferencias:** con ≤ 10 personas se puede por programación dinámica sobre subconjuntos (máximo de subgrupos cuyos balances suman cero); dentro de cada subgrupo de k personas se salda con k − 1 transferencias.
- **Ruta sugerida (F3).** Distancias haversine; vecino más cercano probando cada ciudad de inicio + 2-opt; recorrido abierto. Siempre editable.
- **Ranking "deseos del grupo".** Puntaje por ciudad = Σ deseos vinculados a la ciudad o sus lugares × peso por prioridad (3/2/1) × (1 + "yo también") + votos en la ciudad y sus lugares (imperdible 2, me gusta 1) + 0,5 por pin. Se muestra el desglose y los pesos son configurables. Los deseos sin vínculo se agrupan por texto normalizado y la app sugiere vincularlos a un pin.

---

## 5. Pantallas (mobile-first)

**Navegación en F1:** barra inferior **Inicio · Fechas · Mapa · Deseos · Grupo**. Desde F2 entra **Plan** y Grupo pasa al menú del avatar.
Todas las pantallas tienen estado de carga (skeleton), estado vacío con acción sugerida y error con reintento.

**Públicas**
1. `/` · Bienvenida + "Entrar con Google".
2. `/auth/sign-in` · Login (Neon Auth).
3. `/unirse/[código]` · Invitación: nombre del viaje, organizador, miembros, botón "Unirme" (vuelve aquí tras el login).
4. `/terminos` y `/privacidad` · Exigidas por la política de Places.

**Fase 1**
5. `/viajes` · Mis viajes, "Crear viaje" y "Tengo un código".
6. `/viajes/nuevo` · Nombre y moneda base.
7. `/v/[id]` · **Inicio:** quién falta por cargar fechas (con botón "Recordar por WhatsApp", que abre WhatsApp con el mensaje listo), mejores ventanas, ciudades más deseadas, últimos pins.
8. `/v/[id]/fechas` · **Mi disponibilidad:** 2027 mes a mes (lun–dom); tocar inicio y fin → hoja con Disponible / Tal vez / Borrar + nota; tocar un rango → editar o borrar; botón "Listo, ya cargué mis fechas".
9. `/v/[id]/fechas/grupo` · **Heatmap anual:** 12 mini-meses, chips para filtrar personas, eventos con fecha marcados; tocar un día → quiénes.
10. `/v/[id]/fechas/ventanas` · **Buscador:** N días, K personas o personas específicas, incluir "tal vez"; resultados con avatares; tocar uno → se resalta en el heatmap.
11. `/v/[id]/mapa` · **Mapa** a pantalla completa: botón "+" (buscar ciudad, buscar lugar o tocar el mapa), filtros en hoja (persona, categoría, ciudad, votos), cambio Mapa/Lista, detalle del pin en hoja (autor, título, categoría, nota, link, foto, me gusta/imperdible con avatares, comentarios, "Abrir en Google Maps", editar/borrar).
12. **Agregar/editar pin** (hoja): autocompletado → nombre y dirección de Google como referencia → título, categoría, nota, link, foto y fechas si es evento; ciudad asignada sola (editable).
13. `/v/[id]/deseos` · **Deseos:** pestañas *Míos* | *Del grupo* (por persona, con "yo también") | *Ranking* (coincidencias + ranking de ciudades con desglose). Por ítem: vincular a pin, convertir en pin y, desde F2, llevar al plan.
14. `/v/[id]/grupo` · **Grupo:** miembros (color, avatar, llega desde / vuelve a, estado de sus fechas), invitar (link, código, compartir), roles, ajustes del viaje, salir del viaje.
15. `/perfil` · Nombre, emoji de avatar, cerrar sesión.

**Fase 2**
16. `/v/[id]/plan` · Tramos (arrastrar para reordenar) + alertas.
17. `/v/[id]/plan/timeline` · Gantt personas × días, scroll horizontal, color por ciudad.
18. `/v/[id]/plan/[tramo]` · Fechas, participantes con alertas, traslados de llegada y salida, alojamientos candidatos con votos y elegido, plan día a día (arrastrar pins y deseos a cada día).
19. `/v/[id]/encuestas` y `/v/[id]/encuestas/[id]`.

**Fase 3**
20. `/v/[id]/gastos` (lista, agregar, balances, cómo saldar) y `/v/[id]/presupuesto` (estimado por persona vs su presupuesto).
21. `/v/[id]/checklist`.
22. `/v/[id]/actividad` · Feed + ajustes de notificaciones (push de la PWA o resumen por email).
23. `/v/[id]/hoy` · Modo viaje, disponible sin conexión.
24. Exportaciones: `/api/trips/[id]/itinerario.ics` y `/api/trips/[id]/pins.kml`.

---

## 6. Estructura del repo

```
app/
  (public)/  page.tsx · terminos/ · privacidad/ · unirse/[code]/
  auth/[path]/page.tsx
  (app)/     viajes/ · perfil/ · v/[tripId]/ (layout con tabs, APIProvider y SyncProvider)
  api/       auth/[...path]/ · trips/[tripId]/** · cron/refresh-coords/
  manifest.ts
proxy.ts
src/
  db/        schema/*.ts · index.ts · seed.ts
  lib/       auth.ts · authz.ts (withTripMember) · dates.ts · google/ · colors.ts
  domain/    availability/ · wishes/ · itinerary/ (F2) · expenses/ · route/ (F3)   + *.test.ts
  components/ ui/ (shadcn) · calendar/ · map/ · pins/ · wishlist/
drizzle/     migraciones SQL versionadas
docs/        propuesta.md · prompt-original.md
README.md    setup de Google Cloud, Neon y Vercel
```

---

## 7. Fases y forma de trabajo

- **F1 (MVP).** Login, viajes e invitaciones; disponibilidad con heatmap y buscador; mapa con pins, votos y comentarios; wishlists; PWA instalable. **Listo cuando:** está desplegada en Vercel, con migraciones aplicadas en Neon, seed demo (5 personas, disponibilidades, pins y deseos; los tramos se suman al seed en F2), tests en verde, README y `.env.example`.
- **F2 y F3.** Como en el prompt. Cada fase cierra con resumen, cómo probarla y `.env.example` actualizado.
- **Variables (F1):** `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAP_ID`, `GOOGLE_MAPS_SERVER_KEY`, `BLOB_READ_WRITE_TOKEN`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`.
- **Cómo trabajo.** Escribo y pruebo en mi entorno (tipos, tests, build) y copio el código a esta carpeta **sin `node_modules`**: tú corres `npm install` en tu PC, porque los binarios nativos de Linux no sirven en Windows. Requiere Node ≥ 20.9.
- **Setup de cuentas.** Con tus conectores de Neon y Vercel puedo crear el proyecto Neon con Neon Auth y el proyecto Vercel con sus variables. La parte de Google Cloud (facturación, keys, Map ID, OAuth de producción) la haces tú con el README, unos 15–20 minutos.

---

## 8. Riesgos

- **Neon Auth está en beta.** Plan B: Better Auth autohospedado, con la misma API y el mismo login con Google; el cambio queda acotado a `lib/auth.ts`.
- **Neon Realtime está en beta.** Por eso polling; la migración posterior es local al `SyncProvider`.
- **Places UI Kit** (tarjeta de Google con fotos y reseñas) está en fase experimental. No entra en el plan; se puede sumar después.
- **iOS:** las notificaciones push web solo llegan si la PWA está instalada en la pantalla de inicio (F3).
- **Plan gratis de Neon:** el polling se detiene con la app en segundo plano para que la BD pueda dormir.

---

## 9. Decisiones que necesito de ti

1. **OK general** a la arquitectura, el esquema y los cinco ajustes.
2. **Títulos de lugares:** (a) los escribe el grupo, *recomendado, cumple la política de Google*; o (b) precargar el nombre de Google, más cómodo pero en contra de esa política.
3. **Moneda base de gastos:** EUR, mostrando el equivalente en CLP. ¿Confirmas?
4. **Setup:** ¿creo yo Neon + Neon Auth y Vercel con tus conectores? ¿Y el repo: creas uno vacío en GitHub y yo subo el código, o lo subes tú desde tu PC?
