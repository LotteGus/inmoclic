// POST /api/v1/auth/salir — cierra la sesión
import { json } from '../../../lib/http.js';
import { borrarCookie } from '../../../lib/sesion.js';
export async function POST() { return json({ ok: true }, { headers: { 'Set-Cookie': borrarCookie() } }); }
