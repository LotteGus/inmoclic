// POST /api/v1/auth/verificar — valida el código y abre la sesión
import { db, HttpError } from '../../../lib/db.js';
import { manejar, json, leerJSON } from '../../../lib/http.js';
import { whatsappE164 } from '../../../lib/formularios.js';
import { hashCodigo, crearCookie } from '../../../lib/sesion.js';

const INVALIDO = 'El código no es correcto o venció. Pedí uno nuevo.';

export const POST = manejar(async (request) => {
  const { whatsapp, codigo } = await leerJSON(request);
  if (!/^\d{6}$/.test(String(codigo || ''))) throw new HttpError(422, 'Ingresá los 6 dígitos del código.');
  const e164 = whatsappE164(whatsapp);
  const sql = db();
  const [u] = await sql`SELECT id FROM usuarios WHERE whatsapp = ${e164} AND borrado_en IS NULL`;
  if (!u) throw new HttpError(401, INVALIDO);
  const [a] = await sql`
    SELECT id, secreto_hash, intentos FROM accesos
    WHERE usuario_id = ${u.id} AND tipo = 'codigo' AND usado_en IS NULL AND expira_en > now()
    ORDER BY creado_en DESC LIMIT 1`;
  if (!a || a.intentos >= 5) throw new HttpError(401, INVALIDO);
  if (a.secreto_hash !== hashCodigo(String(codigo), u.id)) {
    await sql`UPDATE accesos SET intentos = intentos + 1 WHERE id = ${a.id}`;
    throw new HttpError(401, INVALIDO);
  }
  await sql`UPDATE accesos SET usado_en = now() WHERE id = ${a.id}`;
  await sql`UPDATE usuarios SET verificado_en = coalesce(verificado_en, now()) WHERE id = ${u.id}`;
  return json({ ok: true }, { headers: { 'Set-Cookie': crearCookie(u.id) } });
});
