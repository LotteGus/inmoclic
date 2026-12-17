// Recorridos completos en el navegador contra el servidor local o un despliegue:
// node test/e2e-api.cjs http://localhost:3000
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:3000';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errores = [];
  p.on('pageerror', (e) => errores.push(e.message));
  const tel = '+59598' + String(Date.now()).slice(-7);

  // Comprar -> activar alertas -> gracias
  await p.goto(base + '/comprar');
  await p.fill('#f-zona', 'Villa Morra');
  await p.fill('#f-presupuesto', '200000');
  await p.click('form [type="submit"]');
  await p.waitForURL(/activar-alertas/);
  await p.fill('#f-whatsapp', tel);
  await p.check('input[name="consentimiento"]');
  await Promise.all([p.waitForResponse((r) => r.url().includes('/api/v1/busquedas')), p.click('form [type="submit"]')]);
  await p.waitForURL(/gracias-busqueda-compra/);
  console.log('búsqueda OK ->', p.url());

  // Publicar 1 -> 2 -> 3 -> gracias
  await p.goto(base + '/publicar');
  await p.check('input[name="perfil"][value="particular"]', { force: true });
  await p.check('input[name="operacion"][value="venta"]', { force: true });
  await p.fill('input[name="zona"]', 'Villa Morra');
  await p.click('form [type="submit"]');
  await p.waitForURL(/publicar-inmueble/);
  const demanda = p.waitForResponse((r) => r.url().includes('/api/v1/demanda'));
  await p.check('input[name="tipo"][value="Casa"]', { force: true });
  await p.fill('input[name="precio"]:not([disabled])', '190000');
  await demanda;
  await p.waitForTimeout(800);
  console.log('contador demanda:', await p.textContent('[data-match-count]'));
  await p.click('form [type="submit"]');
  await p.waitForURL(/publicar-contacto/);
  await p.fill('#f-whatsapp', tel);
  const nombre = await p.$('#f-nombre'); if (nombre) await nombre.fill('Prueba');
  await p.check('input[name="consentimiento"]');
  const [r] = await Promise.all([p.waitForResponse((r) => r.url().includes('/api/v1/publicaciones')), p.click('form [type="submit"]')]);
  console.log('publicación ->', r.status());
  await p.waitForURL(/gracias-publicacion-venta/);

  // Error visible si falta el consentimiento
  await p.goto(base + '/activar-alertas?origen=compra');
  await p.fill('#f-whatsapp', '123');
  await p.check('input[name="consentimiento"]');
  await Promise.all([p.waitForResponse((r) => r.url().includes('/api/v1/busquedas')), p.click('form [type="submit"]')]);
  await p.waitForSelector('[data-form-error]');
  console.log('error mostrado:', await p.textContent('[data-form-error]'));
  console.log(errores.length ? 'ERRORES JS: ' + errores.join(' | ') : 'sin errores JS');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
