const { chromium } = require('playwright');
const base = 'file://' + process.argv[2] + '/';
const out = process.argv[3];
(async () => {
  const b = await chromium.launch();
  const report = [];
  for (const [w, h, tag] of [[390, 844, 'm'], [1440, 900, 'd']]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', e => report.push(`${tag} JS error: ${e.message}`));
    for (const f of ['index','comprar','alquilar','activar-alertas','publicar','publicar-inmueble','publicar-contacto','gracias-busqueda-compra','gracias-publicacion-alquiler']) {
      await p.goto(base + f + '.html');
      const sw = await p.evaluate(() => document.documentElement.scrollWidth);
      if (sw > w) report.push(`${tag} ${f}: horizontal overflow ${sw}px`);
      if (['index','comprar','publicar-inmueble','gracias-busqueda-compra'].includes(f)) await p.screenshot({ path: `${out}/${tag}-${f}.png`, fullPage: true });
    }
    await p.close();
  }
  // Flow: comprar -> activar -> gracias compra
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => report.push('flow JS error: ' + e.message));
  await p.goto(base + 'index.html');
  await p.click('a.choice--featured');
  await p.fill('#f-zona', 'Lambaré');
  await p.click('button[type=submit]');
  await p.waitForLoadState();
  report.push('after comprar: ' + p.url().split('/').pop());
  await p.fill('#f-whatsapp', '+595 991 222 333');
  await p.click('button[type=submit]');
  await p.waitForLoadState();
  report.push('after activar: ' + p.url().split('/').pop() + ' | chips: ' + await p.locator('[data-summary] .chip').allTextContents() + ' | phone: ' + await p.locator('[data-phone]').first().textContent() + ' | dataLayer: ' + JSON.stringify(await p.evaluate(() => window.dataLayer)));
  // Flow: alquilar search
  await p.goto(base + 'alquilar.html'); await p.fill('#f-zona', 'Recoleta'); await p.click('button[type=submit]'); await p.waitForLoadState();
  await p.fill('#f-whatsapp', '+595 981 1'); await p.click('button[type=submit]'); await p.waitForLoadState();
  report.push('alquilar flow ends: ' + p.url().split('/').pop());
  // Flow: publicar alquiler
  await p.goto(base + 'publicar.html?perfil=inmobiliaria');
  report.push('perfil preselected: ' + await p.locator('input[name=perfil]:checked').getAttribute('value'));
  await p.click('label.pill:has-text("Alquilar")'); await p.fill('#f-zona', 'Sajonia'); await p.click('button[type=submit]'); await p.waitForLoadState();
  report.push('after paso1: ' + p.url().split('/').pop() + ' | op checked: ' + await p.locator('input[name=operacion]:checked').getAttribute('value') + ' | alquiler visible: ' + await p.locator('#f-alquiler').isVisible() + ' | precio visible: ' + await p.locator('#f-precio').isVisible());
  await p.screenshot({ path: `${out}/m-publicar-inmueble-alquiler.png`, fullPage: true });
  await p.fill('#f-alquiler', '3.800.000'); await p.click('button[type=submit]'); await p.waitForLoadState();
  report.push('after paso2: ' + p.url().split('/').pop() + ' | chips: ' + await p.locator('[data-summary] .chip').allTextContents());
  await p.fill('#f-nombre', 'Ana'); await p.fill('#f-whatsapp', '+595 981 444 555'); await p.click('button[type=submit]'); await p.waitForLoadState();
  report.push('after paso3: ' + p.url().split('/').pop());
  await b.close();
  console.log(report.join('\n'));
})();
