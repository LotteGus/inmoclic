// Única función de Vercel para toda la API: recibe /api/v1/* (ver rewrites en vercel.json)
// y delega en servidor/v1/<ruta>.js según el método HTTP.
import * as salud from '../servidor/v1/salud.js';
import * as catalogos from '../servidor/v1/catalogos.js';
import * as demanda from '../servidor/v1/demanda.js';
import * as busquedas from '../servidor/v1/busquedas.js';
import * as publicaciones from '../servidor/v1/publicaciones.js';
import * as yo from '../servidor/v1/yo.js';
import * as codigo from '../servidor/v1/auth/codigo.js';
import * as verificar from '../servidor/v1/auth/verificar.js';
import * as salir from '../servidor/v1/auth/salir.js';
import * as adminSesion from '../servidor/v1/admin/sesion.js';
import * as adminResumen from '../servidor/v1/admin/resumen.js';
import * as adminInmuebles from '../servidor/v1/admin/inmuebles.js';
import * as adminBusquedas from '../servidor/v1/admin/busquedas.js';

const rutas = {
  salud, catalogos, demanda, busquedas, publicaciones, yo,
  'auth/codigo': codigo, 'auth/verificar': verificar, 'auth/salir': salir,
  'admin/sesion': adminSesion, 'admin/resumen': adminResumen, 'admin/inmuebles': adminInmuebles, 'admin/busquedas': adminBusquedas
};

export async function manejarApi(request) {
  const ruta = new URL(request.url).pathname.replace(/^\/api\/v1\/?/, '').replace(/\/$/, '');
  const modulo = rutas[ruta];
  if (!modulo) return Response.json({ error: 'No existe esa ruta de la API.' }, { status: 404 });
  const fn = modulo[request.method];
  if (!fn) return Response.json({ error: 'Método no permitido.' }, { status: 405, headers: { Allow: Object.keys(modulo).join(', ') } });
  return fn(request);
}

export default { fetch: manejarApi };
