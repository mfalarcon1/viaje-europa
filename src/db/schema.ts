import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

/*
 * Convenciones:
 * - Toda tabla del viaje tiene trip_id. Las FK hacia otras tablas del viaje son compuestas
 *   (trip_id, x_id) → x(trip_id, id): la BD impide mezclar datos de dos viajes.
 * - Días sin hora en DATE (mode 'string' → 'AAAA-MM-DD').
 * - Votos y comentarios usan "arco exclusivo": una FK por tipo de objeto + CHECK exactamente una.
 *   (stop_id y accommodation_id se agregan en la Fase 2.)
 * - Un trigger (migración custom) incrementa trips.version ante cualquier cambio → sync por polling.
 * - Tres FK usan ON DELETE SET NULL (columna), que Drizzle no sabe expresar: places.city_id (borrar una
 *   ciudad deja sus lugares sin ciudad) y wishlist_items.place_id viven en drizzle/0001;
 *   plan_items.place_id (borrar un pin deja la actividad del calendario sin pin) vive en drizzle/0002.
 */

export const memberRole = pgEnum('member_role', ['organizer', 'member']);
export const availabilityStatus = pgEnum('availability_status', ['available', 'maybe']);
export const placeKind = pgEnum('place_kind', ['city', 'place']);
export const placeCategory = pgEnum('place_category', [
  'attraction',
  'museum',
  'food',
  'nightlife',
  'nature',
  'shopping',
  'event',
  'lodging',
  'other',
]);
export const voteValue = pgEnum('vote_value', ['like', 'must']);
export const wishKind = pgEnum('wish_kind', ['city', 'place', 'activity', 'experience']);
export const wishPriority = pgEnum('wish_priority', ['must', 'would_like', 'if_possible']);
export const planKind = pgEnum('plan_kind', ['destination', 'activity']);

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const users = pgTable('users', {
  /** id del usuario de login (auth_user.id). Quienes venían de Neon Auth conservan su id de neon_auth.user. */
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email'),
  imageUrl: text('image_url'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const trips = pgTable(
  'trips',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    description: text('description'),
    year: smallint('year').notNull().default(2027),
    baseCurrency: char('base_currency', { length: 3 }).notNull().default('EUR'),
    inviteCode: text('invite_code').notNull(),
    inviteEnabled: boolean('invite_enabled').notNull().default(true),
    /** Período del viaje (opcional): acota el calendario. Sin él se usa el año completo. */
    startDate: date('start_date', { mode: 'string' }),
    endDate: date('end_date', { mode: 'string' }),
    version: bigint('version', { mode: 'number' }).notNull().default(0),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('trips_invite_code_uq').on(t.inviteCode),
    check('trips_name_chk', sql`char_length(${t.name}) between 1 and 80`),
    check('trips_year_chk', sql`${t.year} between 2024 and 2100`),
    check(
      'trips_period_chk',
      sql`(${t.startDate} is null and ${t.endDate} is null) or (${t.startDate} is not null and ${t.endDate} is not null and ${t.endDate} >= ${t.startDate})`,
    ),
  ],
);

export const tripMembers = pgTable(
  'trip_members',
  {
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: memberRole('role').notNull().default('member'),
    color: text('color').notNull(),
    avatarEmoji: text('avatar_emoji'),
    arriveFromLabel: text('arrive_from_label'),
    arriveFromPlaceId: text('arrive_from_place_id'),
    returnToLabel: text('return_to_label'),
    returnToPlaceId: text('return_to_place_id'),
    availabilityDoneAt: timestamp('availability_done_at', { withTimezone: true }),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'trip_members_pk', columns: [t.tripId, t.userId] }),
    unique('trip_members_color_uq').on(t.tripId, t.color),
    index('trip_members_user_idx').on(t.userId),
  ],
);

export const availability = pgTable(
  'availability',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tripId: uuid('trip_id').notNull(),
    userId: text('user_id').notNull(),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }).notNull(),
    status: availabilityStatus('status').notNull(),
    note: text('note'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({
      name: 'availability_member_fk',
      columns: [t.tripId, t.userId],
      foreignColumns: [tripMembers.tripId, tripMembers.userId],
    }).onDelete('cascade'),
    index('availability_trip_user_idx').on(t.tripId, t.userId, t.startDate),
    check('availability_range_chk', sql`${t.endDate} >= ${t.startDate}`),
  ],
);

