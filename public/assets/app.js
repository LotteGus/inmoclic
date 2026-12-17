/* Inmoclic · comportamiento de la maqueta (sin dependencias).
   - Formularios: guardan lo elegido en sessionStorage y navegan al siguiente paso.
   - Publicar paso 2: muestra los campos de venta o de alquiler.
   - Gracias: rellena el resumen y registra el evento de conversión en window.dataLayer.
   - El último paso de cada recorrido (data-api) envía todo a /api/v1 antes de avanzar. */
(function () {
  'use strict';

  var store = {
    get: function (key) {
      try { return JSON.parse(sessionStorage.getItem('inmoclic:' + key) || 'null'); } catch (e) { return null; }
    },
    set: function (key, value) {
      try { sessionStorage.setItem('inmoclic:' + key, JSON.stringify(value)); } catch (e) { /* modo privado: seguimos sin guardar */ }
    }
  };
  var params = new URLSearchParams(location.search);

  function formToObject(form) {
    var out = {};
    new FormData(form).forEach(function (value, key) {
      if (value === '' || value == null) return;
      if (out[key] === undefined) out[key] = value;
      else out[key] = [].concat(out[key], value);
    });
    return out;
  }

  function fill(template, data) {
    return template.replace(/\{(\w+)\}/g, function (_, k) {
      var v = data[k] || params.get(k) || '';
      return encodeURIComponent(String(v).toLowerCase());
    });
  }

  // ---- Preselección desde la URL (ej. publicar.html?perfil=inmobiliaria) ----
  params.forEach(function (value, key) {
    document.querySelectorAll('input[type="radio"][name="' + key + '"]').forEach(function (i) {
      if (i.value === value) i.checked = true;
    });
  });

  // ---- Menú móvil ----
  var menuBtn = document.querySelector('[data-menu-toggle]');
  var menu = document.getElementById('menu-movil');
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', function () {
      var open = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-expanded', String(!open));
      menu.hidden = open;
    });
  }

  // ---- Volver ----
  document.querySelectorAll('[data-back]').forEach(function (el) {
    el.addEventListener('click', function (ev) {
      if (history.length > 1) { ev.preventDefault(); history.back(); }
    });
  });

  // ---- Campos condicionales ----
  // data-only="venta|alquiler": según la operación (Publicar paso 2).
  // data-tipo="Casa Departamento …": según el tipo de inmueble elegido en el mismo formulario.
  //   Terreno no tiene dormitorios ni baños; Local pide el tipo de negocio.
  // data-otro: campo de texto que aparece al elegir "Otro" en una lista con data-otro-select.
  // Lo oculto queda deshabilitado: no se valida ni se envía.
  var currentOp = null;
  function scopeOf(el) { return el.closest('form') || document; }
  function checkedTipo(scope) {
    var t = scope.querySelector('input[name="tipo"]:checked');
    return t ? t.value : null;
  }
  function applyVisibility() {
    document.querySelectorAll('[data-only], [data-tipo], [data-otro]').forEach(function (el) {
      var show = true;
      var op = el.getAttribute('data-only');
      if (op && currentOp) show = show && op === currentOp;
      var tipos = el.getAttribute('data-tipo');
      if (tipos) {
        var t = checkedTipo(scopeOf(el));
        if (t) show = show && tipos.split(' ').indexOf(t) > -1;
      }
      if (el.hasAttribute('data-otro')) {
        var sel = scopeOf(el).querySelector('[data-otro-select]');
        show = show && !!sel && sel.value === 'Otro';
      }
      el.hidden = !show;
    });
    document.querySelectorAll('[data-only] input, [data-only] select, [data-only] textarea, [data-tipo] input, [data-tipo] select, [data-tipo] textarea, [data-otro] input').forEach(function (i) {
      i.disabled = !!i.closest('[data-only][hidden], [data-tipo][hidden], [data-otro][hidden]');
    });
    var who = document.querySelector('[data-match-who]');
    if (who && currentOp) who.textContent = currentOp === 'alquiler' ? 'inquilinos' : 'compradores';
  }
  var opInputs = document.querySelectorAll('input[name="operacion"][data-toggle-op]');
  if (opInputs.length) {
    currentOp = (params.get('operacion') || (store.get('publicacion') || {}).operacion || 'venta').toLowerCase();
    opInputs.forEach(function (i) {
      i.checked = i.value === currentOp;
      i.addEventListener('change', function () { if (i.checked) { currentOp = i.value; applyVisibility(); } });
    });
  }
  document.querySelectorAll('input[name="tipo"], [data-otro-select]').forEach(function (i) {
    i.addEventListener('change', applyVisibility);
  });
  applyVisibility();

  // ---- Montos: siempre con separador de miles (180000 -> 180.000) ----
  function groupThousands(digits) { return digits.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  document.querySelectorAll('input[data-money]').forEach(function (i) {
    function format() {
      var caret = i.selectionStart == null ? i.value.length : i.selectionStart;
      var digitsBefore = i.value.slice(0, caret).replace(/\D/g, '').length;
      var out = groupThousands(i.value.replace(/\D/g, ''));
      i.value = out;
      var pos = 0, seen = 0;
      while (pos < out.length && seen < digitsBefore) { if (/\d/.test(out[pos])) seen++; pos++; }
      try { i.setSelectionRange(pos, pos); } catch (e) { /* algunos navegadores no lo permiten */ }
    }
    i.addEventListener('input', format);
    if (i.value) format();
  });

  // ---- Fechas: calendario con día, mes y año; no permite fechas pasadas ----
  var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  document.querySelectorAll('input[data-date]').forEach(function (i) {
    i.min = today.toISOString().slice(0, 10);
    function open() { if (typeof i.showPicker === 'function') { try { i.showPicker(); } catch (e) { /* sin gesto del usuario */ } } }
    i.addEventListener('click', open);
    var box = i.closest('.input');
    if (box) box.addEventListener('click', function (ev) { if (ev.target !== i) { i.focus(); open(); } });
    function mark() { i.classList.toggle('is-empty', !i.value); }
    i.addEventListener('change', mark); mark();
  });

  // ---- Mensajes según el perfil (Publicar paso 1): data-perfil="particular" ----
  var perfilBits = document.querySelectorAll('[data-perfil]');
  if (perfilBits.length) {
    var applyPerfil = function () {
      var on = document.querySelector('input[name="perfil"]:checked');
      perfilBits.forEach(function (el) {
        el.hidden = !on || el.getAttribute('data-perfil').split(' ').indexOf(on.value) === -1;
      });
    };
    document.querySelectorAll('input[name="perfil"]').forEach(function (i) { i.addEventListener('change', applyPerfil); });
    applyPerfil();
  }

  // ---- Pestañas accesibles (Home: cómo funciona) ----
  document.querySelectorAll('[data-tabs]').forEach(function (list) {
    var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!n) return;
        var next = tabs[(i + n + tabs.length) % tabs.length];
        select(next); next.focus(); e.preventDefault();
      });
    });
  });

  // ---- Contador "X compradores buscan algo así": consulta /api/v1/demanda ----
  var matchCount = document.querySelector('[data-match-count]');
  if (matchCount) {
    var form = matchCount.closest('form');
    var timer = null;
    var update = function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var d = Object.assign({}, store.get('publicacion') || {}, formToObject(form));
        var qs = new URLSearchParams();
        ['operacion', 'tipo', 'zona', 'precio', 'alquiler', 'moneda', 'dormitorios', 'banos'].forEach(function (k) {
          if (d[k] && typeof d[k] === 'string') qs.set(k, d[k]);
        });
        fetch('/api/v1/demanda?' + qs.toString()).then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j) { if (j && typeof j.total === 'number') matchCount.textContent = String(j.total); })
          .catch(function () { /* sin conexión: queda el último valor */ });
      }, 300);
    };
    form.addEventListener('change', update);
    update();
  }

  // ---- Recordar lo ya cargado en pasos anteriores (ej. la zona del paso 1) ----
  document.querySelectorAll('form[data-store]:not([data-store-reset])').forEach(function (form) {
    var saved = store.get(form.getAttribute('data-store')) || {};
    form.querySelectorAll('input[type="text"], input[type="tel"], input[type="email"], textarea').forEach(function (i) {
      if (!i.value && typeof saved[i.name] === 'string') i.value = saved[i.name];
    });
  });

  // ---- Formularios con siguiente paso ----
  document.querySelectorAll('form[data-next]').forEach(function (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!form.reportValidity()) return;
      var data = formToObject(form);
      if (data.negocio === 'Otro' && data.negocio_otro) data.negocio = data.negocio_otro;
      delete data.negocio_otro;
      var key = form.getAttribute('data-store');
      if (key) {
        var base = form.hasAttribute('data-store-reset') ? {} : (store.get(key) || {});
        form.querySelectorAll('[disabled][name]').forEach(function (i) { delete base[i.name]; });
        var merged = Object.assign({}, base, data);
        store.set(key, merged);
        data = merged;
      }
      var context = Object.assign({}, store.get('busqueda') || {}, store.get('publicacion') || {}, data);
      var go = function () { location.href = fill(form.getAttribute('data-next'), context); };
      var apiKind = form.getAttribute('data-api');
      if (!apiKind) return go();
      sendToApi(form, apiKind, data).then(go, function (err) { showFormError(form, err); });
    });
  });

  // ---- Envío a la API (/api/v1) en el último paso de cada recorrido ----
  function postJSON(path, body) {
    return fetch('/api/v1/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var err = new Error(j.error || 'No pudimos guardar los datos. Probá de nuevo en un momento.');
          err.paso = j.paso || null;
          throw err;
        }
        return j;
      });
    });
  }
  function sendToApi(form, kind, data) {
    var btn = form.querySelector('[type="submit"]');
    if (btn) btn.disabled = true;
    var p;
    if (kind === 'busqueda') p = postJSON('busquedas', { busqueda: store.get('busqueda') || {}, contacto: data });
    else if (kind === 'publicacion') p = postJSON('publicaciones', { publicacion: store.get('publicacion') || {}, contacto: data });
    else if (kind === 'codigo') p = postJSON('auth/codigo', { whatsapp: data.whatsapp });
    else if (kind === 'verificar') {
      var codigo = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'].map(function (k) { return data[k] || ''; }).join('');
      p = postJSON('auth/verificar', { whatsapp: (store.get('contacto') || {}).whatsapp, codigo: codigo });
    } else p = Promise.resolve({});
    return p.then(function (j) {
      if (j && j.id) { store.set(kind + ':id', j.id); store.set(kind + ':resultado', j); }
      return j;
    }, function (err) { if (btn) btn.disabled = false; throw err; });
  }
  function showFormError(form, err) {
    var box = form.querySelector('[data-form-error]');
    if (!box) {
      box = document.createElement('p');
      box.setAttribute('data-form-error', '');
      box.setAttribute('role', 'alert');
      box.style.cssText = 'color:#B42318;background:#FEF3F2;border:1px solid #FDA29B;border-radius:12px;padding:12px 14px;margin:4px 0 12px;font-weight:600;';
      var btn = form.querySelector('[type="submit"]');
      (btn ? btn.parentNode : form).insertBefore(box, btn || null);
    }
    box.textContent = err && err.message ? err.message : 'Algo salió mal. Probá de nuevo.';
    if (err && err.paso === 2) {
      // Falta un dato del paso 2 (por ejemplo el precio): link directo para completarlo
      var op = ((store.get('publicacion') || {}).operacion || 'venta').toLowerCase();
      var a = document.createElement('a');
      a.href = 'publicar-inmueble.html?operacion=' + encodeURIComponent(op);
      a.textContent = ' Completalo en el paso 2.';
      a.style.color = 'inherit';
      a.style.fontWeight = '700';
      box.appendChild(a);
    }
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  // ---- Resúmenes ----
  var labels = {
    busqueda: ['operacion', 'tipo', 'negocio', 'zona', 'presupuesto', 'dormitorios', 'superficie_min', 'extras'],
    publicacion: ['operacion', 'tipo', 'negocio', 'zona', 'precio', 'alquiler', 'dormitorios', 'superficie', 'terreno']
  };
  document.querySelectorAll('[data-summary]').forEach(function (box) {
    var key = box.getAttribute('data-summary');
    var data = store.get(key);
    if (!data) return; // sin datos guardados se queda el ejemplo de la maqueta
    var chips = [];
    (labels[key] || []).forEach(function (k) {
      if (!data[k]) return;
      var v = [].concat(data[k]).join(', ');
      if (k === 'dormitorios') v += ' dorm.';
      if (k === 'superficie') v += ' m²';
      if (k === 'superficie_min') v = 'Desde ' + v + ' m²';
      if (k === 'terreno') v += ' m² de terreno';
      if (k === 'presupuesto') v = 'Hasta ' + (data.moneda || '') + ' ' + v;
      if (k === 'precio') v = (data.moneda || '') + ' ' + v;
      if (k === 'alquiler') v = 'Gs. ' + v + ' / mes';
      if (k === 'operacion') v = v.charAt(0).toUpperCase() + v.slice(1);
      chips.push(v.replace(/\s+/g, ' ').trim());
    });
    if (!chips.length) return;
    box.innerHTML = '';
    chips.forEach(function (c) { var s = document.createElement('span'); s.className = 'chip'; s.textContent = c; box.appendChild(s); });
  });
  document.querySelectorAll('[data-phone]').forEach(function (el) {
    var c = store.get('contacto');
    if (c && c.whatsapp) el.textContent = c.whatsapp;
  });

  // ---- Área privada: filtros de listas ----
  document.querySelectorAll('[data-filter]').forEach(function (group) {
    var list = document.querySelector('[data-filter-list]');
    if (!list) return;
    function apply() {
      var on = group.querySelector('input:checked');
      var val = on ? on.value : 'todas';
      [].forEach.call(list.children, function (item) {
        var tags = (item.getAttribute('data-tags') || '').split(' ');
        item.hidden = !(val === 'todas' || tags.indexOf(val) > -1);
      });
    }
    group.addEventListener('change', apply);
    apply();
  });

  // ---- Código de acceso: avanza solo, borra hacia atrás, acepta pegar ----
  document.querySelectorAll('[data-code]').forEach(function (box) {
    var cells = [].slice.call(box.querySelectorAll('input'));
    cells.forEach(function (c, i) {
      c.addEventListener('input', function () {
        c.value = c.value.replace(/\D/g, '').slice(-1);
        if (c.value && cells[i + 1]) cells[i + 1].focus();
      });
      c.addEventListener('keydown', function (e) {
        if (e.key === 'Backspace' && !c.value && cells[i - 1]) { cells[i - 1].focus(); cells[i - 1].value = ''; e.preventDefault(); }
      });
      c.addEventListener('paste', function (e) {
        var t = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
        if (!t) return;
        e.preventDefault();
        cells.forEach(function (x, j) { if (t[j - i] !== undefined && j >= i) x.value = t[j - i]; });
        (cells[Math.min(i + t.length, cells.length - 1)]).focus();
      });
    });
  });

  // ---- Reenviar código: cuenta regresiva ----
  document.querySelectorAll('[data-countdown]').forEach(function (btn) {
    var wrap = btn.querySelector('[data-countdown-text]');
    var text = wrap ? wrap.parentNode : null;
    var waiting = text ? text.innerHTML : '';
    var n;
    function tick() {
      if (!text) return;
      if (n <= 0) { btn.disabled = false; text.textContent = 'Reenviar el código'; return; }
      btn.disabled = true;
      text.innerHTML = waiting;
      text.querySelector('[data-countdown-text]').textContent = '0:' + (n < 10 ? '0' : '') + n;
      n -= 1; setTimeout(tick, 1000);
    }
    function start() { n = parseInt(btn.getAttribute('data-countdown'), 10) || 45; tick(); }
    btn.addEventListener('click', start);
    start();
  });

  // ---- Avisos de confirmación según la URL (?nueva=1, ?aceptada=1…) ----
  var qs = new URLSearchParams(location.search);
  document.querySelectorAll('[data-toast]').forEach(function (t) {
    if (qs.has(t.getAttribute('data-toast'))) t.hidden = false;
  });

  // ---- Gracias búsqueda: cuántos inmuebles ya encajan ----
  document.querySelectorAll('[data-coincidencias]').forEach(function (el) {
    var r = store.get('busqueda:resultado');
    if (!r || !r.coincidencias) return;
    el.textContent = r.coincidencias === 1
      ? 'Ya encontramos 1 inmueble que encaja con tu búsqueda.'
      : 'Ya encontramos ' + r.coincidencias + ' inmuebles que encajan con tu búsqueda.';
    el.hidden = false;
  });

  // ---- Evento de conversión (páginas de gracias) ----
  var ev = document.body.getAttribute('data-conversion');
  if (ev) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: ev, pagina: location.pathname });
  }
})();
