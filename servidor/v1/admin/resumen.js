// GET /api/v1/admin/resumen — totales de oferta y demanda para el encabezado del panel
import { db } from '../../../lib/db.js';
import { manejar, json } from '../../../lib/http.js';
import { exigirAdmin } from '../../../lib/admin.js';

export const GET = manejar(async (request) => {
  await exigirAdmin(request);
  // Una sola consulta (el pooler de Supabase no se lleva bien con varias en paralelo).
  const [r] = await db()`
    SELECT
      (SELECT coalesce(json_object_agg(estado, n), '{}') FROM (SELECT estado, count(*)::int AS n FROM inmuebles GROUP BY estado) e) AS inmuebles,
      (SELECT count(*)::int FROM inmuebles WHERE estado = 'en_revision' AND zona_id IS NULL) AS en_revision_sin_zona,
      (SELECT min(creado_en) FROM inmuebles WHERE estado = 'en_revision') AS revision_mas_antigua,
      (SELECT coalesce(json_object_agg(estado, n), '{}') FROM (SELECT estado, count(*)::int AS n FROM busquedas GROUP BY estado) e) AS busquedas,
      (SELECT coalesce(json_object_agg(operacion, n), '{}') FROM (SELECT operacion, count(*)::int AS n FROM busquedas WHERE estado = 'activa' GROUP BY operacion) e) AS busquedas_activas,
      (SELECT count(*)::int FROM busquedas WHERE estado = 'activa' AND creado_en > now() - interval '7 days') AS busquedas_7d,
      (SELECT count(*)::int FROM inmuebles WHERE creado_en > now() - interval '7 days') AS inmuebles_7d,
      (SELECT count(*)::int FROM usuarios WHERE borrado_en IS NULL) AS usuarios,
      (SELECT count(*)::int FROM coincidencias) AS coincidencias`;
  return json(r);
});
