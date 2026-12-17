/* Inmoclic · Panel de administración (/admin)
   Ingreso con clave → totales, oferta (moderar inmuebles) y demanda (búsquedas).
   Todo lo que viene de la base se escapa antes de mostrarse: los avisos los escribe cualquiera. */
(function () {
  'use strict';

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  var ICON = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    bed: '<path d="M3 18V6M3 13h18v5M21 18v-5a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="10" r="1.6"/>',
    bath: '<path d="M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-3Z"/><path d="M6 12V6a2 2 0 0 1 4 0"/>',
    ruler: '<path d="M3 17 17 3l4 4L7 21Z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
    car: '<path d="M5 17h14v-5l-2-5H7l-2 5v5Z"/><circle cx="8" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/>',
    pause: '<path d="M9 5v14M15 5v14"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5Z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6Z"/>',
    alert: '<path d="M12 3 2 21h20L12 3Z"/><path d="M12 10v5M12 18h.01"/>'
  };
  function icon(n, cls) { return '<svg class="icon ' + (cls || 'icon--s') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICON[n] + '</svg>'; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  // ---------- API ----------
  function api(path, opts) {
    opts = opts || {};
    return fetch('/api/v1/admin/' + path, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'Content-Type': 'application/json' } : {},
      credentials: 'same-origin',
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var e = new Error(j.error || 'No pudimos conectar con el servidor. Probá de nuevo.');
          e.status = r.status;
          if (r.status === 401 && path !== 'sesion') sesionVencida();
          throw e;
        }
        return j;
      });
    }, function () { var e = new Error('Sin conexión. Revisá tu internet y probá de nuevo.'); e.status = 0; throw e; });
  }

  // ---------- Formatos ----------
  var nf = new Intl.NumberFormat('es-PY', { maximumFractionDigits: 0 });
  function dinero(monto, moneda) {
    if (monto == null) return 'Sin tope';
    return (moneda === 'USD' ? 'USD ' : 'Gs. ') + nf.format(Number(monto));
  }
  function haceCuanto(iso) {
    if (!iso) return '';
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return 'recién';
    if (s < 3600) return 'hace ' + Math.floor(s / 60) + ' min';
    if (s < 86400) return 'hace ' + Math.floor(s / 3600) + ' h';
    var d = Math.floor(s / 86400);
    if (d < 30) return 'hace ' + d + (d === 1 ? ' día' : ' días');
    return new Date(iso).toLocaleDateString('es-PY', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function fechaLarga(iso) { return iso ? new Date(iso).toLocaleString('es-PY', { dateStyle: 'medium', timeStyle: 'short' }) : ''; }
  function plural(n, uno, varios) { return nf.format(n) + ' ' + (n === 1 ? uno : varios); }
  function waLink(numero, texto) {
    return 'https://wa.me/' + String(numero || '').replace(/\D/g, '') + (texto ? '?text=' + encodeURIComponent(texto) : '');
  }

  var ESTADO_INM = {
    en_revision: ['ambar', 'En revisión'], publicado: ['verde', 'Publicado'], pausado: ['gris', 'Pausado'],
    rechazado: ['rojo', 'Rechazado'], vendido: ['gris', 'Vendido'], alquilado: ['gris', 'Alquilado']
  };
  var ESTADO_BUS = { activa: ['verde', 'Activa'], pausada: ['gris', 'Pausada'], cerrada: ['gris', 'Cerrada'] };
  function chipEstado(mapa, e) { var m = mapa[e] || ['gris', e]; return '<span class="estado estado--' + m[0] + '">' + esc(m[1]) + '</span>'; }

  var FILTROS = {
    oferta: [['en_revision', 'En revisión'], ['publicado', 'Publicados'], ['pausado', 'Pausados'], ['rechazado', 'Rechazados'], ['', 'Todos']],
    demanda: [['activa', 'Activas'], ['pausada', 'Pausadas'], ['cerrada', 'Cerradas'], ['', 'Todas']]
  };
  var MOTIVOS = ['Datos incompletos', 'Precio poco realista', 'Aviso duplicado', 'Zona fuera de Paraguay', 'No es un inmueble real', 'Contenido inapropiado'];

  // ---------- Estado de la vista (se guarda en la dirección para que sobreviva al refrescar) ----------
  var st = { tab: 'oferta', estado: 'en_revision', op: '', q: '', pagina: 1, items: [], total: 0, resumen: null, cargando: false };
  function leerHash() {
    var h = new URLSearchParams(location.hash.slice(1));
    st.tab = h.get('tab') === 'demanda' ? 'demanda' : 'oferta';
    var validos = FILTROS[st.tab].map(function (f) { return f[0]; });
    st.estado = h.has('estado') && validos.indexOf(h.get('estado')) >= 0 ? h.get('estado') : FILTROS[st.tab][0][0];
    st.op = ['venta', 'alquiler'].indexOf(h.get('op')) >= 0 ? h.get('op') : '';
    st.q = h.get('q') || '';
  }
  function guardarHash() {
    var h = new URLSearchParams();
    h.set('tab', st.tab); h.set('estado', st.estado);
    if (st.op) h.set('op', st.op);
    if (st.q) h.set('q', st.q);
    history.replaceState(null, '', '#' + h.toString());
  }

  // ---------- Vistas ----------
  function vista(nombre) {
    $$('[data-vista]').forEach(function (v) { v.hidden = v.getAttribute('data-vista') !== nombre; });
    $('[data-salir]').hidden = nombre !== 'app';
  }

  function mostrarLogin(mensaje) {
    vista('login');
    var err = $('[data-login-error]');
    err.hidden = !mensaje; err.textContent = mensaje || '';
    setTimeout(function () { $('#adm-clave').focus(); }, 30);
  }
  var avisoVencida = false;
  function sesionVencida() {
    if (avisoVencida) return;
    avisoVencida = true;
    mostrarLogin('Tu sesión venció. Volvé a ingresar la clave.');
  }

  function entrar() {
    avisoVencida = false;
    vista('app');
    leerHash();
    pintarControles();
    cargarTodo();
  }

  // ---------- Ingreso ----------
  $('[data-login]').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var input = $('#adm-clave');
    var btn = $('[data-login] [type="submit"]');
    var err = $('[data-login-error]');
    if (!input.value) { err.hidden = false; err.textContent = 'Escribí la clave.'; input.focus(); return; }
    btn.disabled = true; btn.textContent = 'Entrando…'; err.hidden = true;
    api('sesion', { method: 'POST', body: { clave: input.value } }).then(function () {
      input.value = '';
      entrar();
    }, function (e) {
      err.hidden = false; err.textContent = e.message;
      input.select(); input.focus();
    }).then(function () { btn.disabled = false; btn.textContent = 'Entrar'; });
  });
  $('[data-ver-clave]').addEventListener('click', function () {
    var input = $('#adm-clave'); var ver = input.type === 'password';
    input.type = ver ? 'text' : 'password';
    this.setAttribute('aria-pressed', String(ver));
    this.setAttribute('aria-label', ver ? 'Ocultar la clave' : 'Mostrar la clave');
    input.focus();
  });
  $('[data-salir]').addEventListener('click', function () {
    api('sesion', { method: 'DELETE' }).catch(function () {}).then(function () { mostrarLogin(''); toast('Saliste del panel.'); });
  });

  // ---------- Totales ----------
  function pintarResumen() {
    var r = st.resumen; var box = $('[data-resumen]');
    if (!r) { box.innerHTML = '<div class="adm-stat adm-stat--vacio"></div>'.repeat(4); return; }
    var inm = r.inmuebles || {}; var bus = r.busquedas_activas || {};
    var rev = inm.en_revision || 0;
    var activas = (bus.venta || 0) + (bus.alquiler || 0);
    var detRev = rev ? (r.revision_mas_antigua ? 'La más vieja espera ' + haceCuanto(r.revision_mas_antigua).replace('hace ', '') : '') : 'Todo al día';
    box.innerHTML =
      stat('oferta', 'en_revision', rev, 'en revisión', detRev, rev ? 'adm-stat--alerta' : 'adm-stat--ok') +
      stat('oferta', 'publicado', inm.publicado || 0, 'publicados', plural(r.inmuebles_7d || 0, 'aviso nuevo', 'avisos nuevos') + ' en 7 días') +
      stat('demanda', 'activa', activas, 'búsquedas activas', nf.format(bus.venta || 0) + ' compra · ' + nf.format(bus.alquiler || 0) + ' alquiler') +
      '<div class="adm-stat" style="cursor:default"><strong>' + nf.format(r.coincidencias || 0) + '</strong><span>coincidencias</span><small>' + plural(r.usuarios || 0, 'usuario', 'usuarios') + '</small></div>';
    var c = $('[data-count-oferta]');
    c.hidden = !rev; c.textContent = rev;
    $$('[data-estados] button').forEach(function (b) {
      var n = st.tab === 'oferta' ? (b.dataset.estado ? inm[b.dataset.estado] : sumar(inm)) : (b.dataset.estado ? (r.busquedas || {})[b.dataset.estado] : sumar(r.busquedas, ['borrador']));
      var s = b.querySelector('span'); if (s) s.textContent = n ? nf.format(n) : '0';
    });
  }
  function sumar(o, sin) { var t = 0; for (var k in o) if (!sin || sin.indexOf(k) < 0) if (k !== 'borrador') t += o[k]; return t; }
  function stat(tab, estado, n, label, det, cls) {
    return '<button type="button" class="adm-stat ' + (cls || '') + '" data-ir-tab="' + tab + '" data-ir-estado="' + estado + '"><strong>' + nf.format(n) + '</strong><span>' + esc(label) + '</span>' + (det ? '<small>' + esc(det) + '</small>' : '') + '</button>';
  }
  $('[data-resumen]').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ir-tab]'); if (!b) return;
    st.tab = b.dataset.irTab; st.estado = b.dataset.irEstado; st.q = ''; st.op = '';
    pintarControles(); recargarLista();
  });

  // ---------- Controles ----------
  function pintarControles() {
    $$('[data-tab]').forEach(function (b) {
      var sel = b.dataset.tab === st.tab;
      b.setAttribute('aria-selected', String(sel)); b.tabIndex = sel ? 0 : -1;
    });
    $('#panel-lista').setAttribute('aria-labelledby', 'tab-' + st.tab);
    $('[data-estados]').innerHTML = FILTROS[st.tab].map(function (f) {
      return '<button type="button" data-estado="' + f[0] + '" aria-pressed="' + (f[0] === st.estado) + '">' + esc(f[1]) + ' <span></span></button>';
    }).join('');
    $('[data-q]').value = st.q;
    $('[data-q]').placeholder = st.tab === 'oferta' ? 'Buscar por zona, título, anunciante, WhatsApp o número' : 'Buscar por zona, nombre, WhatsApp o correo';
    $('[data-operacion]').value = st.op;
    if (st.resumen) pintarResumen();
    guardarHash();
  }
  $$('[data-tab]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (st.tab === b.dataset.tab) return;
      st.tab = b.dataset.tab; st.estado = FILTROS[st.tab][0][0]; st.q = ''; st.op = '';
      pintarControles(); recargarLista();
    });
    b.addEventListener('keydown', function (ev) {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      var otro = $('[data-tab="' + (b.dataset.tab === 'oferta' ? 'demanda' : 'oferta') + '"]');
      otro.focus(); otro.click();
    });
  });
  $('[data-estados]').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-estado]'); if (!b || b.dataset.estado === st.estado) return;
    st.estado = b.dataset.estado; pintarControles(); recargarLista();
  });
  $('[data-operacion]').addEventListener('change', function () { st.op = this.value; guardarHash(); recargarLista(); });
  var tq;
  $('[data-q]').addEventListener('input', function () {
    var v = this.value.trim(); clearTimeout(tq);
    tq = setTimeout(function () { if (v !== st.q) { st.q = v; guardarHash(); recargarLista(); } }, 350);
  });
  $('[data-q]').addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && this.value) { this.value = ''; st.q = ''; guardarHash(); recargarLista(); } });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === '/' && !$('[data-vista="app"]').hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
      ev.preventDefault(); $('[data-q]').focus();
    }
  });
  $('[data-refrescar]').addEventListener('click', function () { cargarTodo(); });
  $('[data-mas]').addEventListener('click', function () { st.pagina += 1; cargarLista(true); });

  // ---------- Carga (en serie: la base no se lleva bien con varias consultas a la vez) ----------
  function cargarResumen() {
    return api('resumen').then(function (r) { st.resumen = r; pintarResumen(); }, function (e) { if (e.status !== 401) toast(e.message, true); });
  }
  function cargarTodo() {
    st.pagina = 1;
    if (!st.resumen) pintarResumen();
    esqueleto();
    return cargarResumen().then(function () { if (!avisoVencida) return cargarLista(false); });
  }
  function recargarLista() { st.pagina = 1; esqueleto(); cargarLista(false); }

  var pedido = 0;
  function cargarLista(agregar) {
    var n = ++pedido;
    var qs = new URLSearchParams();
    if (st.estado) qs.set('estado', st.estado);
    if (st.op) qs.set('operacion', st.op);
    if (st.q) qs.set('q', st.q);
    qs.set('pagina', st.pagina);
    var mas = $('[data-mas]'); mas.disabled = true; mas.textContent = 'Cargando…';
    $('#panel-lista').setAttribute('aria-busy', 'true');
    return api((st.tab === 'oferta' ? 'inmuebles' : 'busquedas') + '?' + qs).then(function (r) {
      if (n !== pedido) return;
      st.items = agregar ? st.items.concat(r.items) : r.items;
      st.total = r.total;
      pintarLista();
      if (st.tab === 'oferta' && st.items.some(function (i) { return !i.zona_id; })) cargarZonas();
    }, function (e) {
      if (n !== pedido || e.status === 401) return;
      $('[data-lista]').innerHTML = vacio('alert', 'No pudimos cargar la lista', e.message, '<button class="btn btn--secondary btn--m" type="button" data-reintentar>Reintentar</button>');
      $('[data-total]').textContent = '';
    }).then(function () {
      $('#panel-lista').setAttribute('aria-busy', 'false');
      mas.disabled = false; mas.textContent = 'Ver más';
    });
  }
  $('[data-lista]').addEventListener('click', function (ev) { if (ev.target.closest('[data-reintentar]')) cargarTodo(); });

  function esqueleto() {
    $('[data-lista]').className = 'adm-list' + (st.tab === 'demanda' ? ' adm-list--2' : '');
    $('[data-lista]').innerHTML = '<div class="adm-esqueleto"></div>'.repeat(3);
    $('[data-total]').textContent = '';
    $('[data-mas]').hidden = true;
  }
  function vacio(ic, titulo, texto, extra) {
    return '<div class="adm-vacio"><span class="icon-box icon-box--light">' + icon(ic, 'icon') + '</span><strong class="h4">' + esc(titulo) + '</strong><p>' + esc(texto) + '</p>' + (extra || '') + '</div>';
  }

  function pintarLista() {
    var lista = $('[data-lista]');
    lista.className = 'adm-list' + (st.tab === 'demanda' ? ' adm-list--2' : '');
    if (!st.items.length) {
      var filtrado = st.q || st.op;
      if (filtrado) lista.innerHTML = vacio('inbox', 'Sin resultados', 'No hay nada que coincida con la búsqueda o el filtro. Probá con otras palabras.', '<button class="btn btn--secondary btn--m" type="button" data-limpiar>Limpiar filtros</button>');
      else if (st.tab === 'oferta' && st.estado === 'en_revision') lista.innerHTML = vacio('check', 'Todo al día', 'No hay inmuebles esperando revisión. Los nuevos aparecen acá apenas se publican.');
      else lista.innerHTML = vacio('inbox', 'Nada por acá', st.tab === 'oferta' ? 'No hay inmuebles en este estado.' : 'No hay búsquedas en este estado.');
    } else {
      lista.innerHTML = st.items.map(st.tab === 'oferta' ? tarjetaInmueble : tarjetaBusqueda).join('');
    }
    var etiqueta = st.tab === 'oferta' ? ['inmueble', 'inmuebles'] : ['búsqueda', 'búsquedas'];
    $('[data-total]').textContent = st.total ? 'Mostrando ' + nf.format(st.items.length) + ' de ' + plural(st.total, etiqueta[0], etiqueta[1]) + (st.tab === 'oferta' && st.estado === 'en_revision' ? ' · los que más esperan, primero' : '') : '';
    $('[data-mas]').hidden = st.items.length >= st.total;
  }
  $('[data-lista]').addEventListener('click', function (ev) {
    if (!ev.target.closest('[data-limpiar]')) return;
    st.q = ''; st.op = ''; pintarControles(); recargarLista();
  });

  // ---------- Tarjetas ----------
  function tituloInmueble(i) {
    if (i.titulo) return i.titulo;
    var t = i.tipo || 'Inmueble';
    if (i.dormitorios) t += ' de ' + plural(i.dormitorios, 'dormitorio', 'dormitorios');
    var z = i.zona || i.zona_texto;
    return t + (z ? ' en ' + z : '');
  }
  function facts(list) {
    var f = list.filter(Boolean);
    return f.length ? '<div class="adm-facts">' + f.join('') + '</div>' : '';
  }
  function fact(ic, txt) { return '<span>' + icon(ic) + esc(txt) + '</span>'; }

  function tarjetaInmueble(i) {
    var zona = i.zona ? esc(i.zona) + (i.zona_padre ? ', ' + esc(i.zona_padre) : '') : '';
    var aviso = '';
    if (!i.zona_id && ['en_revision', 'pausado', 'rechazado'].indexOf(i.estado) >= 0) {
      aviso = '<div class="adm-aviso"><span>' + icon('alert') + ' <strong>Zona sin reconocer:</strong> «' + esc(i.zona_texto || 'vacía') + '». Sin zona del catálogo no cruza con las búsquedas por zona. Elegila antes de aprobar.</span>' +
        '<div class="input">' + icon('pin') + '<input type="text" list="adm-zonas" placeholder="Escribí y elegí una zona del catálogo" aria-label="Zona del catálogo" data-zona-input></div></div>';
    } else if (!i.zona_id) {
      aviso = '<div class="adm-aviso"><span>' + icon('alert') + ' <strong>Sin zona del catálogo:</strong> «' + esc(i.zona_texto || 'vacía') + '».</span></div>';
    }
    var desc = i.descripcion ? '<p class="adm-desc' + (i.descripcion.length > 220 ? ' is-corta' : '') + '">' + esc(i.descripcion) + '</p>' + (i.descripcion.length > 220 ? '<button type="button" class="adm-link" data-ver-mas>Ver todo</button>' : '') : '';
    var extras = (i.caracteristicas || []).length ? '<div class="chips">' + i.caracteristicas.map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('') + '</div>' : '';
    var nombre = i.contacto_nombre || 'Sin nombre';
    var contacto = '<div class="adm-box"><b>Anunciante' + (i.perfil ? ' · ' + esc(i.perfil) : '') + '</b><strong>' + esc(nombre) + '</strong>' +
      (i.contacto_whatsapp ? '<a class="adm-wa" href="' + esc(waLink(i.contacto_whatsapp, 'Hola' + (i.contacto_nombre ? ' ' + i.contacto_nombre : '') + ', te escribimos de Inmoclic por tu aviso #' + i.id + '.')) + '" target="_blank" rel="noopener">' + icon('chat') + esc(i.contacto_whatsapp) + '</a>' : '') +
      (i.contacto_email ? '<a href="mailto:' + esc(i.contacto_email) + '">' + esc(i.contacto_email) + '</a>' : '') +
      (i.canal_contacto ? '<span class="small muted">Prefiere: ' + esc(i.canal_contacto) + '</span>' : '') + '</div>';
    var demanda = '<div class="adm-box adm-box--hi"><b>Demanda</b><strong>' + plural(i.demanda || 0, 'búsqueda activa encaja', 'búsquedas activas encajan') + '</strong>' +
      '<span class="small">' + (i.estado === 'publicado' ? plural(i.coincidencias || 0, 'coincidencia generada', 'coincidencias generadas') : 'Al aprobarlo se cruza con ellas al instante') + '</span></div>';
    var motivo = i.estado === 'rechazado' && i.motivo_rechazo ? '<p class="adm-motivo"><strong>Motivo del rechazo:</strong> ' + esc(i.motivo_rechazo) + '</p>' : '';
    var fechas = 'Recibido ' + haceCuanto(i.creado_en) + (i.moderado_en ? ' · moderado ' + haceCuanto(i.moderado_en) : '');

    return '<article class="adm-card" data-id="' + esc(i.id) + '" aria-label="' + esc(tituloInmueble(i)) + '">' +
      '<div class="adm-card__top">' + chipEstado(ESTADO_INM, i.estado) + '<span>' + (i.operacion === 'alquiler' ? 'Alquiler' : 'Venta') + ' · ' + esc(i.tipo) + '</span><span title="' + esc(fechaLarga(i.creado_en)) + '">' + esc(fechas) + '</span><span class="adm-id">#' + esc(i.id) + '</span></div>' +
      '<h2 class="adm-card__title">' + esc(tituloInmueble(i)) + '</h2>' +
      '<div class="adm-price">' + esc(dinero(i.precio, i.moneda)) + (i.operacion === 'alquiler' ? ' <small>/ mes</small>' : '') + '</div>' +
      facts([
        zona ? '<span>' + icon('pin') + zona + '</span>' : '',
        i.dormitorios != null ? fact('bed', plural(i.dormitorios, 'dormitorio', 'dormitorios')) : '',
        i.banos != null ? fact('bath', plural(i.banos, 'baño', 'baños')) : '',
        i.superficie_m2 ? fact('ruler', nf.format(i.superficie_m2) + ' m² construidos') : '',
        i.terreno_m2 ? fact('ruler', nf.format(i.terreno_m2) + ' m² de terreno') : '',
        i.frente_m ? fact('ruler', nf.format(i.frente_m) + ' m de frente') : '',
        i.cocheras ? fact('car', plural(i.cocheras, 'cochera', 'cocheras')) : '',
        i.rubro ? fact('target', 'Rubro: ' + (i.rubro_otro || i.rubro)) : ''
      ]) +
      (i.direccion ? '<p class="small muted"><strong>Dirección (privada):</strong> ' + esc(i.direccion) + '</p>' : '') +
      desc + extras + aviso + motivo +
      '<div class="adm-grid2">' + contacto + demanda + '</div>' +
      '<div class="adm-actions" data-acciones>' + botones(i) + '</div>' +
      '</article>';
  }
  function boton(accion, texto, cls, ic) {
    return '<button type="button" class="btn ' + cls + '" data-accion="' + accion + '">' + (ic ? icon(ic) : '') + esc(texto) + '</button>';
  }
  function botones(i) {
    switch (i.estado) {
      case 'en_revision': return boton('aprobar', 'Aprobar y publicar', 'btn--primary', 'check') + boton('rechazar', 'Rechazar', 'btn--peligro', 'x');
      case 'publicado': return boton('pausar', 'Pausar', 'btn--secondary', 'pause') + '<span class="adm-actions__fill"></span>' + boton('rechazar', 'Dar de baja', 'btn--peligro', 'x');
      case 'pausado': return boton('aprobar', 'Volver a publicar', 'btn--primary', 'check') + boton('rechazar', 'Rechazar', 'btn--peligro', 'x');
      case 'rechazado': return boton('revisar', 'Volver a revisión', 'btn--secondary', 'undo') + boton('aprobar', 'Aprobar igual', 'btn--primary', 'check');
      default: return '<span class="small muted">Sin acciones: el anunciante lo marcó como ' + esc(ESTADO_INM[i.estado] ? ESTADO_INM[i.estado][1].toLowerCase() : i.estado) + '.</span>';
    }
  }

  function tarjetaBusqueda(b) {
    var op = b.operacion === 'alquiler' ? 'alquilar' : 'comprar';
    var tipos = (b.tipos || []).length ? b.tipos.join(', ').toLowerCase() : 'un inmueble';
    var zonas = (b.zonas || []).length ? b.zonas.join(', ') : (b.zona_texto || 'cualquier zona');
    var nombre = b.contacto_nombre || 'Sin nombre';
    var extras = (b.extras || []).length ? '<div class="chips">' + b.extras.map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('') + '</div>' : '';
    var sinZona = !(b.zonas || []).length && b.zona_texto ? '<p class="small muted">' + icon('alert') + ' La zona «' + esc(b.zona_texto) + '» no está en el catálogo: cruza con todas las zonas.</p>' : '';
    return '<article class="adm-card" aria-label="Búsqueda ' + esc(b.id) + '">' +
      '<div class="adm-card__top">' + chipEstado(ESTADO_BUS, b.estado) + '<span>' + (b.operacion === 'alquiler' ? 'Alquiler' : 'Compra') + '</span><span title="' + esc(fechaLarga(b.creado_en)) + '">Creada ' + esc(haceCuanto(b.creado_en)) + '</span><span class="adm-id">#' + esc(b.id) + '</span></div>' +
      '<h2 class="adm-card__title">Quiere ' + op + ' ' + esc(tipos) + ' en ' + esc(zonas) + '</h2>' +
      '<div class="adm-price">' + (b.precio_max ? 'Hasta ' + esc(dinero(b.precio_max, b.moneda)) + (b.operacion === 'alquiler' ? ' <small>/ mes</small>' : '') : '<small>Sin presupuesto máximo</small>') + '</div>' +
      facts([
        b.dormitorios_min ? fact('bed', 'Desde ' + plural(b.dormitorios_min, 'dormitorio', 'dormitorios')) : '',
        b.banos_min ? fact('bath', 'Desde ' + plural(b.banos_min, 'baño', 'baños')) : '',
        b.superficie_min_m2 ? fact('ruler', 'Desde ' + nf.format(b.superficie_min_m2) + ' m²') : '',
        b.rubro ? fact('target', 'Rubro: ' + (b.rubro_otro || b.rubro)) : '',
        b.mudanza_desde ? fact('calendar', 'Se muda desde ' + new Date(b.mudanza_desde + 'T12:00:00').toLocaleDateString('es-PY', { day: 'numeric', month: 'short' })) : ''
      ]) + extras + sinZona +
      '<div class="adm-grid2">' +
        '<div class="adm-box"><b>Contacto</b><strong>' + esc(nombre) + '</strong>' +
          (b.contacto_whatsapp ? '<a class="adm-wa" href="' + esc(waLink(b.contacto_whatsapp, 'Hola' + (b.contacto_nombre ? ' ' + b.contacto_nombre : '') + ', te escribimos de Inmoclic por tu búsqueda.')) + '" target="_blank" rel="noopener">' + icon('chat') + esc(b.contacto_whatsapp) + '</a>' : '') +
          (b.contacto_email ? '<a href="mailto:' + esc(b.contacto_email) + '">' + esc(b.contacto_email) + '</a>' : '') +
          '<span class="small muted">Avisos: ' + esc({ inmediata: 'al instante', diaria: 'resumen diario', semanal: 'resumen semanal' }[b.frecuencia_avisos] || b.frecuencia_avisos) + '</span></div>' +
        '<div class="adm-box adm-box--hi"><b>Coincidencias</b><strong>' + plural(b.coincidencias || 0, 'inmueble', 'inmuebles') + '</strong><span class="small">' + (b.coincidencias ? 'publicados que le encajan' : 'Todavía no hay oferta para esta búsqueda') + '</span></div>' +
      '</div></article>';
  }

  // ---------- Zonas del catálogo (para completar la zona antes de aprobar) ----------
  var zonas = null, zonaPorEtiqueta = {};
  function cargarZonas() {
    if (zonas) return;
    zonas = [];
    fetch('/api/v1/catalogos').then(function (r) { return r.json(); }).then(function (c) {
      var orden = { barrio: 0, ciudad: 1, departamento: 2 };
      zonas = (c.zonas || []).slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es') || orden[a.nivel] - orden[b.nivel]; });
      $('#adm-zonas').innerHTML = zonas.map(function (z) {
        var et = z.nombre + (z.padre ? ', ' + z.padre : '') + ' (' + z.nivel + ')';
        zonaPorEtiqueta[et] = z.id;
        return '<option value="' + esc(et) + '"></option>';
      }).join('');
    }).catch(function () { zonas = null; });
  }

  // ---------- Acciones ----------
  $('[data-lista]').addEventListener('click', function (ev) {
    var mas = ev.target.closest('[data-ver-mas]');
    if (mas) { var d = mas.previousElementSibling; var corta = d.classList.toggle('is-corta'); mas.textContent = corta ? 'Ver todo' : 'Ver menos'; return; }
    var b = ev.target.closest('[data-accion]'); if (!b) return;
    var card = b.closest('[data-id]'); var id = card.dataset.id;
    var accion = b.dataset.accion;
    if (accion === 'rechazar') return abrirRechazo(card);
    if (accion === 'cancelar-rechazo') return cerrarRechazo(card);
    if (accion === 'confirmar-rechazo') {
      var motivo = motivoElegido(card);
      if (!motivo) { var t = card.querySelector('textarea'); t.focus(); t.setAttribute('aria-invalid', 'true'); toast('Elegí o escribí el motivo del rechazo.', true); return; }
      return moderar(card, id, 'rechazar', { motivo: motivo });
    }
    var extra = {};
    var zi = card.querySelector('[data-zona-input]');
    if (accion === 'aprobar' && zi) {
      if (zi.value && !zonaPorEtiqueta[zi.value]) { zi.focus(); toast('Elegí una zona de la lista, o dejá el campo vacío para aprobar sin zona.', true); return; }
      if (zi.value) extra.zona_id = zonaPorEtiqueta[zi.value];
    }
    moderar(card, id, accion, extra);
  });

  function abrirRechazo(card) {
    var acc = card.querySelector('[data-acciones]');
    acc.hidden = true;
    var box = document.createElement('div');
    box.className = 'adm-rechazo'; box.setAttribute('data-rechazo', '');
    box.innerHTML = '<strong>¿Por qué lo rechazás?</strong><div class="chips">' +
      MOTIVOS.map(function (m) { return '<button type="button" aria-pressed="false" data-motivo>' + esc(m) + '</button>'; }).join('') +
      '</div><label class="sr-only" for="motivo-' + card.dataset.id + '">Detalle del motivo</label><textarea id="motivo-' + card.dataset.id + '" maxlength="500" placeholder="Detalle opcional (o escribí otro motivo)"></textarea>' +
      '<div class="btn-pair" style="display:flex;gap:8px;flex-wrap:wrap">' + boton('confirmar-rechazo', 'Rechazar aviso', 'btn--rojo', 'x') + boton('cancelar-rechazo', 'Cancelar', 'btn--text', '') + '</div>';
    acc.after(box);
    box.addEventListener('click', function (ev) {
      var m = ev.target.closest('[data-motivo]'); if (!m) return;
      var on = m.getAttribute('aria-pressed') !== 'true';
      $$('[data-motivo]', box).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
      m.setAttribute('aria-pressed', String(on));
    });
    box.querySelector('[data-motivo]').focus();
  }
  function cerrarRechazo(card) {
    var box = card.querySelector('[data-rechazo]'); if (box) box.remove();
    var acc = card.querySelector('[data-acciones]'); acc.hidden = false;
    var r = acc.querySelector('[data-accion="rechazar"]'); if (r) r.focus();
  }
  function motivoElegido(card) {
    var chip = card.querySelector('[data-motivo][aria-pressed="true"]');
    var texto = card.querySelector('textarea').value.trim();
    if (chip && texto) return chip.textContent + ': ' + texto;
    return chip ? chip.textContent : texto;
  }

  var MENSAJES = {
    aprobar: function (r) { return r.coincidencias ? 'Publicado. Ya encaja con ' + plural(r.coincidencias, 'búsqueda', 'búsquedas') + '.' : 'Publicado. Todavía no encaja con ninguna búsqueda.'; },
    rechazar: function () { return 'Aviso rechazado.'; },
    pausar: function () { return 'Aviso pausado.'; },
    revisar: function () { return 'Volvió a revisión.'; }
  };
  var DESHACER = { rechazar: 'revisar', pausar: 'aprobar' };

  function moderar(card, id, accion, extra, sinDeshacer) {
    card.classList.add('is-ocupada');
    $$('button', card).forEach(function (b) { b.disabled = true; });
    var body = Object.assign({ id: id, accion: accion }, extra || {});
    return api('inmuebles', { method: 'POST', body: body }).then(function (r) {
      var item = st.items.filter(function (x) { return x.id === id; })[0];
      var anterior = item ? item.estado : null;
      if (item) {
        item.estado = r.estado; item.zona_id = r.zona_id; item.moderado_en = r.moderado_en; item.motivo_rechazo = r.motivo_rechazo;
        if (r.coincidencias != null) item.coincidencias = r.coincidencias;
        if (extra && extra.zona_id && zonas) { var z = zonas.filter(function (x) { return x.id === extra.zona_id; })[0]; if (z) { item.zona = z.nombre; item.zona_padre = z.padre; } }
      }
      var deshacer = !sinDeshacer && DESHACER[accion] && anterior === (accion === 'pausar' ? 'publicado' : 'en_revision') ? function () {
        var c = $('[data-id="' + CSS.escape(id) + '"]');
        if (!c) { st.items.splice(Math.min(posicion, st.items.length), 0, item); st.total += 1; pintarLista(); c = $('[data-id="' + CSS.escape(id) + '"]'); }
        moderar(c, id, DESHACER[accion], {}, true);
      } : null;
      var posicion = st.items.indexOf(item);
      toast(MENSAJES[accion](r), false, deshacer);
      if (st.estado && r.estado !== st.estado) {
        // Ya no corresponde a este filtro: sale de la lista con una transición corta.
        card.classList.add('is-saliendo');
        setTimeout(function () {
          st.items = st.items.filter(function (x) { return x.id !== id; });
          st.total = Math.max(0, st.total - 1);
          var siguiente = card.nextElementSibling;
          pintarLista();
          var foco = siguiente && siguiente.dataset.id ? $('[data-id="' + CSS.escape(siguiente.dataset.id) + '"] [data-accion]') : null;
          if (foco) foco.focus({ preventScroll: true });
        }, 250);
      } else {
        var nuevo = document.createElement('div'); nuevo.innerHTML = tarjetaInmueble(item);
        card.replaceWith(nuevo.firstChild);
      }
      cargarResumen();
    }, function (e) {
      card.classList.remove('is-ocupada');
      $$('button', card).forEach(function (b) { b.disabled = false; });
      if (e.status !== 401) toast(e.message, true);
      if (e.status === 409) cargarTodo();
    });
  }

  // ---------- Avisos flotantes ----------
  function toast(texto, error, deshacer) {
    var cont = $('[data-toasts]');
    var t = document.createElement('div');
    t.className = 'adm-toast' + (error ? ' adm-toast--error' : '');
    t.setAttribute('role', error ? 'alert' : 'status');
    t.innerHTML = '<span></span>' + (deshacer ? '<button type="button">Deshacer</button>' : '');
    t.firstChild.textContent = texto;
    cont.appendChild(t);
    var fuera = setTimeout(function () { t.remove(); }, deshacer ? 7000 : 4000);
    if (deshacer) t.querySelector('button').addEventListener('click', function () { clearTimeout(fuera); t.remove(); deshacer(); });
    while (cont.children.length > 3) cont.firstChild.remove();
  }

  // ---------- Inicio ----------
  window.addEventListener('hashchange', function () {
    if ($('[data-vista="app"]').hidden) return;
    var antes = st.tab + st.estado + st.op + st.q;
    leerHash();
    if (antes !== st.tab + st.estado + st.op + st.q) { pintarControles(); recargarLista(); }
  });
  api('sesion').then(entrar, function (e) {
    mostrarLogin(e.status === 401 ? '' : e.message);
  });
})();
