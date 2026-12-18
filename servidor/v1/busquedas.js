// POST /api/v1/busquedas — "Decinos qué buscás" (Comprar o Alquilar) + paso 2 (WhatsApp y alertas).
// Crea o reutiliza el usuario, guarda la búsqueda activa y lanza el cruce con los inmuebles publicados.
import { db, HttpError } from '../../lib/db.js';
import { manejar, json, leerJSON } from '../../lib/http.js';
import * as f from '../../lib/formularios.js';
import { tipoId, zonaId, zonaIds, rubro, caracteristicaIds } from '../../lib/catalogos.js';
import { usuarioPorWhatsapp, registrarConsentimiento } from '../../lib/usuarios.js';
import { crearCookie } from '../../lib/sesion.js';

export const POST = manejar(async (request) => {
  const { busqueda: b = {}, contacto: c = {} } = await leerJSON(request);
  f.exigirConsentimiento(c);
  const whatsapp = f.whatsappE164(c.whatsapp);
  const op = f.operacion(b.operacion || b.origen);
  const tipo = await tipoId(b.tipo);
  // Zonas elegidas en el mapa (campo zonas, una por zona) o, si no hay, el texto libre de "¿Dónde?"
  const delMapa = f.lista(b.zonas);
  const zonas = delMapa.length ? await zonaIds(delMapa) : [await zonaId(b.zona)].filter(Boolean);
  const precioMax = f.monto(b.presupuesto);
  const mon = f.moneda(b.moneda, op === 'alquiler' ? 'PYG' : 'USD');
  const { rubro_id, rubro_otro } = await rubro(b.negocio);
  const extras = await caracteristicaIds(f.lista(b.extras));
  const frec = f.frecuencia(c.frecuencia);

  const sql = db();
  const recientes = await sql`
    SELECT count(*)::int AS n FROM busquedas bq JOIN usuarios u ON u.id = bq.usuario_id
    WHERE u.whatsapp = ${whatsapp} AND bq.creado_en > now() - interval '1 day'`;
  if (recientes[0].n >= 10) throw new HttpError(429, 'Ya cargaste muchas búsquedas hoy. Podés editarlas desde tu cuenta.');

  const resultado = await sql.begin(async (tx) => {
    const usuarioId = await usuarioPorWhatsapp(tx, { whatsapp, nombre: f.texto(c.nombre, 120) });
    await registrarConsentimiento(tx, usuarioId, 'activar-alertas');
    const [nueva] = await tx`
      INSERT INTO busquedas (usuario_id, operacion, precio_max, moneda, precio_max_pyg, dormitorios_min,
                             superficie_min_m2, rubro_id, rubro_otro, mudanza_desde, frecuencia_avisos, estado,
                             zona_texto, datos_formulario)
      VALUES (${usuarioId}, ${op}, ${precioMax}, ${mon},
              CASE WHEN ${precioMax}::numeric IS NULL THEN NULL ELSE a_guaranies(${precioMax}::numeric, ${mon}::moneda) END,
              ${f.entero(b.dormitorios)}, ${f.entero(b.superficie_min)}, ${rubro_id}, ${rubro_otro},
              ${f.fecha(b.desde)}, ${frec}, 'borrador', ${f.texto(b.zona, 200)}, ${sql.json({ busqueda: b, contacto: { ...c, whatsapp: undefined } })})
      RETURNING id`;
    if (tipo) await tx`INSERT INTO busqueda_tipos (busqueda_id, tipo_id) VALUES (${nueva.id}, ${tipo})`;
    for (const id of zonas) await tx`INSERT INTO busqueda_zonas (busqueda_id, zona_id) VALUES (${nueva.id}, ${id})`;
    for (const id of extras) {
      await tx`INSERT INTO busqueda_caracteristicas (busqueda_id, caracteristica_id, obligatoria) VALUES (${nueva.id}, ${id}, false)`;
    }
    // Se activa al final, con tipos y zonas ya cargados, para que el evento del motor los vea.
    await tx`UPDATE busquedas SET estado = 'activa' WHERE id = ${nueva.id}`;
    return { id: nueva.id, usuarioId };
  });

  // Cruce inmediato (pg_cron lo repite cada minuto si esto falla)
  let coincidencias = 0;
  try {
    await sql`SELECT procesar_eventos()`;
    [{ n: coincidencias }] = await sql`SELECT count(*)::int AS n FROM coincidencias WHERE busqueda_id = ${resultado.id}`;
  } catch (e) { console.error('procesar_eventos', e); }

  return json({ id: String(resultado.id), coincidencias, zona_reconocida: zonas.length > 0, zonas: zonas.length },
    { status: 201, headers: { 'Set-Cookie': crearCookie(resultado.usuarioId) } });
});
