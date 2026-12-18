// Catálogos en memoria por instancia (cambian muy poco).
import { db } from './db.js';
import { normalizar } from './formularios.js';

let cache = null, cacheEn = 0;
export async function catalogos() {
  if (cache && Date.now() - cacheEn < 5 * 60 * 1000) return cache;
  const sql = db();
  // Una sola consulta: el pooler de Supabase en modo transacción no se lleva bien con varias en paralelo
  // por la misma conexión.
  const [fila] = await sql`
    SELECT
      (SELECT coalesce(json_agg(t ORDER BY t.id), '[]') FROM (SELECT id, clave, nombre, usa_dormitorios, usa_banos, usa_rubro FROM tipos_inmueble) t) AS tipos,
      (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM (SELECT id, clave, nombre FROM rubros) r) AS rubros,
      (SELECT coalesce(json_agg(c ORDER BY c.id), '[]') FROM (SELECT id, clave, nombre, aplica_a, aplica_tipos FROM caracteristicas) c) AS caracteristicas,
      (SELECT coalesce(json_agg(z ORDER BY z.nivel, z.nombre), '[]') FROM (
         SELECT z.id, z.nombre, z.nivel, z.padre_id, p.nombre AS padre FROM zonas z LEFT JOIN zonas p ON p.id = z.padre_id) z) AS zonas`;
  const { tipos, rubros, caracteristicas, zonas } = fila;
  cache = { tipos, rubros, caracteristicas, zonas };
  cacheEn = Date.now();
  return cache;
}

const porNombre = (filas, valor) => filas.find((f) => normalizar(f.nombre) === normalizar(valor) || f.clave === normalizar(valor));

export async function tipoId(valor) { const c = await catalogos(); return porNombre(c.tipos, valor)?.id ?? null; }
export async function tipo(valor) { const c = await catalogos(); return porNombre(c.tipos, valor) ?? null; }

export async function rubro(valor) {
  if (!valor) return { rubro_id: null, rubro_otro: null };
  const c = await catalogos();
  const r = porNombre(c.rubros, valor);
  if (r) return { rubro_id: r.id, rubro_otro: null };
  const otro = porNombre(c.rubros, 'Otro');
  return { rubro_id: otro.id, rubro_otro: String(valor).slice(0, 120) };
}

export async function caracteristicaIds(valores) {
  const c = await catalogos();
  return [...new Set(valores.map((v) => porNombre(c.caracteristicas, v)?.id).filter(Boolean))];
}

// "Villa Morra", "Luque", "San Antonio, Asunción" (barrio) o "San Antonio, Central" (ciudad).
// La segunda parte, si viene, elige entre zonas con el mismo nombre según su zona madre.
// Sin ella se prefiere ciudad, luego barrio, luego departamento ("San Antonio" a secas es la ciudad).
export async function zonaId(valor) {
  if (!valor) return null;
  const c = await catalogos();
  const partes = String(valor).split(',').map((p) => normalizar(p)).filter(Boolean);
  const orden = { ciudad: 0, barrio: 1, departamento: 2 };
  const candidatos = c.zonas
    .filter((z) => normalizar(z.nombre) === partes[0])
    .sort((a, b) => {
      if (partes[1]) {
        const pa = normalizar(a.padre) === partes[1] ? 0 : 1, pb = normalizar(b.padre) === partes[1] ? 0 : 1;
        if (pa !== pb) return pa - pb;
      }
      return orden[a.nivel] - orden[b.nivel];
    });
  return candidatos[0]?.id ?? null;
}

// Varias zonas elegidas en el mapa (["Villa Morra, Asunción", "Luque, Central"]).
// Devuelve los ids reconocidos, sin repetir (como mucho 100: "Toda Asunción" son ~70 barrios).
export async function zonaIds(valores) {
  const ids = [];
  for (const v of valores.slice(0, 100)) {
    const id = await zonaId(v);
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}
