// Aplica las migraciones de drizzle/ a la base de datos de DATABASE_URL.
// - En Vercel corre solo en builds de producción (VERCEL_ENV=production), antes de `next build`.
// - En local: `npm run db:migrate` (usa --force y lee .env.local).
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { migrate } from 'drizzle-orm/neon-http/migrator';

const force = process.argv.includes('--force');
try {
  process.loadEnvFile('.env.local');
} catch {
  // sin .env.local
}

if (!force && process.env.VERCEL_ENV !== 'production') {
  console.log('[migrate] Omitido: solo corre en builds de producción de Vercel o con --force.');
  process.exit(0);
}
if (!process.env.DATABASE_URL) {
  console.error('[migrate] Falta DATABASE_URL.');
  process.exit(1);
}

const db = drizzle({ client: neon(process.env.DATABASE_URL) });
await migrate(db, { migrationsFolder: 'drizzle' });
console.log('[migrate] Migraciones al día.');
