// GET /api/v1/salud — estado de la API y de la base
import { db } from '../../lib/db.js';
import { json } from '../../lib/http.js';
import { whatsappConfigurado } from '../../lib/whatsapp.js';

export async function GET() {
  let base = 'sin conectar', migraciones = [];
  try {
    const sql = db();
    migraciones = (await sql`SELECT nombre FROM _migraciones ORDER BY nombre`).map((r) => r.nombre);
    base = 'ok';
  } catch (e) {
    base = e.status === 503 ? 'sin conectar' : 'error';
    if (base === 'error') console.error(e);
  }
  return json({ api: 'ok', base, migraciones, whatsapp: whatsappConfigurado() ? 'configurado' : 'pendiente', entorno: process.env.VERCEL_ENV || 'local' },
    { status: base === 'error' ? 503 : 200 });
}
