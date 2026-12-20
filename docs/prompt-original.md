# Prompt: app para organizar el viaje a Europa 2027

18 dic 2026 · @Mathias

## Rol y objetivo

Actúa como desarrollador full-stack senior. Construye una app web mobile-first (PWA instalable) para que 4 a 10 amigos organicen un viaje por varias ciudades de Europa en 2027.

El desafío central: cada persona tiene disponibilidad distinta y no consecutiva, así que no todos harán todo el viaje. La app debe ayudar a encontrar fechas en común, elegir ciudades y armar un itinerario por tramos, cada uno con sus propios participantes.

Interfaz en español de Chile (fechas dd-mm-aaaa, semanas de lunes a domingo), pensada para usarse sobre todo desde el celular.

## Stack

Usa este stack salvo que tengas una razón fuerte para cambiarlo; en ese caso, propón la alternativa antes de implementar.

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, con deploy en Vercel.
- Postgres en Neon, con Drizzle ORM y migraciones versionadas.
- Login con Google usando Neon Auth.
- Google Maps JavaScript API (vía @vis.gl/react-google-maps) con Advanced Markers, que requieren un Map ID. No uses `google.maps.Marker`, que está deprecado.
- Places API (New) y `PlaceAutocompleteElement` para buscar lugares. No uses `google.maps.places.Autocomplete` ni otras APIs legacy ([guía de migración](https://developers.google.com/maps/documentation/javascript/places-migration-autocomplete)).
- Sincronización: los cambios de otros aparecen sin recargar la página (realtime o polling liviano; elige lo más simple que funcione bien).

## Funcionalidades

Lo prioritario es disponibilidad, mapa compartido y wishlists. El resto se construye después, según las fases de la última sección.

### 1. Viaje y grupo

- Crear un viaje e invitar por link o código; roles organizador y miembro.
- Cada miembro tiene un color y un avatar que se usan en toda la app (pins, calendario, timeline, gastos).
- Cada miembro indica su ciudad de origen: desde dónde llega y adónde vuelve.

### 2. Disponibilidad

- Cada persona marca en un calendario de 2027 todos los rangos que quiera, no necesariamente consecutivos, con estado “disponible” o “tal vez” y nota opcional.
- Selección rápida en el celular: tocar inicio y fin crea un rango; tocar un rango permite editarlo o borrarlo.
- Vista grupal: heatmap anual que muestra, por día, cuántas y cuáles personas pueden. Filtrable por persona.
- Buscador de ventanas: “periodos de al menos N días con al menos K personas” (o con personas específicas), ordenados por cantidad de gente y duración. “Tal vez” pesa menos que “disponible”.
- Aviso de quiénes aún no cargan su disponibilidad.

### 3. Mapa compartido

- Mapa de Europa con Google Maps, el mismo para todos: cualquier pin lo ven todos los miembros.
- Agregar pins buscando con autocompletado o tocando el mapa, en dos niveles: ciudad y lugar.
- Categorías de lugar: atracción, museo, comida, bar o vida nocturna, naturaleza, compras, evento, alojamiento y otro. Cada lugar se asocia automáticamente a su ciudad.
- Cada pin muestra quién lo agregó, nota, link, foto, votos (“me gusta” e “imperdible”), comentarios y un botón “Abrir en Google Maps”.
- Los eventos (festival, partido, concierto) pueden tener fechas y aparecen también en el calendario grupal.
- Filtros por persona, categoría, ciudad y votos; agrupación de pins cuando hay muchos; vista de lista además del mapa.
- El itinerario se dibuja sobre el mapa como una ruta entre ciudades.

### 4. Wishlist personal

- Cada persona tiene una lista de ciudades, lugares, actividades o experiencias, con prioridad: imprescindible, me gustaría o si se da.
- La lista es visible para el grupo y los demás pueden marcar “yo también”.
- Un ítem puede vincularse a un pin, o convertirse en pin o en actividad del itinerario.
- Vista “deseos del grupo”: agrupa coincidencias y rankea ciudades por interés, combinando wishlists, pins y votos.

### 5. Itinerario por tramos

- El viaje es una secuencia de tramos: ciudad, fecha de llegada y fecha de salida. Se reordena arrastrando.
- Cada tramo tiene sus participantes. Alertas si alguien queda en un tramo fuera de su disponibilidad, si hay solapes o si quedan días sin cubrir.
- Timeline tipo Gantt (filas: personas; columnas: días) para ver quién está dónde cada día.
- Traslados entre tramos: medio, horario, duración, precio, link, responsable y estado (idea, por reservar, reservado).
- Alojamiento por tramo: opciones candidatas con link y precio total y por persona, con votación. La elegida queda como pin.
- Plan día a día en cada ciudad: arrastrar pins y actividades a cada día.
- Sugerencia de orden de ciudades que minimice la distancia total (vecino más cercano + 2-opt), siempre editable.

### 6. Decisiones y comentarios

- Encuestas con fecha de cierre: ciudades, fechas, alojamientos.
- Comentarios en pins, tramos, deseos y alojamientos. No hace falta un chat: para eso usamos WhatsApp.

### 7. Presupuesto y gastos

- Costo estimado por persona según los tramos en que participa (traslados, alojamiento y gasto diario estimado por ciudad), comparado con su presupuesto.
- Gastos compartidos tipo Splitwise: quién pagó y entre quiénes se divide (partes iguales, montos o porcentajes).
- Multimoneda (EUR, GBP, CHF, CZK, etc.) convertida a una moneda base, guardando la tasa del día del gasto y mostrando el equivalente en CLP.
- Balances por persona y propuesta con el mínimo de transferencias para saldar.

### 8. Extras

- Feed de actividad (“Cata agregó 4 lugares en Lisboa”) y notificaciones push de la PWA o resumen por email.
- Checklist compartida con responsables: documentos, seguros, reservas pendientes.
- Exportar el itinerario a Google Calendar (.ics) y los pins a KML, para importarlos en Google My Maps y verlos en la app de Google Maps durante el viaje.
- Modo viaje: pantalla “hoy” con dónde dormimos, próximo traslado y plan del día, disponible sin conexión.

## Requisitos técnicos

- Guarda disponibilidad y tramos como fechas sin hora (DATE) para evitar desfases de zona horaria. Los horarios de traslados van con la zona horaria de cada ciudad.
- Autorización en el servidor: solo los miembros de un viaje leen y escriben sus datos, sin depender de la UI.
- API key de Google restringida por dominio y por API.
- Minimiza el costo de Google Maps: agrupa el autocompletado en sesiones, pide solo los campos necesarios de Places y evita recargas innecesarias ([precios por categoría](https://developers.google.com/maps/billing-and-pricing/pricing-categories)).
- Respeta la atribución de Google y sus términos sobre guardar datos de Places (el place\_id sí se puede guardar).
- Mobile-first y accesible, con estados vacíos, de carga y de error claros.
- Seed con un viaje de demo: 5 personas, disponibilidades, pins y tramos.
- Tests para la lógica crítica: ventanas de disponibilidad, validación de tramos y división de gastos.

## Modelo de datos sugerido

Es un punto de partida: ajústalo si al diseñar encuentras algo mejor.

- User
- Trip
- TripMember: rol, color, ciudad de origen
- Availability: rango de fechas, estado, nota
- Place: google\_place\_id, tipo (ciudad o lugar), categoría, ciudad padre, autor, fechas opcionales para eventos
- Vote y Comment: polimórficos sobre pins, tramos, deseos y alojamientos
- WishlistItem y WishlistPlusOne
- Stop (tramo): ciudad, fechas, orden; StopParticipant
- Transport y Accommodation
- DayPlanItem
- Poll, PollOption y PollVote
- Expense y ExpenseSplit
- ChecklistItem
- ActivityLog

## Forma de trabajo

1. Antes de escribir código, propón arquitectura, esquema de base de datos y lista de pantallas, y espera mi OK.
2. Construye por fases; cada una queda desplegada y probada antes de pasar a la siguiente:
   - Fase 1 (MVP): login, viaje e invitaciones; disponibilidad con heatmap y buscador de ventanas; mapa con pins, votos y comentarios; wishlists.
   - Fase 2: itinerario por tramos con participantes, timeline, traslados, alojamientos y encuestas.
   - Fase 3: presupuesto y gastos, feed y notificaciones, exportaciones, modo viaje y sugerencia de ruta.
3. Al cerrar cada fase, entrega un resumen de lo hecho, cómo probarlo y el `.env.example` actualizado.
4. Incluye un README con el setup de Google Cloud (habilitar Maps JavaScript API y Places API (New), crear el Map ID, restringir la key y configurar alertas de presupuesto), Neon y Vercel.
