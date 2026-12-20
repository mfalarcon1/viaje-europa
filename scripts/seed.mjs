// Carga el viaje de demo (scripts/seed.sql) en la base de datos de DATABASE_URL, en una transacción.
// Uso: npm run db:seed   → luego únete en la app con el código DEMO27.
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';
import { splitSqlStatements } from './sql-split.mjs';

try {
  process.loadEnvFile('.env.local');
} catch {
  // sin .env.local
}
if (!process.env.DATABASE_URL) {
  console.error('[seed] Falta DATABASE_URL.');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const statements = splitSqlStatements(readFileSync(new URL('./seed.sql', import.meta.url), 'utf8'));
await sql.transaction(statements.map((s) => sql.query(s)));
console.log(`[seed] Viaje de demo cargado (${statements.length} sentencias). Código de invitación: DEMO27`);
