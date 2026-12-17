const { chromium } = require('playwright');
const base = 'file://' + process.argv[2] + '/';
(async () => {
  const b = await chromium.launch(); const r = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => r.push('JS error: ' + e.message));
  const vis = async (sel) => p.locator(sel).first().isVisible().catch(() => false);
  const state = async () => `dorm=${await vis('input[name=dormitorios]:not([disabled]) + span')} banos=${await vis('input[name=banos]:not([disabled]) + span')} negocio=${await vis('#f-negocio:not([disabled])')} otro=${await vis('input[name=negocio_otro]:not([disabled])')} sup_min=${await vis('input[name=superficie_min]:not([disabled])')} terreno=${await vis('input[name=terreno]:not([disabled])')} extras=[${(await p.$$eval('input[name=extras]:not([disabled]) + span, input[name=caracteristicas]:not([disabled]) + span, input[name=condiciones]:not([disabled]) + span', a => a.filter(x => x.offsetParent).map(x => x.textContent))).join(',')}]`;
  for (const f of ['comprar', 'alquilar', 'publicar-inmueble', 'panel-inmueble-editar']) {
    await p.goto(base + f + '.html');
    const tipos = await p.$$eval('input[name=tipo]', a => a.map(x => x.value));
    r.push(`== ${f}: tipos ${tipos.join(' | ')}`);
    for (const t of tipos) { await p.click(`label.pill:has(input[name=tipo][value="${t}"])`); r.push(`  ${t}: ${await state()}`); }
  }
  // Local + Otro flow on comprar
  await p.goto(base + 'comprar.html');
  await p.click('label.pill:has(input[value="Local"])'); await p.fill('#f-zona', 'Asunción');
  await p.click('button[type=submit]'); await p.waitForTimeout(200);
  r.push('submit local sin negocio stays: ' + p.url().split('/').pop());
  await p.selectOption('#f-negocio', 'Otro');
  r.push('otro visible: ' + await vis('#f-negocio_otro'));
  await p.fill('#f-negocio_otro', 'Gimnasio');
  await p.click('button[type=submit]'); await p.waitForLoadState();
  r.push('-> ' + p.url().split('/').pop() + ' chips: ' + await p.locator('[data-summary] .chip').allTextContents());
  // publicar venta terreno summary
  await p.goto(base + 'publicar-inmueble.html?operacion=venta');
  await p.click('label.pill:has(input[value="Terreno"])'); await p.fill('#f-zona', 'Luque');
  await p.click('button[type=submit]'); await p.waitForLoadState();
  r.push('publicar terreno -> ' + p.url().split('/').pop() + ' chips: ' + await p.locator('[data-summary] .chip').allTextContents());
  // alquiler op with Local
  await p.goto(base + 'publicar-inmueble.html');
  await p.click('label.pill:has(input[value="alquiler"])'); await p.click('label.pill:has(input[value="Local"])');
  r.push('publicar alquiler local: ' + await state());
  for (const w of [360, 1440]) { await p.setViewportSize({ width: w, height: 900 });
    for (const f of ['comprar', 'alquilar', 'publicar-inmueble', 'panel-inmueble-editar']) { await p.goto(base + f + '.html'); await p.click('label.pill:has(input[value="Local"])'); await p.selectOption('#f-negocio', 'Otro');
      const sw = await p.evaluate(() => document.documentElement.scrollWidth); if (sw > w) r.push(`overflow ${f}@${w}: ${sw}`); } }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(base + 'publicar-inmueble.html'); await p.click('label.pill:has(input[value="Local"])'); await p.selectOption('#f-negocio', 'Otro');
  await p.screenshot({ path: 'tipo-local.png', fullPage: true });
  await p.goto(base + 'comprar.html'); await p.click('label.pill:has(input[value="Terreno"])');
  await p.locator('form').screenshot({ path: 'tipo-terreno.png' });
  await b.close(); console.log(r.join('\n'));
})();
