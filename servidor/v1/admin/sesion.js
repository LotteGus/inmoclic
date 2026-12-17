// /api/v1/admin/sesion — GET: ¿estoy adentro? · POST {clave}: ingresar · DELETE: salir
import { manejar, json, leerJSON } from '../../../lib/http.js';
import { exigirAdmin, ingresarConClave, borrarCookieAdmin, claveAdmin } from '../../../lib/admin.js';

export const GET = manejar(async (request) => {
  const via = await exigirAdmin(request);
  return json({ ok: true, via });
});

export const POST = manejar(async (request) => {
  const { clave } = await leerJSON(request);
  const cookie = await ingresarConClave(request, clave);
  return json({ ok: true, via: 'clave' }, { headers: { 'Set-Cookie': cookie } });
});

export const DELETE = manejar(async () => json({ ok: true, configurado: claveAdmin() !== null }, { headers: { 'Set-Cookie': borrarCookieAdmin() } }));
