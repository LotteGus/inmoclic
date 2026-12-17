// GET /api/v1/yo — datos básicos de la sesión y resumen de la cuenta
import { db, HttpError } from '../../lib/db.js';
import { manejar, json } from '../../lib/http.js';
import { exigirSesion } from '../../lib/sesion.js';

export const GET = manejar(async (request) => {
  const id = exigirSesion(request);
  const sql = db();
  const [u] = await sql`
    SELECT u.nombre, u.whatsapp, u.email,
      (SELECT count(*)::int FROM busquedas WHERE usuario_id = u.id AND estado = 'activa') AS busquedas_activas,
      (SELECT count(*)::int FROM inmuebles WHERE anunciante_id = u.id) AS inmuebles
    FROM usuarios u WHERE u.id = ${id} AND u.borrado_en IS NULL`;
  if (!u) throw new HttpError(401, 'Tu sesión venció. Volvé a ingresar con tu WhatsApp.');
  return json(u);
});
