// GET /api/v1/catalogos — zonas, tipos, rubros y características para los formularios
import { catalogos } from '../../lib/catalogos.js';
import { manejar } from '../../lib/http.js';

export const GET = manejar(async () => {
  const c = await catalogos();
  return Response.json(c, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' } });
});
