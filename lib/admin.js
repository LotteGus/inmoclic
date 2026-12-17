// Acceso al panel de administración.
// Dos formas de entrar:
//  1. Clave de administración (variable ADMIN_CLAVE en Vercel). Es la forma provisoria mientras los
//     códigos por WhatsApp no se envían. Abre una cookie propia del panel, firmada, que dura 12 horas
//     y solo viaja a /api/v1/admin. Si se cambia ADMIN_CLAVE, todas las sesiones del panel se cierran.
//  2. Sesión normal de Inmoclic (código por WhatsApp) de un usuario con usuarios.es_admin = true.
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import { db, HttpError } from './db.js';
import { secreto, usuarioDeSesion } from './sesion.js';

const COOKIE = 'inmoclic_admin';
const HORAS = 12;
const LARGO_MINIMO = 16;
const MAX_FALLOS = 8;            // por IP cada 15 minutos

export function claveAdmin() {
  const c = process.env.ADMIN_CLAVE;
  if (c && c.length >= LARGO_MINIMO) return c;
  if (!process.env.VERCEL_ENV) return c || 'clave-local-de-prueba';  // solo desarrollo local
  return null;
}

const b64 = (s) => Buffer.from(s).toString('base64url');
const hmac = (s) => createHmac('sha256', secreto()).update(`admin:${s}`).digest('base64url');
// Huella de la clave vigente: cambiar ADMIN_CLAVE invalida las cookies emitidas con la anterior.
const huella = () => createHash('sha256').update(`${secreto()}:${claveAdmin() || ''}`).digest('base64url').slice(0, 16);

function iguales(a, b) {
  const x = createHash('sha256').update(String(a)).digest();
  const y = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(x, y);
}

export function crearCookieAdmin() {
  const exp = Math.floor(Date.now() / 1000) + HORAS * 3600;
  const datos = b64(JSON.stringify({ exp, h: huella() }));
  const seguro = process.env.VERCEL_ENV ? '; Secure' : '';
  return `${COOKIE}=${datos}.${hmac(datos)}; Path=/api/v1/admin; HttpOnly; SameSite=Strict; Max-Age=${HORAS * 3600}${seguro}`;
}

export function borrarCookieAdmin() {
  return `${COOKIE}=; Path=/api/v1/admin; HttpOnly; SameSite=Strict; Max-Age=0`;
}

function cookieAdminValida(request) {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m || !m[1].includes('.')) return false;
  const [datos, f] = m[1].split('.');
  const esperado = Buffer.from(hmac(datos));
  const recibido = Buffer.from(f || '');
  if (esperado.length !== recibido.length || !timingSafeEqual(esperado, recibido)) return false;
  try {
    const p = JSON.parse(Buffer.from(datos, 'base64url').toString());
    return p.exp > Date.now() / 1000 && claveAdmin() !== null && p.h === huella();
  } catch { return false; }
}

// Pedidos que cambian datos: deben venir de la misma web (además de SameSite=Strict en la cookie).
function mismoOrigen(request) {
  if (request.method === 'GET') return true;
  const origen = request.headers.get('origin');
  if (!origen) return false;
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  try { return new URL(origen).host === host; } catch { return false; }
}

// Devuelve cómo entró ('clave' o 'whatsapp'); si no es administrador, corta con 401/403.
export async function exigirAdmin(request) {
  if (!mismoOrigen(request)) throw new HttpError(403, 'Pedido rechazado: no viene de la web de Inmoclic.');
  if (cookieAdminValida(request)) return 'clave';
  const usuario = usuarioDeSesion(request);
  if (usuario) {
    const [u] = await db()`SELECT es_admin FROM usuarios WHERE id = ${usuario} AND borrado_en IS NULL`;
    if (u?.es_admin) return 'whatsapp';
  }
  throw new HttpError(401, 'Ingresá con la clave de administración.');
}

export function ipDe(request) {
  return (request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
}

// Valida la clave con límite de intentos por IP. Devuelve la cookie a enviar.
export async function ingresarConClave(request, clave) {
  if (!mismoOrigen(request)) throw new HttpError(403, 'Pedido rechazado: no viene de la web de Inmoclic.');
  const vigente = claveAdmin();
  if (!vigente) {
    throw new HttpError(503, `El panel todavía no tiene clave. Cargá ADMIN_CLAVE (${LARGO_MINIMO} caracteres o más) en Vercel y volvé a desplegar.`);
  }
  const sql = db();
  const ip = ipDe(request);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM admin_intentos WHERE ip = ${ip} AND NOT ok AND creado_en > now() - interval '15 minutes'`;
  if (n >= MAX_FALLOS) throw new HttpError(429, 'Demasiados intentos fallidos. Esperá 15 minutos y probá de nuevo.');
  const ok = typeof clave === 'string' && clave.length > 0 && iguales(clave, vigente);
  await sql`INSERT INTO admin_intentos (ip, ok) VALUES (${ip}, ${ok})`;
  if (!ok) {
    await new Promise((r) => setTimeout(r, 600));
    const quedan = MAX_FALLOS - n - 1;
    throw new HttpError(401, quedan > 0 ? `La clave no es correcta. Te quedan ${quedan} intentos.` : 'La clave no es correcta. Esperá 15 minutos y probá de nuevo.');
  }
  return crearCookieAdmin();
}
