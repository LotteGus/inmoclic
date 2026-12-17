// GET /api/v1/demanda — cuántas búsquedas activas encajan con lo cargado en Publicar (sin datos personales)
import { db } from '../../lib/db.js';
import { manejar, json } from '../../lib/http.js';
import { operacion, monto, moneda, entero } from '../../lib/formularios.js';
import { tipoId, zonaId } from '../../lib/catalogos.js';

export const GET = manejar(async (request) => {
  const q = new URL(request.url).searchParams;
  let op;
  try { op = operacion(q.get('operacion') || 'venta'); } catch { op = 'venta'; }
  const precio = op === 'alquiler' ? monto(q.get('alquiler') || q.get('precio')) : monto(q.get('precio'));
  const mon = op === 'alquiler' && q.get('alquiler') ? 'PYG' : moneda(q.get('moneda'), 'USD');
  const sql = db();
  const [r] = await sql`
    SELECT demanda_para(${op}::operacion, ${await tipoId(q.get('tipo'))}::smallint, ${await zonaId(q.get('zona'))}::int,
                        CASE WHEN ${precio}::numeric IS NULL THEN NULL ELSE a_guaranies(${precio}::numeric, ${mon}::moneda) END,
                        ${entero(q.get('dormitorios'))}::smallint, ${entero(q.get('banos'))}::smallint) AS total`;
  return json({ total: Number(r.total) }, { headers: { 'Cache-Control': 'public, s-maxage=30' } });
});
