import { HttpError } from './db.js';
export { HttpError };

export const json = (data, init = {}) => Response.json(data, { ...init, headers: { 'Cache-Control': 'no-store', ...(init.headers || {}) } });

export async function leerJSON(request) {
  try { return await request.json(); } catch { throw new HttpError(400, 'El envío no tiene el formato esperado.'); }
}

// Envuelve un manejador: errores conocidos → su código; el resto → 500 sin detalles internos.
export function manejar(fn) {
  return async (request) => {
    try {
      return await fn(request);
    } catch (e) {
      if (e instanceof HttpError) return json(e.paso ? { error: e.message, paso: e.paso } : { error: e.message }, { status: e.status });
      console.error(e);
      return json({ error: 'Algo salió mal de nuestro lado. Probá de nuevo en un momento.' }, { status: 500 });
    }
  };
}

export const enProduccion = () => process.env.VERCEL_ENV === 'production';
