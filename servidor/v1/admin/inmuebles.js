// /api/v1/admin/inmuebles — la oferta.
// GET: lista con filtros (estado, operación, texto) · POST {id, accion, motivo?, zona_id?}: moderar.
import { db, HttpError } from '../../../lib/db.js';
import { manejar, json, leerJSON } from '../../../lib/http.js';
import { exigirAdmin } from '../../../lib/admin.js';

const ESTADOS = ['en_revision', 'publicado', 'pausado', 'rechazado', 'vendido', 'alquilado'];
const POR_PAGINA = 30;

// Qué hace cada acción y desde qué estados se permite.
const ACCIONES = {
  aprobar:  { a: 'publicado',   desde: ['en_revision', 'rechazado', 'pausado'] },
  rechazar: { a: 'rechazado',   desde: ['en_revision', 'publicado', 'pausado'] },
  pausar:   { a: 'pausado',     desde: ['publicado'] },
  revisar:  { a: 'en_revision', desde: ['publicado', 'rechazado', 'pausado'] }
};

export const GET = manejar(async (request) => {
  await exigirAdmin(request);
  const p = new URL(request.url).searchParams;
  const estado = ESTADOS.includes(p.get('estado')) ? p.get('estado') : null;
  const operacion = ['venta', 'alquiler'].includes(p.get('operacion')) ? p.get('operacion') : null;
  const q = (p.get('q') || '').trim().slice(0, 80);
  const pagina = Math.max(1, Math.min(1000, parseInt(p.get('pagina'), 10) || 1));
  const patron = q ? `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%` : null;
  // En revisión: primero los más viejos (los que más esperan). El resto: los más nuevos primero.
  const viejosPrimero = estado === 'en_revision';

  const filas = await db()`
    SELECT i.id::text, i.estado, i.operacion, i.perfil, i.titulo, i.descripcion, i.direccion,
           i.precio, i.moneda, i.dormitorios, i.banos, i.superficie_m2, i.terreno_m2, i.frente_m, i.cocheras,
           i.zona_id, i.zona_texto, z.nombre AS zona, zp.nombre AS zona_padre,
           t.nombre AS tipo, r.nombre AS rubro, i.rubro_otro,
           i.creado_en, i.publicado_en, i.moderado_en, i.motivo_rechazo,
           u.nombre AS contacto_nombre, u.whatsapp AS contacto_whatsapp, u.email AS contacto_email, u.canal_contacto,
           (SELECT coalesce(json_agg(c.nombre ORDER BY c.id), '[]') FROM inmueble_caracteristicas ic JOIN caracteristicas c ON c.id = ic.caracteristica_id WHERE ic.inmueble_id = i.id) AS caracteristicas,
           (SELECT count(*)::int FROM coincidencias co WHERE co.inmueble_id = i.id) AS coincidencias,
           demanda_para(i.operacion, i.tipo_id, i.zona_id, i.precio_pyg, i.dormitorios, i.banos)::int AS demanda,
           count(*) OVER ()::int AS total
    FROM inmuebles i
    JOIN usuarios u ON u.id = i.anunciante_id
    JOIN tipos_inmueble t ON t.id = i.tipo_id
    LEFT JOIN zonas z ON z.id = i.zona_id
    LEFT JOIN zonas zp ON zp.id = z.padre_id
    LEFT JOIN rubros r ON r.id = i.rubro_id
    WHERE i.estado <> 'borrador'
      AND (${estado}::estado_inmueble IS NULL OR i.estado = ${estado}::estado_inmueble)
      AND (${operacion}::operacion IS NULL OR i.operacion = ${operacion}::operacion)
      AND (${patron}::text IS NULL OR i.titulo ILIKE ${patron} OR i.descripcion ILIKE ${patron}
           OR i.zona_texto ILIKE ${patron} OR z.nombre ILIKE ${patron} OR u.nombre ILIKE ${patron}
           OR u.whatsapp ILIKE ${patron} OR u.email::text ILIKE ${patron} OR i.id::text = ${q})
    ORDER BY CASE WHEN ${viejosPrimero} THEN i.creado_en END ASC,
             i.creado_en DESC
    LIMIT ${POR_PAGINA} OFFSET ${(pagina - 1) * POR_PAGINA}`;
  return json({ total: filas[0]?.total ?? 0, pagina, por_pagina: POR_PAGINA, items: filas.map(({ total, ...f }) => f) });
});

export const POST = manejar(async (request) => {
  await exigirAdmin(request);
  const { id, accion, motivo, zona_id } = await leerJSON(request);
  const regla = ACCIONES[accion];
  if (!regla) throw new HttpError(422, 'Acción desconocida.');
  if (!/^\d{1,18}$/.test(String(id ?? ''))) throw new HttpError(422, 'Falta el inmueble.');
  const texto = typeof motivo === 'string' ? motivo.trim().slice(0, 500) : '';
  if (accion === 'rechazar' && !texto) throw new HttpError(422, 'Elegí o escribí el motivo del rechazo.');
  const zona = zona_id == null || zona_id === '' ? null : Number(zona_id);
  if (zona !== null && !Number.isInteger(zona)) throw new HttpError(422, 'La zona elegida no es válida.');

  const sql = db();
  const resultado = await sql.begin(async (tx) => {
    const [actual] = await tx`SELECT estado, zona_id FROM inmuebles WHERE id = ${id} FOR UPDATE`;
    if (!actual) throw new HttpError(404, 'Ese inmueble ya no existe.');
    if (!regla.desde.includes(actual.estado)) {
      throw new HttpError(409, `No se puede ${accion} un inmueble que está ${actual.estado.replace('_', ' ')}. Actualizá la lista.`);
    }
    if (zona !== null) {
      const [z] = await tx`SELECT 1 FROM zonas WHERE id = ${zona}`;
      if (!z) throw new HttpError(422, 'La zona elegida no existe.');
    }
    const [nuevo] = await tx`
      UPDATE inmuebles SET
        estado = ${regla.a}::estado_inmueble,
        zona_id = coalesce(${zona}::int, zona_id),
        motivo_rechazo = ${accion === 'rechazar' ? texto : null},
        moderado_en = now()
      WHERE id = ${id}
      RETURNING estado, zona_id, publicado_en, moderado_en, motivo_rechazo`;
    await tx`
      INSERT INTO moderaciones (inmueble_id, estado_anterior, estado_nuevo, motivo, zona_id)
      VALUES (${id}, ${actual.estado}, ${regla.a}::estado_inmueble, ${texto || null}, ${zona})`;
    return nuevo;
  });

  // Al aprobar, cruce inmediato con las búsquedas (pg_cron lo repite cada minuto si esto falla).
  let coincidencias = null;
  if (accion === 'aprobar') {
    try {
      await sql`SELECT procesar_eventos()`;
      [{ n: coincidencias }] = await sql`SELECT count(*)::int AS n FROM coincidencias WHERE inmueble_id = ${id}`;
    } catch (e) { console.error('procesar_eventos', e); }
  }
  return json({ ok: true, id: String(id), ...resultado, coincidencias });
});
