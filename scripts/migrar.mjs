// Aplica las migraciones de db/migraciones en orden. Corre en cada build de Vercel.
// Usa la conexión directa (sin pooler) que inyecta la integración de Supabase.
import { readdir, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const url = process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL_DIRECTA;
if (!url) {
  console.warn('[migrar] Sin POSTGRES_URL_NON_POOLING: todavía no hay base conectada, se omiten las migraciones.');
  process.exit(0);
}

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migraciones');
const local = /localhost|127\.0\.0\.1|host=\/tmp/.test(url);
const u = new URL(url); u.search = '';
const sql = postgres(u.toString(), { ssl: local ? false : 'require', max: 1, onnotice: (n) => console.log('[migrar]', n.message) });

try {
  await sql`CREATE TABLE IF NOT EXISTS _migraciones (nombre text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())`;
  const hechas = new Set((await sql`SELECT nombre FROM _migraciones`).map((r) => r.nombre));
  const archivos = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  for (const f of archivos) {
    if (hechas.has(f)) continue;
    const texto = await readFile(join(dir, f), 'utf8');
    await sql.begin(async (tx) => {
      await tx.unsafe(texto);
      await tx`INSERT INTO _migraciones (nombre) VALUES (${f})`;
    });
    console.log(`[migrar] aplicada ${f}`);
  }
  console.log('[migrar] base al día');
} catch (e) {
  console.error('[migrar] falló:', e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
