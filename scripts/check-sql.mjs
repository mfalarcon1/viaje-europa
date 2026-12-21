// Valida migraciones + seed en un Postgres en memoria (PGlite), sin tocar Neon.
// Uso: npm run db:check
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { splitSqlStatements } from './sql-split.mjs';

const db = new PGlite();
const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8'));

for (const entry of journal.entries) {
  const text = readFileSync(`drizzle/${entry.tag}.sql`, 'utf8');
  for (const stmt of text.split('--> statement-breakpoint')) {
    if (stmt.trim()) await db.exec(stmt);
  }
  console.log(`✓ migración ${entry.tag}`);
}

// En Neon la tabla users es nuestra; neon_auth no se usa en las consultas de la app.
const seed = splitSqlStatements(readFileSync('scripts/seed.sql', 'utf8'));
await db.transaction(async (tx) => {
  for (const s of seed) await tx.exec(s);
});
console.log(`✓ seed (${seed.length} sentencias)`);

// Idempotencia del seed
await db.transaction(async (tx) => {
  for (const s of seed) await tx.exec(s);
});
console.log('✓ seed idempotente');

const TRIP = '00000000-0000-4000-8000-000000000001';
const one = async (q, params) => (await db.query(q, params)).rows[0];
const expectError = async (label, q, params, code) => {
  try {
    await db.query(q, params);
  } catch (e) {
    if (code && e.code !== code) throw new Error(`${label}: se esperaba ${code} y llegó ${e.code} (${e.message})`);
    console.log(`✓ ${label} (rechazado: ${e.code})`);
    return;
  }
  throw new Error(`${label}: debió fallar`);
};

const counts = await one(
  `select (select count(*) from trip_members where trip_id=$1)::int members,
          (select count(*) from places where trip_id=$1)::int places,
          (select count(*) from wishlist_items where trip_id=$1)::int wishes,
          (select version from trips where id=$1)::int version`,
  [TRIP],
);
console.log('  conteos', counts);
if (counts.members !== 5 || counts.places !== 22 || counts.wishes !== 9) throw new Error('conteos inesperados');

// El trigger de versión
const v1 = (await one('select version from trips where id=$1', [TRIP])).version;
await db.query(`update places set note = 'x' where id = '00000000-0000-4000-8000-000000000201'`);
const v2 = (await one('select version from trips where id=$1', [TRIP])).version;
if (Number(v2) !== Number(v1) + 1) throw new Error(`version no subió exactamente 1 (${v1} → ${v2})`);
await db.query(`update trips set name = 'Europa 2027 (demo)' where id = $1`, [TRIP]);
const v3 = (await one('select version from trips where id=$1', [TRIP])).version;
if (Number(v3) !== Number(v2) + 1) throw new Error('version no subió al editar el viaje');
console.log(`✓ trigger de versión (${v1} → ${v2} → ${v3})`);

// Restricciones
await db.query(`insert into users (id, name) values ('intruso', 'Intruso') on conflict do nothing`);
await db.query(
  `insert into trips (id, name, invite_code, created_by) values ('00000000-0000-4000-8000-0000000000ff', 'Otro viaje', 'OTRO99', 'intruso')`,
);
await db.query(
  `insert into trip_members (trip_id, user_id, role, color) values ('00000000-0000-4000-8000-0000000000ff', 'intruso', 'organizer', '#1D4ED8')`,
);
await expectError(
  'voto hacia un pin de otro viaje',
  `insert into votes (trip_id, user_id, value, place_id) values ('00000000-0000-4000-8000-0000000000ff', 'intruso', 'like', '00000000-0000-4000-8000-000000000201')`,
  [],
  '23503',
);
await expectError(
  'voto de alguien que no es miembro',
  `insert into votes (trip_id, user_id, value, place_id) values ($1, 'intruso', 'like', '00000000-0000-4000-8000-000000000201')`,
  [TRIP],
  '23503',
);
await expectError(
  'voto duplicado',
  `insert into votes (trip_id, user_id, value, place_id) values ($1, 'demo-cata', 'like', '00000000-0000-4000-8000-000000000203')`,
  [TRIP],
  '23505',
);
await expectError(
  'comentario sin objetivo',
  `insert into comments (trip_id, author_id, body) values ($1, 'demo-cata', 'hola')`,
  [TRIP],
  '23514',
);
await expectError(
  'ciudad con categoría',
  `insert into places (trip_id, kind, category, title, created_by) values ($1, 'city', 'food', 'X', 'demo-cata')`,
  [TRIP],
  '23514',
);
await expectError(
  'rango de disponibilidad invertido',
  `insert into availability (trip_id, user_id, start_date, end_date, status) values ($1, 'demo-cata', '2027-05-10', '2027-05-01', 'available')`,
  [TRIP],
  '23514',
);
await expectError(
  'color repetido en el viaje',
  `update trip_members set color = '#1D4ED8' where trip_id = $1 and user_id = 'demo-benja'`,
  [TRIP],
  '23505',
);
// Borrar una ciudad deja sus lugares sin ciudad (ON DELETE SET NULL (city_id))
await db.query(`delete from places where id = '00000000-0000-4000-8000-000000000106'`);
const unassigned = await one(`select city_id, trip_id from places where id = '00000000-0000-4000-8000-000000000213'`);
if (unassigned.city_id !== null || unassigned.trip_id !== TRIP) throw new Error('el lugar no quedó sin ciudad');
const wishUnlinked = await one(`select place_id from wishlist_items where id = '00000000-0000-4000-8000-000000000304'`);
if (wishUnlinked.place_id !== null) throw new Error('el deseo no se desvinculó');
console.log('✓ borrar una ciudad deja sus lugares sin ciudad y desvincula deseos');

