// Servidor local que imita a Vercel: sirve public/ con URLs limpias y pasa /api/v1/* a api/index.js.
// Uso: POSTGRES_URL=postgres://... node scripts/dev.mjs  (puerto 3000)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const tipos = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
const puerto = Number(process.env.PORT || 3000);

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${puerto}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      const { manejarApi } = await import(pathToFileURL(join(raiz, 'api', 'index.js')).href);
      const cuerpo = await new Promise((ok) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); });
      const request = new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : cuerpo });
      const r = await manejarApi(request);
      const headers = {}; r.headers.forEach((v, k) => { headers[k] = v; });
      res.writeHead(r.status, headers).end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    let ruta = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!extname(ruta)) ruta += '.html';
    const archivo = join(raiz, 'public', ruta);
    await stat(archivo);
    res.writeHead(200, { 'Content-Type': tipos[extname(ruta)] || 'application/octet-stream' }).end(await readFile(archivo));
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ERR_MODULE_NOT_FOUND') { res.writeHead(404).end('No encontrado'); return; }
    console.error(e); res.writeHead(500).end('Error');
  }
}).listen(puerto, () => console.log(`Inmoclic local en http://localhost:${puerto}`));