export const places = pgTable(
  'places',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    kind: placeKind('kind').notNull(),
    category: placeCategory('category'),
    /** Escrito por el grupo: los términos de Places no permiten guardar nombres de Google. */
    title: text('title').notNull(),
    note: text('note'),
    url: text('url'),
    photoUrl: text('photo_url'),
    googlePlaceId: text('google_place_id'),
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    /** Cuándo se obtuvieron las coordenadas desde Places (máx. 30 días). null = coordenadas propias. */
    coordsCachedAt: timestamp('coords_cached_at', { withTimezone: true }),
    cityId: uuid('city_id'),
    countryCode: char('country_code', { length: 2 }),
    timezone: text('timezone'),
    eventStart: date('event_start', { mode: 'string' }),
    eventEnd: date('event_end', { mode: 'string' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('places_trip_id_uq').on(t.tripId, t.id),
    unique('places_trip_gplace_uq').on(t.tripId, t.googlePlaceId),
    // FK (trip_id, city_id) → places(trip_id, id) con ON DELETE SET NULL (city_id): en drizzle/0001.
    index('places_trip_idx').on(t.tripId),
    index('places_city_idx').on(t.cityId),
    index('places_coords_refresh_idx')
      .on(t.coordsCachedAt)
      .where(sql`${t.googlePlaceId} is not null`),
    check(
      'places_kind_chk',
      sql`(${t.kind} = 'city' and ${t.category} is null and ${t.cityId} is null) or (${t.kind} = 'place' and ${t.category} is not null)`,
    ),
    check('places_coords_chk', sql`(${t.lat} is null) = (${t.lng} is null)`),
    check(
      'places_event_chk',
      sql`(${t.eventStart} is null and ${t.eventEnd} is null) or (${t.category} = 'event' and ${t.eventStart} is not null and (${t.eventEnd} is null or ${t.eventEnd} >= ${t.eventStart}))`,
    ),
    check('places_title_chk', sql`char_length(${t.title}) between 1 and 120`),
  ],
);

export const wishlistItems = pgTable(
  'wishlist_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tripId: uuid('trip_id').notNull(),
    userId: text('user_id').notNull(),
    title: text('title').notNull(),
    kind: wishKind('kind').notNull(),
    priority: wishPriority('priority').notNull(),
    note: text('note'),
    placeId: uuid('place_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({
      name: 'wishlist_member_fk',
      columns: [t.tripId, t.userId],
      foreignColumns: [tripMembers.tripId, tripMembers.userId],
    }).onDelete('cascade'),
    // FK (trip_id, place_id) → places(trip_id, id) con ON DELETE SET NULL (place_id): en drizzle/0001.
    unique('wishlist_trip_id_uq').on(t.tripId, t.id),
    index('wishlist_trip_idx').on(t.tripId),
    check('wishlist_title_chk', sql`char_length(${t.title}) between 1 and 120`),
  ],
);

export const wishlistPlusOnes = pgTable(
  'wishlist_plus_ones',
  {
    wishId: uuid('wish_id').notNull(),
    userId: text('user_id').notNull(),
    tripId: uuid('trip_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'wishlist_plus_ones_pk', columns: [t.wishId, t.userId] }),
    foreignKey({
      name: 'plus_ones_wish_fk',
      columns: [t.tripId, t.wishId],
      foreignColumns: [wishlistItems.tripId, wishlistItems.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'plus_ones_member_fk',
      columns: [t.tripId, t.userId],
      foreignColumns: [tripMembers.tripId, tripMembers.userId],
    }).onDelete('cascade'),
    index('plus_ones_trip_idx').on(t.tripId),
  ],
);

export const votes = pgTable(
  'votes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tripId: uuid('trip_id').notNull(),
    userId: text('user_id').notNull(),
    value: voteValue('value').notNull(),
    placeId: uuid('place_id'),
    wishId: uuid('wish_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({
      name: 'votes_member_fk',
      columns: [t.tripId, t.userId],
      foreignColumns: [tripMembers.tripId, tripMembers.userId],
    }).onDelete('cascade'),
    foreignKey({ name: 'votes_place_fk', columns: [t.tripId, t.placeId], foreignColumns: [places.tripId, places.id] }).onDelete(
      'cascade',
    ),
    foreignKey({
      name: 'votes_wish_fk',
      columns: [t.tripId, t.wishId],
      foreignColumns: [wishlistItems.tripId, wishlistItems.id],
    }).onDelete('cascade'),
    unique('votes_user_place_uq').on(t.userId, t.placeId),
    unique('votes_user_wish_uq').on(t.userId, t.wishId),
    index('votes_trip_idx').on(t.tripId),
    check('votes_one_target_chk', sql`num_nonnulls(${t.placeId}, ${t.wishId}) = 1`),
  ],
);