// Borrado en cascada
await db.query(`delete from places where id = '00000000-0000-4000-8000-000000000202'`);
const orphan = await one(
  `select (select count(*) from votes where place_id = '00000000-0000-4000-8000-000000000202')::int v,
          (select count(*) from comments where place_id = '00000000-0000-4000-8000-000000000202')::int c`,
);
if (orphan.v !== 0 || orphan.c !== 0) throw new Error('quedaron votos/comentarios huérfanos');
console.log('✓ borrado en cascada de votos y comentarios');

// Calendario (plan_items)
const plan = await one(`select count(*)::int n from plan_items where trip_id = $1`, [TRIP]);
if (plan.n !== 10) throw new Error(`se esperaban 10 ítems del calendario y hay ${plan.n}`);
const pv1 = (await one('select version from trips where id=$1', [TRIP])).version;
await db.query(`update plan_items set note = 'cambio' where id = '00000000-0000-4000-8000-000000000401'`);
const pv2 = (await one('select version from trips where id=$1', [TRIP])).version;
if (Number(pv2) !== Number(pv1) + 1) throw new Error(`el calendario no subió la versión (${pv1} → ${pv2})`);
console.log('✓ trigger de versión en el calendario');
await expectError(
  'actividad de varios días',
  `insert into plan_items (trip_id, kind, title, start_date, end_date, created_by) values ($1, 'activity', 'X', '2027-07-01', '2027-07-02', 'demo-cata')`,
  [TRIP],
  '23514',
);
await expectError(
  'destino con hora',
  `insert into plan_items (trip_id, kind, title, start_date, end_date, start_time, created_by) values ($1, 'destination', 'X', '2027-07-01', '2027-07-02', '10:00', 'demo-cata')`,
  [TRIP],
  '23514',
);
await expectError(
  'destino con rango invertido',
  `insert into plan_items (trip_id, kind, title, start_date, end_date, created_by) values ($1, 'destination', 'X', '2027-07-05', '2027-07-01', 'demo-cata')`,
  [TRIP],
  '23514',
);
await expectError(
  'calendario con un pin de otro viaje',
  `insert into plan_items (trip_id, kind, title, start_date, end_date, place_id, created_by) values ('00000000-0000-4000-8000-0000000000ff', 'activity', 'X', '2027-07-01', '2027-07-01', '00000000-0000-4000-8000-000000000201', 'intruso')`,
  [],
  '23503',
);
await expectError(
  'período del viaje invertido',
  `update trips set start_date = '2027-08-01', end_date = '2027-07-01' where id = $1`,
  [TRIP],
  '23514',
);
await expectError('período con solo inicio', `update trips set start_date = '2027-08-01', end_date = null where id = $1`, [TRIP], '23514');
await db.query(`delete from places where id = '00000000-0000-4000-8000-000000000205'`);
const unpinned = await one(`select place_id, title from plan_items where id = '00000000-0000-4000-8000-000000000408'`);
if (unpinned.place_id !== null || unpinned.title !== 'Museo del Prado') throw new Error('la actividad no quedó sin pin');
console.log('✓ borrar un pin deja la actividad del calendario sin pin');

await db.query('delete from trips where id = $1', [TRIP]);
const left = await one(
  `select (select count(*) from places)::int p, (select count(*) from availability)::int a,
          (select count(*) from plan_items where trip_id = $1)::int plan`,
  [TRIP],
);
if (left.a !== 0) throw new Error('quedó disponibilidad tras borrar el viaje');
if (left.plan !== 0) throw new Error('quedó calendario tras borrar el viaje');
console.log('✓ borrar el viaje limpia todo');

console.log('\nSQL OK');
