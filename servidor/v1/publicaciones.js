// POST /api/v1/publicaciones — Publicar pasos 1 a 3. El inmueble queda "en revisión" hasta que
// moderación lo aprueba (estado = 'publicado'); en ese momento el motor lo cruza con las búsquedas.
import { db, HttpError } from '../../lib/db.js';
import { manejar, json, leerJSON } from '../../lib/http.js';
import * as f from '../../lib/formularios.js';
import { tipo as buscarTipo, zonaId, rubro, caracteristicaIds } from '../../lib/catalogos.js';
import { usuarioPorWhatsapp, registrarConsentimiento } from '../../lib/usuarios.js';
import { crearCookie } from '../../lib/sesion.js';

const PLAZOS = { '6 meses': 6, '12 meses': 12, '24 meses': 24 };

export const POST = manejar(async (request) => {
  const { publicacion: p = {}, contacto: c = {} } = await leerJSON(request);
  f.exigirConsentimiento(c);
  const whatsapp = f.whatsappE164(c.whatsapp);
  const op = f.operacion(p.operacion);
  const tipo = await buscarTipo(p.tipo);
  if (!tipo) throw new HttpError(422, 'Falta elegir el tipo de inmueble.', 2);
  const precio = op === 'alquiler' ? f.monto(p.alquiler ?? p.precio) : f.monto(p.precio);
  if (!precio) throw new HttpError(422, op === 'alquiler' ? 'Falta el precio del alquiler.' : 'Falta el precio de venta.', 2);
  const mon = op === 'alquiler' && p.alquiler ? 'PYG' : f.moneda(p.moneda, 'USD');
  const zona = await zonaId(p.zona);
  const { rubro_id, rubro_otro } = tipo.usa_rubro ? await rubro(p.negocio) : { rubro_id: null, rubro_otro: null };
  const condiciones = f.lista(p.condiciones);
  const caracts = await caracteristicaIds([...f.lista(p.caracteristicas), ...condiciones]);
  const email = f.texto(c.email, 200);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(422, 'Revisá el correo.');

  const sql = db();
  const recientes = await sql`
    SELECT count(*)::int AS n FROM inmuebles i JOIN usuarios u ON u.id = i.anunciante_id
    WHERE u.whatsapp = ${whatsapp} AND i.creado_en > now() - interval '1 day'`;
  if (recientes[0].n >= 20) throw new HttpError(429, 'Ya cargaste muchos inmuebles hoy. Escribinos para una cuenta de inmobiliaria.');

  const resultado = await sql.begin(async (tx) => {
    const usuarioId = await usuarioPorWhatsapp(tx, {
      whatsapp, nombre: f.texto(c.nombre, 120), email,
      canal_contacto: f.texto(c.canal, 40), frecuencia_resumen: f.frecuencia(c.avisos)
    });
    await registrarConsentimiento(tx, usuarioId, 'publicar-contacto');
    const [nuevo] = await tx`
      INSERT INTO inmuebles (anunciante_id, operacion, tipo_id, zona_id, zona_texto, descripcion, precio, moneda, precio_pyg,
                             expensas_pyg, dormitorios, banos, superficie_m2, terreno_m2, frente_m, rubro_id, rubro_otro,
                             estado, perfil, datos_formulario)
      VALUES (${usuarioId}, ${op}, ${tipo.id}, ${zona}, ${f.texto(p.zona, 200)}, ${f.texto(p.descripcion, 5000)},
              ${precio}, ${mon}, a_guaranies(${precio}::numeric, ${mon}::moneda),
              ${f.monto(p.expensas)}, ${tipo.usa_dormitorios ? f.entero(p.dormitorios) : null},
              ${tipo.usa_banos ? f.entero(p.banos) : null}, ${f.entero(p.superficie)}, ${f.entero(p.terreno)},
              ${f.entero(p.frente)}, ${rubro_id}, ${rubro_otro}, 'en_revision', ${f.texto(p.perfil, 40)},
              ${sql.json({ publicacion: p, contacto: { ...c, whatsapp: undefined } })})
      RETURNING id`;
    for (const id of caracts) {
      await tx`INSERT INTO inmueble_caracteristicas (inmueble_id, caracteristica_id) VALUES (${nuevo.id}, ${id})`;
    }
    if (op === 'alquiler') {
      await tx`
        INSERT INTO condiciones_alquiler (inmueble_id, garantia, plazo_minimo_meses, disponible_desde, amoblado, acepta_mascotas)
        VALUES (${nuevo.id}, ${condiciones.includes('Pide garantía') ? 'garante' : null}, ${PLAZOS[p.contrato] ?? null},
                ${f.fecha(p.disponible)}, ${condiciones.includes('Amoblado')}, ${condiciones.includes('Acepta mascotas')})`;
    }
    return { id: nuevo.id, usuarioId };
  });

  return json({ id: String(resultado.id), estado: 'en_revision', zona_reconocida: Boolean(zona) },
    { status: 201, headers: { 'Set-Cookie': crearCookie(resultado.usuarioId) } });
});