export const comments = pgTable(
  'comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    authorId: text('author_id')
      .notNull()
      .references(() => users.id),
    body: text('body').notNull(),
    placeId: uuid('place_id'),
    wishId: uuid('wish_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({ name: 'comments_place_fk', columns: [t.tripId, t.placeId], foreignColumns: [places.tripId, places.id] }).onDelete(
      'cascade',
    ),
    foreignKey({
      name: 'comments_wish_fk',
      columns: [t.tripId, t.wishId],
      foreignColumns: [wishlistItems.tripId, wishlistItems.id],
    }).onDelete('cascade'),
    index('comments_trip_idx').on(t.tripId),
    check('comments_one_target_chk', sql`num_nonnulls(${t.placeId}, ${t.wishId}) = 1`),
    check('comments_body_chk', sql`char_length(${t.body}) between 1 and 2000`),
  ],
);

/**
 * Calendario del viaje: destinos (una ciudad durante un rango de días) y actividades (un día, con hora
 * opcional). Cualquiera del viaje los crea, edita o borra.
 */
export const planItems = pgTable(
  'plan_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    kind: planKind('kind').notNull(),
    title: text('title').notNull(),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }).notNull(),
    /** Hora de una actividad ('HH:MM:SS'); los destinos no tienen hora. */
    startTime: time('start_time', { precision: 0 }),
    /** Pin del mapa asociado (opcional). */
    placeId: uuid('place_id'),
    note: text('note'),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // FK (trip_id, place_id) → places(trip_id, id) con ON DELETE SET NULL (place_id): en drizzle/0002.
    index('plan_items_trip_date_idx').on(t.tripId, t.startDate),
    check('plan_items_title_chk', sql`char_length(${t.title}) between 1 and 120`),
    check('plan_items_note_chk', sql`${t.note} is null or char_length(${t.note}) <= 1000`),
    check('plan_items_range_chk', sql`${t.endDate} >= ${t.startDate}`),
    check('plan_items_activity_day_chk', sql`${t.kind} = 'destination' or ${t.endDate} = ${t.startDate}`),
    check('plan_items_time_chk', sql`${t.startTime} is null or ${t.kind} = 'activity'`),
  ],
);

export const activityLog = pgTable(
  'activity_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    actorId: text('actor_id')
      .notNull()
      .references(() => users.id),
    verb: text('verb').notNull(),
    entityType: text('entity_type'),
    entityId: uuid('entity_id'),
    meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index('activity_trip_created_idx').on(t.tripId, t.createdAt.desc())],
);

/*
 * Login propio (Better Auth, ver src/lib/auth/server.ts). Hasta el 21-12-2026 el login vivía en Neon Auth
 * (schema neon_auth): la migración 0003 copió esos usuarios con el mismo id, así `users.id` y los miembros
 * de cada viaje siguen apuntando a la misma persona. Los nombres de campo son los que espera Better Auth.
 */
export const authUsers = pgTable('auth_user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const authSessions = pgTable(
  'auth_session',
  {
    id: text('id').primaryKey(),
    token: text('token').notNull().unique(),
    userId: text('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('auth_session_user_idx').on(t.userId)],
);

export const authAccounts = pgTable(
  'auth_account',
  {
    id: text('id').primaryKey(),
    /** id de la persona en el proveedor (en Google, el `sub`) */
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('auth_account_user_idx').on(t.userId), unique('auth_account_provider_uq').on(t.providerId, t.accountId)],
);

/** Estados de OAuth y códigos por correo (de un solo uso, con vencimiento). */
export const authVerifications = pgTable(
  'auth_verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('auth_verification_identifier_idx').on(t.identifier)],
);

export type Trip = typeof trips.$inferSelect;
export type TripMember = typeof tripMembers.$inferSelect;
export type Place = typeof places.$inferSelect;
export type WishlistItem = typeof wishlistItems.$inferSelect;
export type PlanItem = typeof planItems.$inferSelect;
