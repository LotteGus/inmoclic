// POST /api/v1/auth/codigo — pide el código de 6 dígitos por WhatsApp (válido 10 minutos)
import { db, HttpError } from '../../../lib/db.js';
import { manejar, json, leerJSON, enProduccion } from '../../../lib/http.js';
import { whatsappE164 } from '../../../lib/formularios.js';
import { nuevoCodigo, hashCodigo } from '../../../lib/sesion.js';
import { whatsappConfigurado, enviarCodigo } from '../../../lib/whatsapp.js';

const RESPUESTA = 'Si el número tiene cuenta en Inmoclic, te llega el código por WhatsApp en unos segundos.';

export const POST = manejar(async (request) => {
  const { whatsapp } = await leerJSON(request);
  const e164 = whatsappE164(whatsapp);
  if (!whatsappConfigurado() && enProduccion()) {
    throw new HttpError(503, 'El ingreso con WhatsApp se habilita en los próximos días. Tus búsquedas y avisos siguen activos.');
  }
  const sql = db();
  const [u] = await sql`SELECT id FROM usuarios WHERE whatsapp = ${e164} AND borrado_en IS NULL`;
  // Misma respuesta exista o no la cuenta, para no revelar qué números están registrados.
  if (!u) return json({ ok: true, mensaje: RESPUESTA });

  const [{ n }] = await sql`SELECT count(*)::int AS n FROM accesos WHERE usuario_id = ${u.id} AND creado_en > now() - interval '1 hour'`;
  if (n >= 5) throw new HttpError(429, 'Pediste varios códigos seguidos. Esperá unos minutos y probá de nuevo.');

  const codigo = nuevoCodigo();
  await sql`
    INSERT INTO accesos (usuario_id, tipo, secreto_hash, expira_en)
    VALUES (${u.id}, 'codigo', ${hashCodigo(codigo, u.id)}, now() + interval '10 minutes')`;

  if (whatsappConfigurado()) {
    const proveedorId = await enviarCodigo(e164, codigo);
    await sql`INSERT INTO notificaciones (usuario_id, tipo, canal, plantilla, estado, proveedor_id, enviada_en)
              VALUES (${u.id}, 'codigo_ingreso', 'whatsapp', ${process.env.WHATSAPP_PLANTILLA_CODIGO || 'codigo_ingreso'},
                      'enviada', ${proveedorId}, now())`;
    return json({ ok: true, mensaje: RESPUESTA });
  }
  // Solo fuera de producción y sin WhatsApp configurado: el código vuelve en la respuesta para probar.
  console.log(`[dev] código de ingreso para ${e164}: ${codigo}`);
  return json({ ok: true, mensaje: RESPUESTA, codigo_dev: codigo });
});
