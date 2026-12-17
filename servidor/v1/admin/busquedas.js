// GET /api/v1/admin/busquedas — la demanda: búsquedas con su contacto y cuántos inmuebles le encajan
import { db } from '../../../lib/db.js';
import { manejar, json } from '../../../lib/http.js';
import { exigirAdmin } from '../../../lib/admin.js';

const ESTADOS = ['activa', 'pausada', 'cerrada'];
const POR_PAGINA = 30;

export const GET = manejar(async (request) => {
  await exigirAdmin(request);
  const p = new URL(request.url).searchParams;
  const estado = ESTADOS.includes(p.get('estado')) ? p.get('estado') : null;
  const operacion = ['venta', 'alquiler'].includes(p.get('operacion')) ? p.get('operacion') : null;
  const q = (p.get('q') || '').trim().slice(0, 80);
  const pagina = Math.max(1, Math.min(1000, parseInt(p.get('pagina'), 10) || 1));
  const patron = q ? `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%` : null;

  const filas = await db()`
    SELECT b.id::text, b.estado, b.operacion, b.precio_max, b.moneda, b.dormitorios_min, b.banos_min,
           b.superficie_min_m2, b.mudanza_desde, b.frecuencia_avisos, b.creado_en, b.zona_texto,
           r.nombre AS rubro, b.rubro_otro,
           u.nombre AS contacto_nombre, u.whatsapp AS contacto_whatsapp, u.email AS contacto_email,
           (SELECT coalesce(json_agg(t.nombre ORDER BY t.id), '[]') FROM busqueda_tipos bt JOIN tipos_inmueble t ON t.id = bt.tipo_id WHERE bt.busqueda_id = b.id) AS tipos,
           (SELECT coalesce(json_agg(z.nombre ORDER BY z.nombre), '[]') FROM busqueda_zonas bz JOIN zonas z ON z.id = bz.zona_id WHERE bz.busqueda_id = b.id) AS zonas,
           (SELECT coalesce(json_agg(c.nombre ORDER BY c.id), '[]') FROM busqueda_caracteristicas bc JOIN caracteristicas c ON c.id = bc.caracteristica_id WHERE bc.busqueda_id = b.id) AS extras,
           (SELECT count(*)::int FROM coincidencias co WHERE co.busqueda_id = b.id) AS coincidencias,
           count(*) OVER ()::int AS total
    FROM busquedas b
    JOIN usuarios u ON u.id = b.usuario_id
    LEFT JOIN rubros r ON r.id = b.rubro_id
    WHERE b.estado <> 'borrador'
      AND (${estado}::estado_busqueda IS NULL OR b.estado = ${estado}::estado_busqueda)
      AND (${operacion}::operacion IS NULL OR b.operacion = ${operacion}::operacion)
      AND (${patron}::text IS NULL OR b.zona_texto ILIKE ${patron} OR u.nombre ILIKE ${patron}
           OR u.whatsapp ILIKE ${patron} OR u.email::text ILIKE ${patron})
    ORDER BY b.creado_en DESC
    LIMIT ${POR_PAGINA} OFFSET ${(pagina - 1) * POR_PAGINA}`;
  return json({ total: filas[0]?.total ?? 0, pagina, por_pagina: POR_PAGINA, items: filas.map(({ total, ...f }) => f) });
});
