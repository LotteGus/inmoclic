/* Inmoclic · elegir zonas en el mapa (Comprar y Alquilar).
   Debajo de "¿Dónde?" hay dos botones: Asunción (barrios) y Central (ciudades). Cada uno abre un mapa
   donde se tocan las zonas para sumarlas o quitarlas; la lista de al lado hace lo mismo y sirve con teclado.
   Al aplicar, cada zona queda en un <input type="hidden" name="zonas" value="Barrio, Ciudad"> y el campo
   "¿Dónde?" muestra los nombres. Los límites vienen de OpenStreetMap (ODbL) en assets/mapa-zonas.json. */
(function () {
  'use strict';

  var root = document.querySelector('[data-mapa-zonas]');
  if (!root) return;
  var form = root.closest('form');
  var input = form.querySelector('input[name="zona"]');
  var chipsBox = root.querySelector('[data-zonas-elegidas]');
  var SVGNS = 'http://www.w3.org/2000/svg';
  var datos = null, cargando = null;
  var elegidas = [];           // [{ region, n, valor }]
  var borrador = [];           // lo marcado dentro del mapa, antes de aplicar
  var region = 'asuncion';
  var modal, svg, capa, lista, buscador, contador, titulo, tabs, aviso;
  var vista = { x: 0, y: 0, w: 1000, h: 1000 }, base = null;

  function norm(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }
  function sv(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function cargar() {
    if (datos) return Promise.resolve(datos);
    if (!cargando) {
      cargando = fetch(root.getAttribute('data-mapa-zonas')).then(function (r) {
        if (!r.ok) throw new Error('mapa');
        return r.json();
      }).then(function (j) { datos = j; return j; }, function (e) { cargando = null; throw e; });
    }
    return cargando;
  }
  function valorDe(reg, n) { return n + ', ' + datos[reg].padre; }
  function esta(lista_, reg, n) { return lista_.some(function (z) { return z.region === reg && z.n === n; }); }

  // ---------- Campo del formulario ----------
  function pintarFormulario() {
    form.querySelectorAll('input[type="hidden"][name="zonas"]').forEach(function (i) { i.remove(); });
    chipsBox.textContent = '';
    elegidas.forEach(function (z) {
      form.appendChild(el('input', { type: 'hidden', name: 'zonas', value: z.valor }));
      var chip = el('span', { class: 'zchip' });
      chip.appendChild(el('span', {}, z.n));
      var x = el('button', { type: 'button', class: 'zchip__x', 'aria-label': 'Quitar ' + z.n });
      x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      x.addEventListener('click', function () {
        elegidas = elegidas.filter(function (o) { return o !== z; });
        pintarFormulario();
      });
      chip.appendChild(x);
      chipsBox.appendChild(chip);
    });
    chipsBox.hidden = !elegidas.length;
    if (elegidas.length) {
      input.value = elegidas.map(function (z) { return z.n; }).join(', ');
      input.setAttribute('data-desde-mapa', input.value);
    } else if (input.hasAttribute('data-desde-mapa')) {
      input.value = '';
      input.removeAttribute('data-desde-mapa');
    }
  }
  // Si la persona escribe otra cosa a mano, manda lo escrito y se olvidan las zonas del mapa
  input.addEventListener('input', function () {
    if (elegidas.length && input.value !== input.getAttribute('data-desde-mapa')) {
      elegidas = [];
      input.removeAttribute('data-desde-mapa');
      var v = input.value;
      pintarFormulario();
      input.value = v;
    }
  });

  // ---------- Ventana del mapa ----------
  function construir() {
    modal = el('div', { class: 'mz', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mz-titulo', hidden: '' });
    modal.innerHTML =
      '<div class="mz__panel">' +
      '  <header class="mz__head">' +
      '    <div><p class="mz__kicker">Elegí una o varias zonas</p><h2 class="mz__title" id="mz-titulo"></h2></div>' +
      '    <button type="button" class="mz__close" data-mz-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
      '  </header>' +
      '  <div class="mz__tabs" role="tablist" aria-label="Región">' +
      '    <button type="button" role="tab" data-mz-region="asuncion">Asunción<small>Barrios</small></button>' +
      '    <button type="button" role="tab" data-mz-region="central">Central<small>Ciudades</small></button>' +
      '  </div>' +
      '  <div class="mz__body">' +
      '    <div class="mz__map">' +
      '      <svg class="mz__svg" role="img" aria-label="Mapa de zonas. Tocá una zona para elegirla."></svg>' +
      '      <p class="mz__hint" data-mz-aviso>Tocá las zonas que te interesan</p>' +
      '      <div class="mz__zoom">' +
      '        <button type="button" data-mz-zoom="1" aria-label="Acercar">+</button>' +
      '        <button type="button" data-mz-zoom="-1" aria-label="Alejar">&minus;</button>' +
      '        <button type="button" data-mz-zoom="0" aria-label="Ver todo el mapa"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="mz__side">' +
      '      <label class="mz__search"><span class="sr-only">Buscar zona</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input type="search" data-mz-buscar autocomplete="off"></label>' +
      '      <label class="mz__all"><input type="checkbox" data-mz-todo> <span></span></label>' +
      '      <ul class="mz__list" data-mz-lista></ul>' +
      '    </div>' +
      '  </div>' +
      '  <footer class="mz__foot">' +
      '    <button type="button" class="mz__clear" data-mz-borrar>Borrar</button>' +
      '    <button type="button" class="btn btn--primary" data-mz-aplicar>Aplicar</button>' +
      '  </footer>' +
      '  <p class="mz__credit">Límites: © colaboradores de OpenStreetMap</p>' +
      '</div>';
    document.body.appendChild(modal);
    svg = modal.querySelector('.mz__svg');
    lista = modal.querySelector('[data-mz-lista]');
    buscador = modal.querySelector('[data-mz-buscar]');
    contador = modal.querySelector('[data-mz-aplicar]');
    titulo = modal.querySelector('#mz-titulo');
    tabs = modal.querySelectorAll('[data-mz-region]');
    aviso = modal.querySelector('[data-mz-aviso]');

    modal.addEventListener('click', function (ev) { if (ev.target === modal) cerrar(); });
    modal.querySelector('[data-mz-cerrar]').addEventListener('click', cerrar);
    modal.querySelector('[data-mz-borrar]').addEventListener('click', function () { borrador = []; refrescar(); });
    contador.addEventListener('click', aplicar);
    tabs.forEach(function (t) { t.addEventListener('click', function () { mostrar(t.getAttribute('data-mz-region')); }); });
    buscador.addEventListener('input', filtrar);
    modal.querySelector('[data-mz-todo]').addEventListener('change', function (ev) {
      var reg = region;
      borrador = borrador.filter(function (z) { return z.region !== reg; });
      if (ev.target.checked) datos[reg].zonas.forEach(function (z) { borrador.push({ region: reg, n: z.n, valor: valorDe(reg, z.n) }); });
      refrescar();
    });
    modal.querySelectorAll('[data-mz-zoom]').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = +b.getAttribute('data-mz-zoom');
        if (!d) { vista = Object.assign({}, base); aplicarVista(); return; }
        zoom(d > 0 ? 0.6 : 1 / 0.6, vista.x + vista.w / 2, vista.y + vista.h / 2);
      });
    });
    document.addEventListener('keydown', function (ev) {
      if (modal.hidden) return;
      if (ev.key === 'Escape') cerrar();
      if (ev.key === 'Tab') atraparFoco(ev);
    });
    moverYZoom();
  }

  function atraparFoco(ev) {
    var f = Array.prototype.filter.call(modal.querySelectorAll('button, input, [tabindex="0"]'), function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
    else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
  }

  var abiertoDesde = null;
  function abrir(reg) {
    abiertoDesde = document.activeElement;
    if (!modal) construir();
    borrador = elegidas.slice();
    modal.hidden = false;
    document.documentElement.classList.add('mz-abierto');
    titulo.textContent = 'Cargando mapa…';
    cargar().then(function () { mostrar(reg); }, function () {
      titulo.textContent = 'No pudimos cargar el mapa';
      aviso.textContent = 'Probá de nuevo en un momento o escribí la zona en el campo.';
    });
    modal.querySelector('[data-mz-cerrar]').focus();
  }
  function cerrar() {
    modal.hidden = true;
    document.documentElement.classList.remove('mz-abierto');
    if (abiertoDesde) abiertoDesde.focus();
  }
  function aplicar() {
    elegidas = borrador.slice();
    pintarFormulario();
    cerrar();
  }

  function mostrar(reg) {
    region = reg;
    var R = datos[reg];
    titulo.textContent = R.titulo;
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-mz-region') === reg;
      t.setAttribute('aria-selected', String(on));
      t.classList.toggle('is-on', on);
    });
    buscador.value = '';
    buscador.placeholder = reg === 'asuncion' ? 'Buscar barrio' : 'Buscar ciudad';
    modal.querySelector('[data-mz-todo] + span').textContent = reg === 'asuncion' ? 'Toda Asunción' : 'Todo Central';
    aviso.textContent = reg === 'asuncion' ? 'Tocá los barrios que te interesan' : 'Tocá las ciudades que te interesan';

    // Mapa
    svg.textContent = '';
    var vb = R.vb || [0, 0, R.w, R.h], pad = vb[2] * 0.02;
    base = { x: vb[0] - pad, y: vb[1] - pad, w: vb[2] + 2 * pad, h: vb[3] + 2 * pad };
    vista = Object.assign({}, base);
    capa = sv('g', {});
    (R.fondo || []).forEach(function (f) {
      var p = sv('path', { d: f.d, class: 'mz__fondo' + (f.ir ? ' mz__fondo--ir' : '') });
      if (f.ir) {
        p.addEventListener('click', function (ev) { if (!arrastre.movido) { ev.stopPropagation(); mostrar(f.ir); } });
      }
      capa.appendChild(p);
    });
    R.zonas.forEach(function (z) {
      var p = sv('path', { d: z.d, class: 'mz__zona', 'data-n': z.n });
      var t = sv('title', {}); t.textContent = z.n; p.appendChild(t);
      capa.appendChild(p);
    });
    var etiquetas = sv('g', { class: 'mz__labels', 'aria-hidden': 'true' });
    R.zonas.concat(R.fondo || []).forEach(function (z) {
      if (z.x == null) return;
      var t = sv('text', { x: z.x, y: z.y, 'data-n': z.n, 'data-w': z.bw || 0, class: z.d && !z.ir && R.zonas.indexOf(z) < 0 ? 'is-fondo' : '' });
      t.textContent = z.ir ? z.n + ' ›' : z.n;
      etiquetas.appendChild(t);
    });
    svg.appendChild(capa);
    svg.appendChild(etiquetas);
    aplicarVista();

    // Lista
    lista.textContent = '';
    R.zonas.slice().sort(function (a, b) { return a.n.localeCompare(b.n, 'es'); }).forEach(function (z) {
      var li = el('li', { 'data-n': norm(z.n) });
      var lab = el('label', {});
      var cb = el('input', { type: 'checkbox', value: z.n });
      cb.addEventListener('change', function () { alternar(z.n, cb.checked); });
      lab.appendChild(cb);
      lab.appendChild(el('span', {}, z.n));
      li.appendChild(lab);
      lista.appendChild(li);
    });
    refrescar();
  }

  function alternar(n, on) {
    var ya = esta(borrador, region, n);
    if (on === undefined) on = !ya;
    if (on && !ya) borrador.push({ region: region, n: n, valor: valorDe(region, n) });
    if (!on && ya) borrador = borrador.filter(function (z) { return !(z.region === region && z.n === n); });
    refrescar();
  }

  function refrescar() {
    if (!datos) return;
    svg.querySelectorAll('.mz__zona').forEach(function (p) {
      p.classList.toggle('is-on', esta(borrador, region, p.getAttribute('data-n')));
    });
    svg.querySelectorAll('.mz__labels text').forEach(function (t) {
      t.classList.toggle('is-on', esta(borrador, region, t.getAttribute('data-n')));
    });
    lista.querySelectorAll('input').forEach(function (cb) { cb.checked = esta(borrador, region, cb.value); });
    var deRegion = borrador.filter(function (z) { return z.region === region; }).length;
    modal.querySelector('[data-mz-todo]').checked = deRegion === datos[region].zonas.length;
    aviso.hidden = deRegion > 0;
    var n = borrador.length;
    contador.textContent = n ? 'Aplicar ' + n + (n === 1 ? ' zona' : ' zonas') : 'Aplicar';
    etiquetasVisibles();
  }

  function filtrar() {
    var q = norm(buscador.value.trim());
    lista.querySelectorAll('li').forEach(function (li) { li.hidden = !!q && li.getAttribute('data-n').indexOf(q) < 0; });
  }

  // ---------- Mover y acercar (mouse, rueda, dedos) ----------
  function aplicarVista() {
    svg.setAttribute('viewBox', [vista.x, vista.y, vista.w, vista.h].join(' '));
    etiquetasVisibles();
  }
  function escala() {
    var r = svg.getBoundingClientRect();
    return Math.min(r.width / vista.w, r.height / vista.h) || 1;
  }
  // Una etiqueta se muestra solo si entra en su zona al tamaño de pantalla actual
  function etiquetasVisibles() {
    if (!svg || !datos) return;
    var k = escala(), fs = 11 / k;
    svg.querySelectorAll('.mz__labels text').forEach(function (t) {
      var w = +t.getAttribute('data-w');
      var largo = t.textContent.length * 6;
      t.setAttribute('font-size', fs.toFixed(2));
      t.style.display = (w * k >= largo || t.classList.contains('is-on') && w * k >= largo * 0.6) ? '' : 'none';
    });
  }
  function zoom(f, cx, cy) {
    var w = Math.max(base.w / 12, Math.min(base.w * 1.2, vista.w * f));
    var real = w / vista.w;
    vista = { x: cx - (cx - vista.x) * real, y: cy - (cy - vista.y) * real, w: w, h: vista.h * real };
    aplicarVista();
  }
  function aSvg(cx, cy) {
    var r = svg.getBoundingClientRect(), k = escala();
    var ox = (r.width - vista.w * k) / 2, oy = (r.height - vista.h * k) / 2;
    return { x: vista.x + (cx - r.left - ox) / k, y: vista.y + (cy - r.top - oy) / k };
  }
  var arrastre = { movido: false };
  function moverYZoom() {
    var punteros = {}, inicio = null;
    svg.addEventListener('pointerdown', function (ev) {
      punteros[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      inicio = { vista: Object.assign({}, vista), p: JSON.parse(JSON.stringify(punteros)), k: escala() };
      arrastre.movido = false;
    });
    svg.addEventListener('pointermove', function (ev) {
      if (!punteros[ev.pointerId] || !inicio) return;
      punteros[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var ids = Object.keys(punteros);
      if (ids.length === 1) {
        var a = inicio.p[ids[0]], b = punteros[ids[0]];
        if (!a) return;
        var dx = b.x - a.x, dy = b.y - a.y;
        if (!arrastre.movido && Math.hypot(dx, dy) < 6) return;
        if (!arrastre.movido) { try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* sin captura */ } }
        arrastre.movido = true;
        vista.x = inicio.vista.x - dx / inicio.k;
        vista.y = inicio.vista.y - dy / inicio.k;
        aplicarVista();
      } else if (ids.length === 2 && inicio.p[ids[0]] && inicio.p[ids[1]]) {
        var d0 = Math.hypot(inicio.p[ids[0]].x - inicio.p[ids[1]].x, inicio.p[ids[0]].y - inicio.p[ids[1]].y);
        var d1 = Math.hypot(punteros[ids[0]].x - punteros[ids[1]].x, punteros[ids[0]].y - punteros[ids[1]].y);
        if (!d0 || !d1) return;
        arrastre.movido = true;
        var c = aSvg((punteros[ids[0]].x + punteros[ids[1]].x) / 2, (punteros[ids[0]].y + punteros[ids[1]].y) / 2);
        zoom((inicio.vista.w * d0 / d1) / vista.w, c.x, c.y);
      }
    });
    function fin(ev) {
      var tocado = !arrastre.movido && Object.keys(punteros).length === 1 && ev.type === 'pointerup';
      delete punteros[ev.pointerId];
      if (tocado) {
        var t = document.elementFromPoint(ev.clientX, ev.clientY);
        if (t && t.classList && t.classList.contains('mz__zona')) alternar(t.getAttribute('data-n'));
      }
      inicio = Object.keys(punteros).length ? { vista: Object.assign({}, vista), p: JSON.parse(JSON.stringify(punteros)), k: escala() } : null;
    }
    svg.addEventListener('pointerup', fin);
    svg.addEventListener('pointercancel', fin);
    svg.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var c = aSvg(ev.clientX, ev.clientY);
      zoom(ev.deltaY > 0 ? 1.15 : 1 / 1.15, c.x, c.y);
    }, { passive: false });
    svg.addEventListener('click', function (ev) { if (arrastre.movido) ev.stopPropagation(); }, true);
    window.addEventListener('resize', etiquetasVisibles);
  }

  // ---------- Inicio ----------
  root.querySelectorAll('[data-mapa-abrir]').forEach(function (b) {
    b.addEventListener('click', function () { abrir(b.getAttribute('data-mapa-abrir')); });
  });
  // Si vuelve a la página (por ejemplo desde el paso 2), recupera lo elegido
  try {
    var guardado = JSON.parse(sessionStorage.getItem('inmoclic:' + form.getAttribute('data-store')) || 'null');
    var previas = guardado && guardado.zonas ? [].concat(guardado.zonas) : [];
    if (previas.length && guardado.operacion === (form.querySelector('input[name="operacion"]') || {}).value) {
      elegidas = previas.map(function (v) {
        var partes = String(v).split(', ');
        return { region: partes[1] === 'Central' ? 'central' : 'asuncion', n: partes[0], valor: v };
      });
      pintarFormulario();
    }
  } catch (e) { /* sin sessionStorage */ }
})();
