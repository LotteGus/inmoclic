// Recorridos de alquiler (buscar y publicar) hasta su página de confirmación
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:3000';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errores = []; p.on('pageerror', (e) => errores.push(e.message));
  const tel = '+59597' + String(Date.now()).slice(-7);

  await p.goto(base + '/alquilar');
  await p.fill('#f-zona', 'Luque');
  await p.fill('#f-presupuesto', '4500000');
  await p.click('form [type="submit"]');
  await p.waitForURL(/activar-alertas/);
  await p.fill('#f-whatsapp', tel);
  await p.check('input[name="consentimiento"]');
  await p.click('form [type="submit"]');
  await p.waitForURL(/gracias-busqueda-alquiler/, { timeout: 10000 });
  console.log('búsqueda alquiler ->', p.url(), '|', await p.textContent('h1'));

  await p.goto(base + '/publicar');
  await p.check('input[name="operacion"][value="alquiler"]', { force: true });
  await p.fill('input[name="zona"]', 'Luque');
  await p.click('form [type="submit"]');
  await p.waitForURL(/publicar-inmueble/);
  await p.check('input[name="tipo"][value="Departamento"]', { force: true });
  await p.fill('input[name="alquiler"]', '4000000');
  await p.click('form [type="submit"]');
  await p.waitForURL(/publicar-contacto/);
  await p.fill('#f-nombre', 'Prueba');
  await p.fill('#f-whatsapp', tel);
  await p.check('input[name="consentimiento"]');
  await p.click('form [type="submit"]');
  await p.waitForURL(/gracias-publicacion-alquiler/, { timeout: 10000 });
  console.log('publicación alquiler ->', p.url(), '|', await p.textContent('h1'));
  console.log(errores.length ? 'ERRORES JS: ' + errores.join(' | ') : 'sin errores JS');
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
