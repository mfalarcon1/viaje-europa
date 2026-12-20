/**
 * Separa un archivo .sql simple en sentencias: corta en ';' fuera de strings y comentarios '--'.
 * Suficiente para scripts/seed.sql (no soporta bloques $$...$$; para eso están las migraciones).
 */
export function splitSqlStatements(text) {
  const out = [];
  let cur = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (!inString && ch === '-' && text[i + 1] === '-') {
      while (i < text.length && text[i] !== '\n') i++;
      cur += '\n';
      continue;
    }
    if (ch === "'") {
      if (inString && text[i + 1] === "'") {
        cur += "''";
        i++;
        continue;
      }
      inString = !inString;
    }
    if (ch === ';' && !inString) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
