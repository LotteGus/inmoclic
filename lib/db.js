// Conexión a Postgres (Supabase). En Vercel se usa el pooler (POSTGRES_URL, modo transacción),
// por eso prepare: false. Una sola conexión por instancia de función.
import postgres from 'postgres';

let sql;
export function db() {
  if (sql) return sql;
  const url = process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new HttpError(503, 'La base de datos todavía no está conectada.');
  const local = /localhost|127\.0\.0\.1/.test(url);
  sql = postgres(limpiarUrl(url), { ssl: local ? false : 'require', prepare: false, max: 1, idle_timeout: 20, connect_timeout: 10 });
  return sql;
}

export class HttpError extends Error {
  constructor(status, message, paso = null) { super(message); this.status = status; this.paso = paso; }
}

// La integración de Vercel agrega parámetros como ?sslmode=require&supa=base-pooler.x; postgres.js
// mandaría los desconocidos al servidor como ajustes y fallaría. El SSL se configura aparte.
export function limpiarUrl(url) {
  const u = new URL(url);
  u.search = '';
  return u.toString();
}
