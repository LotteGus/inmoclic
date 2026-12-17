// Sesión sin contraseña: cookie firmada con HMAC (HttpOnly, Secure, SameSite=Lax), 30 días.
import { createHmac, timingSafeEqual, randomInt, createHash } from 'node:crypto';
import { HttpError } from './db.js';

const COOKIE = 'inmoclic_sesion';
const DIAS = 30;

export function secreto() {
  const s = process.env.SESSION_SECRET || process.env.SUPABASE_JWT_SECRET;
  if (!s) {
    if (process.env.VERCEL_ENV) throw new HttpError(503, 'Falta configurar la clave de sesión.');
    return 'solo-desarrollo-local';
  }
  return s;
}

const b64 = (s) => Buffer.from(s).toString('base64url');
const firma = (s) => createHmac('sha256', secreto()).update(s).digest('base64url');

export function crearCookie(usuarioId) {
  const exp = Math.floor(Date.now() / 1000) + DIAS * 86400;
  const datos = b64(JSON.stringify({ u: String(usuarioId), exp }));
  const valor = `${datos}.${firma(datos)}`;
  const seguro = process.env.VERCEL_ENV ? '; Secure' : '';
  return `${COOKIE}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DIAS * 86400}${seguro}`;
}

export function borrarCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function usuarioDeSesion(request) {
  const cookies = Object.fromEntries((request.headers.get('cookie') || '').split(/;\s*/).filter(Boolean).map((c) => {
    const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)];
  }));
  const v = cookies[COOKIE];
  if (!v || !v.includes('.')) return null;
  const [datos, f] = v.split('.');
  const esperado = Buffer.from(firma(datos));
  const recibido = Buffer.from(f);
  if (esperado.length !== recibido.length || !timingSafeEqual(esperado, recibido)) return null;
  try {
    const p = JSON.parse(Buffer.from(datos, 'base64url').toString());
    return p.exp > Date.now() / 1000 ? p.u : null;
  } catch { return null; }
}

export function exigirSesion(request) {
  const u = usuarioDeSesion(request);
  if (!u) throw new HttpError(401, 'Tu sesión venció. Volvé a ingresar con tu WhatsApp.');
  return u;
}

// Códigos de ingreso: 6 dígitos, solo se guarda el hash.
export const nuevoCodigo = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
export const hashCodigo = (codigo, usuarioId) =>
  createHash('sha256').update(`${secreto()}:${usuarioId}:${codigo}`).digest('hex');
