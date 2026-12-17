const { chromium } = require('playwright');
const base = 'file://' + process.argv[2] + '/';
const out = process.argv[3];
const PAGES = ['ingresar','ingresar-codigo','mi-cuenta-busquedas','mi-cuenta-coincidencias','mi-cuenta-inmueble','mi-cuenta-solicitudes','mi-cuenta-avisos','panel-inmuebles','panel-inmueble-editar','panel-demanda','panel-solicitudes','panel-solicitud','panel-avisos','panel-equipo','index','comprar','publicar','gracias-busqueda-compra','gracias-publicacion-venta'];
(async () => {
  const b = await chromium.launch();
  const report = [];
  for (const [w, h, tag] of [[360, 760, 's'], [390, 844, 'm'], [1440, 900, 'd']]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', e => report.push(`${tag} JS error: ${e.message}`));
    p.on('console', m => { if (m.type() === 'error') report.push(`${tag} console: ${m.text()}`); });
    for (const f of PAGES) {
      await p.goto(base + f + '.html');
      const r = await p.evaluate((vw) => {
        const sw = document.documentElement.scrollWidth;
        const bad = [];
        document.querySelectorAll('body *').forEach(el => {
          const rc = el.getBoundingClientRect();
          if (rc.width && (rc.right > vw + 1 || rc.left < -1) && getComputedStyle(el).position !== 'fixed' && !el.closest('.sr-only')) bad.push(el.className || el.tagName);
        });
        return { sw, bad: [...new Set(bad)].slice(0, 5) };
      }, w);
      if (r.sw > w || r.bad.length) report.push(`${tag} ${f}: overflow sw=${r.sw} ${r.bad.join(',')}`);
      if (tag !== 's') await p.screenshot({ path: `${out}/${tag}-${f}.png`, fullPage: true });
    }
    await p.close();
  }
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => report.push('flow JS error: ' + e.message));
  await p.goto(base + 'index.html');
  await p.click('header a[href="ingresar.html"] >> visible=true').catch(async () => { await p.click('[data-menu-toggle], .menu-btn'); await p.click('a[href="ingresar.html"] >> visible=true'); });
  await p.waitForLoadState();
  report.push('home -> ' + p.url().split('/').pop());
  await p.fill('input[name=whatsapp]', '+595 981 123 456');
  await p.click('button[type=submit]'); await p.waitForLoadState();
  report.push('ingresar -> ' + p.url().split('/').pop() + ' | phone shown: ' + await p.locator('[data-phone]').first().textContent().catch(() => 'n/a'));
  report.push('resend disabled at start: ' + await p.locator('button.resend').isDisabled() + ' | text: ' + (await p.locator('[data-countdown-text]').textContent()).trim());
  await p.locator('.code__digit').first().focus();
  await p.keyboard.type('482913');
  report.push('code values: ' + (await p.$$eval('.code__digit', a => a.map(x => x.value).join(''))));
  await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace');
  report.push('after 2 backspaces: ' + (await p.$$eval('.code__digit', a => a.map(x => x.value).join(''))));
  await p.keyboard.type('13');
  await p.click('button[type=submit]'); await p.waitForLoadState();
  report.push('codigo -> ' + p.url().split('/').pop());
  await p.click('a.list-card >> nth=0'); await p.waitForLoadState();
  report.push('busqueda card -> ' + p.url().split('/').pop());
  const vis = async () => (await p.$$eval('[data-filter-list] > *', a => a.filter(x => !x.hidden).length));
  report.push('coincidencias visible (default filter): ' + await vis());
  await p.click('[data-filter] label:has-text("Todas")'); report.push('todas: ' + await vis());
  await p.click('[data-filter] label >> nth=2'); report.push('3rd filter: ' + await vis());
  await p.click('a.match-row >> visible=true >> nth=0'); await p.waitForLoadState();
  report.push('match -> ' + p.url().split('/').pop() + ' | nav hidden: ' + !(await p.locator('.app-nav').isVisible()) + ' | action bar visible: ' + await p.locator('.action-bar').isVisible());
  await p.click('.action-bar a:has-text("Me interesa")'); await p.waitForLoadState();
  report.push('me interesa -> ' + p.url().split('/').pop() + ' | toast visible: ' + await p.locator('[data-toast="nueva"]').isVisible());
  await p.goto(base + 'mi-cuenta-solicitudes.html');
  report.push('toast hidden without param: ' + !(await p.locator('[data-toast="nueva"]').isVisible()));
  await p.goto(base + 'panel-solicitudes.html');
  await p.click('a.req-row >> nth=0'); await p.waitForLoadState();
  report.push('req row -> ' + p.url().split('/').pop());
  await p.click('a:has-text("Aceptar")'); await p.waitForLoadState();
  report.push('aceptar -> ' + p.url().split('/').pop() + ' | toast: ' + await p.locator('[data-toast="aceptada"]').isVisible() + ' | rechazada hidden: ' + !(await p.locator('[data-toast="rechazada"]').isVisible()));
  // all internal links resolve
  const fs = require('fs');
  const files = new Set(fs.readdirSync(process.argv[2]));
  const broken = [];
  for (const f of PAGES) {
    await p.goto(base + f + '.html');
    const hrefs = await p.$$eval('a[href]', a => a.map(x => x.getAttribute('href')));
    hrefs.forEach(h => { if (/^(https?:|mailto:|tel:|#)/.test(h)) return; const fn = h.split(/[?#]/)[0]; if (fn && !files.has(fn)) broken.push(f + ' -> ' + h); });
  }
  report.push('broken links: ' + (broken.length ? broken.join(' | ') : 'none'));
  await b.close();
  console.log(report.join('\n'));
})();
