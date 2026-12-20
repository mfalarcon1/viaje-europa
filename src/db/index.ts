import 'server-only';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta la variable DATABASE_URL');
  return drizzle({ client: neon(url), schema });
}

type Db = ReturnType<typeof createDb>;
let instance: Db | undefined;

/**
 * Cliente Drizzle sobre el driver HTTP de Neon (ideal para serverless). Se crea al primer uso para que
 * `next build` no falle si DATABASE_URL no está disponible en tiempo de compilación.
 * Escrituras de varias filas: `db.batch([...])` (una transacción, un solo viaje HTTP).
 */
export const db = new Proxy({} as Db, {
  get(_target, prop) {
    instance ??= createDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

export { schema };
