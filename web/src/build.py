#!/usr/bin/env python3
"""Genera la maqueta estática de Inmoclic.

Uso:  python3 build.py <carpeta_salida>
Salida: una página .html por ruta + assets/ (styles.css, app.js).
Las partes comunes (encabezado, pestañas, pie, iconos) viven aquí para que
todas las páginas sean consistentes. Rutas reales previstas: ver README.md.
"""
import os
import shutil
import sys
from html import escape

SRC = os.path.dirname(os.path.abspath(__file__))
LOGO = open(os.path.join(SRC, 'assets', 'logo.svg'), encoding='utf-8').read()


def _version(nombre):
    # Huella del archivo para que el navegador no use una copia vieja tras cada despliegue
    import hashlib
    with open(os.path.join(SRC, 'assets', nombre), 'rb') as fh:
        return hashlib.sha256(fh.read()).hexdigest()[:10]


V_CSS = _version('styles.css')
V_JS = _version('app.js')
V_MAPA = _version('mapa-zonas.js')
V_MAPA_DATOS = _version('mapa-zonas.json')

ICONS = {
    'home': '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    'key': '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3"/><path d="m16 7 3 3"/><path d="m18 5 2 2"/>',
    'tag': '<path d="M3 12V3h9l9 9-9 9-9-9Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    'bell': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    'chat': '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5Z"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'user': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    'briefcase': '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
    'arrow': '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    'menu': '<path d="M4 6h16M4 12h16M4 18h16"/>',
    'pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    'wallet': '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
    'shield': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    'eye': '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    'target': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    'crane': '<path d="M4 21V5l14-2v4"/><path d="M4 7h16"/><path d="M18 7v5"/><rect x="15" y="12" width="6" height="4"/><path d="M2 21h10"/>',
    'ruler': '<path d="M3 17 17 3l4 4L7 21Z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
    'mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    'calendar': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    'search': '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    'camera': '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    'x': '<path d="M18 6 6 18M6 6l12 12"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'heart': '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8Z"/>',
    'building': '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/>',
}


def icon(name, cls='icon'):
    return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ICONS[name]}</svg>'


def logo(extra=''):
    return f'<a class="logo {extra}" href="index.html" aria-label="Inmoclic, ir al inicio">{LOGO}</a>'


# Menú: buscar (Comprar, Alquilar) como enlaces; publicar como botón aparte para que se distinga.
NAV = [('comprar.html', 'Comprar'), ('alquilar.html', 'Alquilar')]
PUBLICAR = ('publicar.html', 'Publicar inmueble')


def header(active=None, cta=True):
    nav = ''.join(
        f'<a href="{h}"{" aria-current=\"page\"" if active == t else ""}>{t}</a>' for h, t in NAV)
    mobile = ''.join(f'<li><a href="{h}"{" aria-current=\"page\"" if active == t else ""}>{t}</a></li>' for h, t in NAV)
    pub_cur = ' aria-current="page"' if active == 'Publicar' else ''
    return f'''<header class="site-header">
  <div class="wrap">
    {logo("logo--header")}
    <nav class="site-nav" aria-label="Principal">{nav}</nav>
    <div class="header-actions">
      <a class="btn btn--text btn--m" href="ingresar.html">Ingresar</a>
      <a class="btn btn--primary btn--m btn--publish" href="{PUBLICAR[0]}"{pub_cur}>{icon("plus", "icon icon--s")}{PUBLICAR[1]}</a>
      <button class="menu-btn" type="button" aria-label="Abrir menú" aria-expanded="false" aria-controls="menu-movil" data-menu-toggle>{icon("menu")}</button>
    </div>
  </div>
  <nav class="mobile-menu" id="menu-movil" aria-label="Menú" hidden>
    <ul class="wrap">{mobile}<li class="mobile-menu__publish"><a class="btn btn--primary btn--block" href="{PUBLICAR[0]}"{pub_cur}>{icon("plus", "icon icon--s")}{PUBLICAR[1]}</a></li><li><a href="ingresar.html">Ingresar</a></li></ul>
  </nav>
</header>'''


def tabs(active):
    items = [('comprar.html', 'Comprar', 'Comprar'), ('alquilar.html', 'Alquilar', 'Alquilar'), ('publicar.html', 'Publicar', 'Publicar inmueble')]
    links = ''.join(
        f'<a class="tab{" tab--publish" if k == "Publicar" else ""}" href="{h}"{" aria-current=\"page\"" if k == active else ""}>{t}</a>' for h, k, t in items)
    return f'<nav class="tabs" aria-label="Qué querés hacer"><div class="wrap">{links}</div></nav>'


def footer(full=False):
    links = ''
    if full:
        links = '<div class="footer-links">' + ''.join(
            f'<a href="{h}">{t}</a>' for h, t in NAV + [PUBLICAR, ('#ayuda', 'Ayuda'), ('#terminos', 'Términos')]) + '</div>'
    return f'''<footer class="site-footer">
  <div class="wrap">
    {logo("logo--light")}
    {links}
    <p class="small">© 2026 Inmoclic · Paraguay</p>
  </div>
</footer>'''


def page(title, desc, body, conversion=None):
    conv = f' data-conversion="{conversion}"' if conversion else ''
    return f'''<!doctype html>
<html lang="es-PY">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="claude:viewport-fit-sides" content="cover">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="assets/styles.css?v={V_CSS}">
</head>
<body{conv}>
{body}
<script src="assets/app.js?v={V_JS}"></script>
</body>
</html>
'''


# ---------- piezas de formulario ----------
def field(label, name, placeholder, ic, typ='text', value='', required=False, extra=''):
    fid = f'f-{name}'
    req = ' required' if required else ''
    val = f' value="{escape(value)}"' if value else ''
    return f'''<div class="field"><label class="label" for="{fid}">{label}</label>
<div class="input">{icon(ic)}<input id="{fid}" name="{name}" type="{typ}" placeholder="{escape(placeholder)}"{val}{req}{extra}></div></div>'''


def zona_mapa(placeholder):
    """¿Dónde?: texto libre + elegir varias zonas tocándolas en el mapa (assets/mapa-zonas.js)."""
    return f'''<div class="field zona-mapa" data-mapa-zonas="assets/mapa-zonas.json?v={V_MAPA_DATOS}">
<label class="label" for="f-zona">¿Dónde?</label>
<div class="input">{icon("pin")}<input id="f-zona" name="zona" type="text" placeholder="{escape(placeholder)}" required autocomplete="off"></div>
<div class="zona-mapa__elegidas" data-zonas-elegidas hidden aria-live="polite"></div>
<p class="zona-mapa__o">o elegí varias zonas en el mapa</p>
<div class="zona-mapa__botones">
  <button type="button" class="zona-mapa__btn" data-mapa-abrir="asuncion">{MAPA_ICONO}<span><strong>Asunción</strong><small>Por barrios</small></span></button>
  <button type="button" class="zona-mapa__btn" data-mapa-abrir="central">{MAPA_ICONO}<span><strong>Central</strong><small>Por ciudades</small></span></button>
</div>
<script src="assets/mapa-zonas.js?v={V_MAPA}" defer></script>
</div>'''


MAPA_ICONO = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/></svg>'


def select(label, name, options, ic, extra='', placeholder=''):
    fid = f'f-{name}'
    ph = f'<option value="" disabled selected>{placeholder}</option>' if placeholder else ''
    opts = ph + ''.join(f'<option>{o}</option>' for o in options)
    return f'''<div class="field"><label class="label" for="{fid}">{label}</label>
<div class="input">{icon(ic)}<select id="{fid}" name="{name}"{extra}>{opts}</select></div></div>'''


# ---------- campos según el tipo de inmueble ----------
# Vivienda: dormitorios y baños. Terreno: sin dormitorios ni baños, solo superficie.
# Local: sin dormitorios, con tipo de negocio (lista desplegable con "Otro" para escribir).
VIVIENDA = "Casa Departamento Dúplex"
NEGOCIOS = ["Comercio o tienda", "Gastronomía", "Oficina", "Consultorio o clínica", "Depósito o logística", "Showroom", "Otro"]


def by_tipo(tipos, inner, cls=''):
    c = f' class="{cls}"' if cls else ''
    return f'<div data-tipo="{tipos}"{c}>{inner}</div>'


def negocio(label):
    return (select(label, "negocio", NEGOCIOS, "briefcase", extra=' required data-otro-select', placeholder="Elegí una opción")
            + '<div data-otro hidden>' + field("¿Qué tipo de negocio?", "negocio_otro", "Ej.: gimnasio, peluquería, taller", "briefcase", required=True) + '</div>')


def pills(legend, name, options, checked, multi=False, equal=False, extra_attr=''):
    typ = 'checkbox' if multi else 'radio'
    items = ''
    for o in options:
        value, text = (o if isinstance(o, tuple) else (o, o))
        c = ' checked' if value in checked else ''
        items += f'<label class="pill"><input type="{typ}" name="{name}" value="{escape(value)}"{c}{extra_attr}><span>{text}</span></label>'
    return f'<fieldset><legend>{legend}</legend><div class="pills{" pills--equal" if equal else ""}">{items}</div></fieldset>'


def progress(text, pct):
    return f'<div class="progress"><span>{text}</span><div class="progress__bar" role="progressbar" aria-valuenow="{pct}" aria-valuemin="0" aria-valuemax="100" aria-label="{text}"><span style="width:{pct}%"></span></div></div>'


def radio_card(name, value, title, desc, ic=None, checked=False):
    c = ' checked' if checked else ''
    i = icon(ic) if ic else ''
    return f'''<label class="radio-card"><input type="radio" name="{name}" value="{value}"{c}>{i}
<span class="radio-card__text"><strong>{title}</strong><small>{desc}</small></span><span class="radio-dot" aria-hidden="true"></span></label>'''


def benefits(items):
    return '<ul class="benefits">' + ''.join(f'<li>{b}</li>' for b in items) + '</ul>'


def steps(items):
    out = '<ol class="steps">'
    for n, (t, d) in enumerate(items, 1):
        out += f'<li class="step"><span class="step__num" aria-hidden="true">{n}</span><div><p class="step__title">{t}</p><p class="step__desc">{d}</p></div></li>'
    return out + '</ol>'


def prop_card(price, title, detail, phone_label='Contactar por WhatsApp'):
    return f'''<article class="prop-card"><div class="prop-card__img" role="img" aria-label="Foto del inmueble">{icon("home", "icon icon--l")}</div>
<div class="prop-card__body"><p class="prop-card__price">{price}</p><p class="prop-card__title">{title}</p><p class="small">{detail}</p>
<a class="btn btn--secondary btn--m btn--block" href="#contactar">{phone_label}</a></div></article>'''


def chips(items):
    return ''.join(f'<span class="chip">{c}</span>' for c in items)


# ======================= PÁGINAS =======================
def home():
    body = header() + f'''
<main>
<section class="hero">
  <div class="wrap hero__grid">
    <div class="hero__copy">
      <span class="chip">Inmoclic busca por ti</span>
      <h1 class="display">Decinos qué buscás. <em>Nosotros te lo encontramos.</em></h1>
      <p class="lead">Comprá, alquilá o publicá tu inmueble en Paraguay. Te avisamos por WhatsApp solo con las propiedades que encajan con lo que querés.</p>
      <ul class="trust">
        <li class="badge">{icon("shield")}Avisos verificados</li>
        <li class="badge">{icon("clock")}Actualizados cada 30 días</li>
        <li class="badge">{icon("chat")}Contacto directo</li>
      </ul>
    </div>
    <div class="card" aria-labelledby="que-queres">
      <h2 id="que-queres" class="h3">¿Qué querés hacer?</h2>
      <p class="muted">Elegí una opción y te llevamos a tu espacio.</p>
      <a class="choice choice--featured" href="comprar.html"><span class="icon-box">{icon("home")}</span><span class="choice__text"><span class="choice__title">Comprar</span><span class="choice__desc">Activá tu búsqueda y recibí opciones en WhatsApp</span></span>{icon("arrow")}</a>
      <a class="choice" href="alquilar.html"><span class="icon-box">{icon("key")}</span><span class="choice__text"><span class="choice__title">Alquilar</span><span class="choice__desc">Encontrá dónde vivir antes que nadie</span></span>{icon("arrow")}</a>
      <a class="choice choice--dark" href="publicar.html"><span class="icon-box">{icon("tag")}</span><span class="choice__text"><span class="choice__title">Publicar mi inmueble</span><span class="choice__desc">Vendé o alquilá: particular, inmobiliaria o desarrolladora</span></span>{icon("arrow")}</a>
      <p class="small center">Buscar es gratis. Te avisamos por WhatsApp solo con lo que encaja.</p>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="como">
  <div class="wrap stack stack--l">
    <div class="stack stack--s" style="align-items:flex-start"><span class="chip">Cómo funciona</span>
    <h2 id="como" class="h2">Así funciona Inmoclic, según lo que necesitás</h2></div>
    <div class="how-tabs" role="tablist" aria-label="Elegí tu caso" data-tabs>
      <button type="button" role="tab" id="tab-busco" aria-controls="panel-busco" aria-selected="true">{icon("search", "icon icon--s")}Busco inmueble</button>
      <button type="button" role="tab" id="tab-tengo" aria-controls="panel-tengo" aria-selected="false" tabindex="-1">{icon("tag", "icon icon--s")}Tengo un inmueble</button>
    </div>
    <div class="how__grid" role="tabpanel" id="panel-busco" aria-labelledby="tab-busco">
      <div class="stack">
        <h3 class="h3 how__title">¿Comprás o alquilás? Así funciona</h3>
        {steps([("Contanos qué buscás", "Comprar o alquilar, tipo de inmueble, zona y presupuesto. Te lleva un minuto."),
                ("Dejá tu WhatsApp", "Es gratis. Elegís si te avisamos al instante o en un resumen diario."),
                ("Te avisamos apenas algo encaja", "Cruzamos cada aviso nuevo con tu búsqueda y te llega solo lo que cumple."),
                ("Tocá \"Me interesa\"", "El anunciante ve qué buscás, sin tu nombre ni tu número."),
                ("Hablan por WhatsApp", "Cuando el anunciante acepta, compartimos los números para coordinar la visita.")])}
        <div class="btn-row btn-row--inline"><a class="btn btn--primary" href="comprar.html">Quiero comprar</a><a class="btn btn--secondary" href="alquilar.html">Quiero alquilar</a></div>
      </div>
      <figure class="chat" aria-label="Ejemplo de alerta por WhatsApp para quien busca" style="margin:0">
        <div class="chat__head"><span class="chat__avatar">{icon("bell", "icon icon--s")}</span><div><strong>Inmoclic</strong><p class="small">Alerta de tu búsqueda</p></div></div>
        <div class="chat__bubble">
          <p style="font-weight:600">¡Buenas noticias! Encontramos 3 propiedades nuevas que coinciden con tu búsqueda.</p>
          <div class="chat__prop"><span class="thumb">{icon("home")}</span><div><strong>Departamento 2 dormitorios</strong><p class="small">Villa Morra, Asunción</p><p class="price">Gs. 4.500.000 / mes</p></div></div>
          <a class="chat__link" href="alquilar.html">Ver las 3 propiedades {icon("arrow", "icon icon--s")}</a>
        </div>
      </figure>
    </div>
    <div class="how__grid" role="tabpanel" id="panel-tengo" aria-labelledby="tab-tengo" hidden>
      <div class="stack">
        <h3 class="h3 how__title">¿Vendés o alquilás tu inmueble? Así funciona</h3>
        {steps([("Publicá tu inmueble", "Venta o alquiler: datos, precio y fotos en pocos minutos."),
                ("Mirá quién lo está buscando", "Te mostramos cuántos compradores o inquilinos activos encajan con tu inmueble."),
                ("Se lo enviamos al instante", "Les llega a su WhatsApp a quienes buscan algo así, sin que tengas que esperar visitas al aviso."),
                ("Recibí solicitudes", "De cada interesado ves qué busca, su presupuesto y su mensaje. Vos decidís."),
                ("Aceptá y coordiná por WhatsApp", "Recién al aceptar compartimos los números. Si no te sirve, la rechazás con un toque.")])}
        <div class="btn-row btn-row--inline"><a class="btn btn--primary" href="publicar.html">{icon("plus", "icon icon--s")}Publicar inmueble</a></div>
      </div>
      <figure class="chat" aria-label="Ejemplo de aviso por WhatsApp para quien publica" style="margin:0">
        <div class="chat__head"><span class="chat__avatar">{icon("bell", "icon icon--s")}</span><div><strong>Inmoclic</strong><p class="small">Nueva solicitud</p></div></div>
        <div class="chat__bubble">
          <p style="font-weight:600">Laura M. quiere ver tu casa en Lambaré.</p>
          <div class="chat__prop"><span class="thumb">{icon("user")}</span><div><strong>Busca comprar casa</strong><p class="small">Hasta USD 180.000 · 3 dormitorios</p><p class="small">"¿Se puede visitar el sábado?"</p></div></div>
          <a class="chat__link" href="panel-solicitud.html">Ver solicitud {icon("arrow", "icon icon--s")}</a>
        </div>
      </figure>
    </div>
  </div>
</section>

<section class="section section--soft" aria-labelledby="perfiles">
  <div class="wrap stack stack--l">
    <div class="stack stack--s" style="align-items:flex-start"><span class="chip">Elegí tu perfil</span>
    <h2 id="perfiles" class="h2">Una entrada para cada necesidad</h2>
    <p class="lead">Buscás o publicás: cada perfil entra a su propio espacio, con lo que necesita y nada más.</p></div>
    <div class="profiles">
      <article class="profile">
        <div class="profile__head"><span class="icon-box">{icon("home", "icon icon--l")}</span><div><p class="eyebrow">Demanda · Comprador</p><h3 class="h3">Quiero comprar</h3></div></div>
        {benefits(["Recibís solo inmuebles que cumplen tus requisitos", "Alertas en tu WhatsApp, sin buscar entre cientos de avisos", "Contacto directo con quien vende"])}
        <a class="btn btn--primary btn--block" href="comprar.html">Entrar como comprador</a>
      </article>
      <article class="profile">
        <div class="profile__head"><span class="icon-box">{icon("key", "icon icon--l")}</span><div><p class="eyebrow">Demanda · Inquilino</p><h3 class="h3">Quiero alquilar</h3></div></div>
        {benefits(["Propiedades actualizadas y confiables", "Opciones según tu presupuesto y preferencias", "Aviso al instante para ganarle a la competencia"])}
        <a class="btn btn--primary btn--block" href="alquilar.html">Entrar como inquilino</a>
      </article>
      <article class="profile profile--dark">
        <div class="profile__head"><span class="icon-box icon-box--brand">{icon("tag", "icon icon--l")}</span><div><p class="eyebrow">Oferta · Vendedor</p><h3 class="h3">Quiero vender o alquilar mi inmueble</h3></div></div>
        {benefits(["Tu inmueble frente a compradores que encajan con él", "Consultas de calidad, no curiosos", "Visitas y consultas medidas en tiempo real"])}
        <p style="font-weight:800;font-size:14px">¿Quién sos?</p>
        <div class="seller-types">
          <a class="seller-type" href="publicar.html?perfil=particular">{icon("user")}<span class="seller-type__text"><strong>Particular</strong><small>Vendo o alquilo mi propiedad</small></span>{icon("arrow")}</a>
          <a class="seller-type" href="publicar.html?perfil=inmobiliaria">{icon("briefcase")}<span class="seller-type__text"><strong>Inmobiliaria</strong><small>Gestiono varios inmuebles</small></span>{icon("arrow")}</a>
          <a class="seller-type" href="publicar.html?perfil=desarrolladora">{icon("crane")}<span class="seller-type__text"><strong>Desarrolladora</strong><small>Publico proyectos y unidades</small></span>{icon("arrow")}</a>
        </div>
      </article>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="porque">
  <div class="wrap stack stack--l">
    <h2 id="porque" class="h2">Por qué Inmoclic</h2>
    <div class="why-grid">
      <div class="why"><span class="icon-box">{icon("target")}</span><h3>Búsqueda personalizada</h3><p>Recibís solo lo que encaja con tus criterios.</p></div>
      <div class="why"><span class="icon-box">{icon("chat")}</span><h3>Conexión directa</h3><p>Hablás con el dueño o la inmobiliaria, sin intermediarios de más.</p></div>
      <div class="why"><span class="icon-box">{icon("clock")}</span><h3>Ahorrás tiempo</h3><p>Nada de revisar cientos de avisos desactualizados.</p></div>
      <div class="why"><span class="icon-box">{icon("eye")}</span><h3>Más visibilidad</h3><p>Tu inmueble frente a quienes ya lo están buscando.</p></div>
    </div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="wrap">
    <div class="cta-band">
      <div class="stack stack--s"><h2 class="h2" style="font-size:clamp(24px,2.6vw,36px)">¿Tenés un inmueble para vender o alquilar?</h2>
      <p>Publicalo gratis y llegá a quienes ya están buscando algo como lo tuyo.</p></div>
      <div class="btn-row"><a class="btn btn--dark" href="publicar.html">Publicar mi inmueble</a><a class="btn btn--secondary" href="publicar.html?perfil=inmobiliaria">Soy inmobiliaria</a></div>
    </div>
  </div>
</section>
</main>''' + footer(full=True)
    return page('Inmoclic', 'Comprá, alquilá o publicá tu inmueble en Paraguay. Inmoclic busca por ti y te avisa por WhatsApp.', body)


def search_page(kind):
    buy = kind == 'compra'
    title = 'Comprar' if buy else 'Alquilar'
    if buy:
        intro = ('Para compradores', 'Contanos qué querés comprar', 'Activá tu búsqueda y te mandamos por WhatsApp solo las propiedades que encajan.')
        form = f'''
{pills("Tipo de inmueble", "tipo", ["Casa", "Departamento", "Dúplex", "Terreno", "Local"], ["Casa"])}
{zona_mapa("Barrio o ciudad: Villa Morra, Luque…")}
<div class="row-2">{field("Presupuesto máximo", "presupuesto", "180.000", "wallet", typ="text", extra=' inputmode="numeric" data-money autocomplete="off"')}{select("Moneda", "moneda", ["USD", "Gs."], "wallet")}</div>
{by_tipo(VIVIENDA, pills("Dormitorios", "dormitorios", ["1", "2", "3", "4+"], ["3"], equal=True))}
{by_tipo("Local", negocio("¿Para qué tipo de negocio?"), "stack stack--s")}
{by_tipo("Terreno Local", field("Superficie mínima (m²)", "superficie_min", "360", "ruler", extra=' inputmode="numeric"'))}
{by_tipo(VIVIENDA, pills("Me importa", "extras", ["Cochera", "Patio", "Piscina", "Quincho", "Seguridad 24 h"], ["Cochera"], multi=True))}
{by_tipo("Terreno", pills("Me importa", "extras", ["Esquina", "Agua y luz", "Calle asfaltada", "Título al día"], ["Título al día"], multi=True))}
{by_tipo("Local", pills("Me importa", "extras", ["Vidriera a la calle", "Estacionamiento", "Sobre avenida", "Depósito"], ["Vidriera a la calle"], multi=True))}'''
        micro = 'Te mandamos al instante por WhatsApp lo que encaja. Lo editás o pausás cuando quieras.'
        res_t, res_d = 'Ya hay propiedades que encajan', 'Mirá algunas ahora. Las nuevas te llegan a WhatsApp.'
        cards = prop_card('USD 175.000', 'Casa 3 dormitorios con patio', 'Villa Morra · 3 dorm · 2 baños · 220 m²') + \
            prop_card('USD 168.000', 'Dúplex a estrenar', 'Carmelitas · 3 dorm · 3 baños · 180 m²') + \
            prop_card('USD 179.000', 'Casa con piscina', 'Mburucuyá · 3 dorm · 2 baños · 240 m²')
        ben_t, bens = 'Comprar con Inmoclic', ['Solo inmuebles que cumplen tus requisitos', 'Sin buscar entre cientos de avisos', 'Contacto directo con quien vende']
    else:
        intro = ('Para inquilinos', 'Encontrá dónde vivir, antes que nadie', 'Decinos qué necesitás y te avisamos al instante cuando aparece algo que encaja.')
        form = f'''
{pills("Tipo de inmueble", "tipo", ["Departamento", "Casa", "Dúplex", "Local"], ["Departamento"])}
{zona_mapa("Barrio o ciudad: Recoleta, Las Mercedes…")}
{field("Alquiler mensual máximo (Gs.)", "presupuesto", "5.000.000", "wallet", extra=' inputmode="numeric" data-money autocomplete="off"')}
{by_tipo(VIVIENDA, pills("Dormitorios", "dormitorios", ["1", "2", "3", "4+"], ["2"], equal=True))}
{by_tipo("Local", negocio("¿Para qué tipo de negocio?") + field("Superficie mínima (m²)", "superficie_min", "80", "ruler", extra=' inputmode="numeric"'), "stack stack--s")}
{field("¿Desde cuándo?", "desde", "", "calendar", typ="date", extra=" data-date")}
{by_tipo(VIVIENDA, pills("Necesito", "extras", ["Amoblado", "Acepta mascotas", "Cochera", "Quincho"], ["Acepta mascotas"], multi=True))}
{by_tipo("Local", pills("Necesito", "extras", ["Vidriera a la calle", "Estacionamiento", "Sobre avenida"], ["Vidriera a la calle"], multi=True))}'''
        micro = 'Te avisamos al instante por WhatsApp para que llegues primero.'
        res_t, res_d = 'Disponibles ahora', 'Avisos confirmados por el anunciante en los últimos 30 días.'
        cards = prop_card('Gs. 4.500.000 / mes', 'Departamento 2 dormitorios', 'Recoleta · 2 dorm · 1 baño · 75 m²') + \
            prop_card('Gs. 4.800.000 / mes', 'Departamento con balcón', 'Las Mercedes · 2 dorm · 2 baños · 82 m²') + \
            prop_card('Gs. 3.900.000 / mes', 'Dúplex con patio', 'Sajonia · 2 dorm · 2 baños · 90 m²')
        ben_t, bens = 'Alquilar con Inmoclic', ['Propiedades actualizadas y confiables', 'Opciones según tu presupuesto', 'Contacto rápido con propietarios o agentes']
    body = header(title) + tabs(title) + f'''
<main>
<section class="section--brand-soft page-head">
  <div class="wrap wrap--narrow">
    <span class="chip">{intro[0]}</span>
    <h1 class="h1">{intro[1]}</h1>
    <p class="lead">{intro[2]}</p>
    <form class="card form" style="width:100%" data-next="activar-alertas.html?origen={kind}" data-store="busqueda" data-store-reset novalidate>
      {progress("Paso 1 de 2 · Tu búsqueda", 50)}
      <input type="hidden" name="operacion" value="{'comprar' if buy else 'alquilar'}">
      <input type="hidden" name="origen" value="{kind}">
      {form}
      <button class="btn btn--primary btn--block" type="submit">Activar mi búsqueda</button>
      <div class="free-badge" role="note"><span class="free-badge__tag">{icon("check", "icon icon--s")}100% gratis</span><p>{micro}</p></div>
    </form>
  </div>
</section>
<section class="section" aria-labelledby="resultados">
  <div class="wrap stack">
    <h2 id="resultados" class="h3" style="font-size:22px">{res_t}</h2>
    <p class="muted">{res_d}</p>
    <div class="results">{cards}</div>
    <a class="btn btn--secondary btn--block" href="#ver-todas" style="max-width:420px">Ver todas</a>
  </div>
</section>
<section class="section section--soft" style="padding-block:32px">
  <div class="wrap stack stack--s"><h2 class="h3">{ben_t}</h2>{benefits(bens)}</div>
</section>
</main>''' + footer()
    return page(f'{title} · Inmoclic', intro[2], body)


def activar():
    body = header() + f'''
<main>
<section class="section--brand-soft page-head">
  <div class="wrap wrap--narrow">
    <a class="back" href="comprar.html" data-back>{icon("arrow")}Volver a mi búsqueda</a>
    <h1 class="h1">Último paso: ¿a qué WhatsApp te avisamos?</h1>
    <form class="card form" style="width:100%" data-next="gracias-busqueda-{{origen}}.html" data-store="contacto" data-api="busqueda">
      {progress("Paso 2 de 2 · Tus alertas", 100)}
      <div class="summary"><div class="summary__head"><span>Tu búsqueda</span><a href="comprar.html" data-back>Editar</a></div>
        <div class="chips" data-summary="busqueda">{chips(["Comprar", "Casa", "Villa Morra, Carmelitas", "Hasta USD 180.000", "3 dorm.", "Cochera"])}</div></div>
      {field("Tu WhatsApp", "whatsapp", "+595 981 000 000", "chat", typ="tel", required=True, extra=' autocomplete="tel"')}
      {field("Tu nombre", "nombre", "Nombre", "user", extra=' autocomplete="given-name"')}
      <fieldset><legend>¿Cada cuánto te avisamos?</legend>
        {radio_card("frecuencia", "instante", "Al instante", "Apenas aparece algo que encaja", checked=True)}
        {radio_card("frecuencia", "diario", "Resumen diario", "Un mensaje por día a las 19:00")}
      </fieldset>
      <label class="check"><input type="checkbox" name="consentimiento" required checked><span>Acepto recibir mensajes de Inmoclic por WhatsApp. Puedo darme de baja cuando quiera.</span></label>
      <button class="btn btn--primary btn--block" type="submit">Activar alertas</button>
    </form>
    <p class="small">No compartimos tu número con anunciantes hasta que vos decidas contactarlos.</p>
  </div>
</section>
</main>''' + footer()
    return page('Activar alertas · Inmoclic', 'Dejá tu WhatsApp y recibí las propiedades que encajan con tu búsqueda.', body)


def publicar():
    body = header('Publicar') + tabs('Publicar') + f'''
<main>
<section class="section--brand-soft page-head">
  <div class="wrap wrap--narrow">
    <span class="chip">Para vendedores y propietarios</span>
    <h1 class="h1">Publicá tu inmueble y llegá a quien ya lo busca</h1>
    <p class="lead">Mostramos tu propiedad a compradores e inquilinos cuya búsqueda encaja con ella.</p>
    <form class="card form" style="width:100%" data-next="publicar-inmueble.html?operacion={{operacion}}" data-store="publicacion" data-store-reset>
      {progress("Paso 1 de 3 · ¿Quién sos?", 33)}
      <fieldset><legend>¿Quién sos?</legend>
        {radio_card("perfil", "particular", "Particular", "Vendo o alquilo mi propiedad", "user", True)}
        {radio_card("perfil", "inmobiliaria", "Inmobiliaria", "Gestiono varios inmuebles", "briefcase")}
        {radio_card("perfil", "desarrolladora", "Desarrolladora", "Publico proyectos y unidades", "crane")}
      </fieldset>
      {pills("¿Qué querés hacer?", "operacion", [("venta", "Vender"), ("alquiler", "Alquilar")], ["venta"], equal=True)}
      {field("¿Dónde está el inmueble?", "zona", "Barrio o ciudad", "pin", required=True)}
      <button class="btn btn--primary btn--block" type="submit">Continuar</button>
      <p class="small center" data-perfil="particular">Publicar es gratis para particulares (hasta 2 avisos).</p>
    </form>
  </div>
</section>
<section class="section">
  <div class="wrap wrap--narrow stack stack--l"><h2 class="h3" style="font-size:22px">Así funciona</h2>
  {steps([("Publicá en minutos", "Fotos, precio y ubicación. Te ayudamos a que el aviso destaque."),
          ("Te mostramos a quien encaja", "Tu inmueble llega a buscadores cuyos criterios coinciden con él."),
          ("Recibí consultas y medí", "Visitas y consultas de tu aviso en tu panel, cada semana.")])}</div>
</section>
<section class="section section--dark plans" style="padding-block:40px">
  <div class="wrap wrap--narrow stack"><h2 class="h3">¿Sos inmobiliaria o desarrolladora?</h2>
  <p>Cuenta de empresa, carga de varios inmuebles, avisos destacados y métricas de consultas.</p>
  <a class="btn btn--primary btn--block" href="#planes" style="max-width:420px">Ver planes para empresas</a></div>
</section>
</main>''' + footer()
    return page('Publicar · Inmoclic', 'Publicá tu inmueble en venta o alquiler y llegá a compradores e inquilinos que ya lo buscan.', body)


def publicar_inmueble():
    body = header('Publicar') + f'''
<main>
<section class="section--brand-soft page-head">
  <div class="wrap wrap--narrow">
    <a class="back" href="publicar.html" data-back>{icon("arrow")}Volver</a>
    {progress("Paso 2 de 3 · Tu inmueble", 66)}
    <h1 class="h1">Contanos cómo es tu inmueble</h1>
    <p class="lead">Con estos datos lo cruzamos con lo que buscan compradores e inquilinos.</p>
    <form class="card form" style="width:100%" data-next="publicar-contacto.html?operacion={{operacion}}" data-store="publicacion">
      {pills("Operación", "operacion", [("venta", "Venta"), ("alquiler", "Alquiler")], ["venta"], equal=True, extra_attr=" data-toggle-op")}
      {pills("Tipo de inmueble", "tipo", ["Casa", "Departamento", "Dúplex", "Terreno", "Local"], ["Casa"])}
      {field("Dirección o barrio", "zona", "Villa Morra, Asunción", "pin", required=True)}
      <div data-only="venta" class="row-2">{field("Precio de venta", "precio", "175.000", "wallet", required=True, extra=' inputmode="numeric" data-money autocomplete="off"')}{select("Moneda", "moneda", ["USD", "Gs."], "wallet")}</div>
      <div data-only="alquiler" class="row-2" hidden>{field("Alquiler mensual (Gs.)", "alquiler", "4.500.000", "wallet", required=True, extra=' inputmode="numeric" data-money autocomplete="off"')}{field("Expensas (Gs.)", "expensas", "600.000", "wallet", extra=' inputmode="numeric" data-money autocomplete="off"')}</div>
      {by_tipo("Local", negocio("¿A qué negocio se puede destinar?"), "stack stack--s")}
      {by_tipo(VIVIENDA, pills("Dormitorios", "dormitorios", ["1", "2", "3", "4+"], ["3"], equal=True))}
      {by_tipo(VIVIENDA + " Local", pills("Baños", "banos", ["1", "2", "3", "4+"], ["2"], equal=True))}
      <div class="row-2">{by_tipo(VIVIENDA + " Local", field("Construidos (m²)", "superficie", "220", "ruler", extra=' inputmode="numeric"'))}
        <div data-only="venta" data-tipo="Casa Dúplex">{field("Terreno (m²)", "terreno", "360", "ruler", extra=' inputmode="numeric"')}</div>
        {by_tipo("Terreno", field("Superficie del terreno (m²)", "terreno", "360", "ruler", extra=' inputmode="numeric"'))}
        {by_tipo("Terreno", field("Frente (m)", "frente", "12", "ruler", extra=' inputmode="numeric"'))}
        <div data-only="alquiler" hidden>{field("Disponible desde", "disponible", "", "calendar", typ="date", extra=" data-date")}</div></div>
      <div data-only="venta">
        {by_tipo(VIVIENDA, pills("Características", "caracteristicas", ["Cochera", "Patio", "Piscina", "Quincho", "Seguridad 24 h"], ["Cochera", "Patio"], multi=True))}
        {by_tipo("Terreno", pills("Características", "caracteristicas", ["Esquina", "Con muro", "Agua y luz", "Calle asfaltada", "Título al día"], ["Agua y luz", "Título al día"], multi=True))}
        {by_tipo("Local", pills("Características", "caracteristicas", ["Vidriera a la calle", "Estacionamiento", "Sobre avenida", "Depósito", "Aire acondicionado"], ["Vidriera a la calle"], multi=True))}
      </div>
      <div data-only="alquiler" class="stack" hidden>
        {by_tipo(VIVIENDA, pills("Condiciones", "condiciones", ["Amoblado", "Acepta mascotas", "Cochera", "Pide garantía"], ["Acepta mascotas", "Cochera"], multi=True))}
        {by_tipo("Terreno", pills("Condiciones", "condiciones", ["Con muro", "Agua y luz", "Pide garantía"], ["Agua y luz"], multi=True))}
        {by_tipo("Local", pills("Condiciones", "condiciones", ["Vidriera a la calle", "Estacionamiento", "Aire acondicionado", "Pide garantía"], ["Vidriera a la calle"], multi=True))}
        {pills("Contrato mínimo", "contrato", ["6 meses", "12 meses", "24 meses"], ["12 meses"], equal=True)}
      </div>
      <fieldset><legend>Fotos (mínimo 5, la primera es la portada)</legend>
        <div class="photos"><div class="photo" role="img" aria-label="Foto 1">{icon("home", "icon icon--l")}</div><div class="photo" role="img" aria-label="Foto 2">{icon("home", "icon icon--l")}</div>
        <label class="photo photo--add"><input type="file" accept="image/*" multiple class="sr-only"><span>+<br>Agregar</span></label></div>
      </fieldset>
      <div class="field"><label class="label" for="f-descripcion">Descripción</label><textarea id="f-descripcion" name="descripcion" placeholder="Contá lo que lo hace especial: luz, entorno, estado, reformas…"></textarea></div>
      <div class="match" aria-live="polite">{icon("target")}<div><strong><span data-match-count>14</span> <span data-match-who>compradores</span> buscan algo así</strong><span class="small">Se actualiza mientras completás los datos.</span></div></div>
      <button class="btn btn--primary btn--block" type="submit">Continuar</button>
    </form>
  </div>
</section>
</main>''' + footer()
    return page('Datos del inmueble · Inmoclic', 'Cargá los datos de tu inmueble en venta o alquiler.', body)


def publicar_contacto():
    body = header('Publicar') + f'''
<main>
<section class="section--brand-soft page-head">
  <div class="wrap wrap--narrow">
    <a class="back" href="publicar-inmueble.html" data-back>{icon("arrow")}Volver</a>
    {progress("Paso 3 de 3 · Tus datos de contacto", 100)}
    <h1 class="h1">¿A qué WhatsApp te avisamos cuando haya interesados?</h1>
    <form class="card form" style="width:100%" data-next="gracias-publicacion-{{operacion}}.html" data-store="contacto" data-api="publicacion">
      <div class="summary"><div class="summary__head"><span>Tu inmueble</span><a href="publicar-inmueble.html" data-back>Editar</a></div>
        <div class="chips" data-summary="publicacion">{chips(["Venta", "Casa", "Villa Morra", "Hasta USD 175.000", "3 dorm.", "220 m²"])}</div></div>
      {field("Tu nombre", "nombre", "Nombre y apellido", "user", required=True, extra=' autocomplete="name"')}
      {field("Tu WhatsApp", "whatsapp", "+595 981 000 000", "chat", typ="tel", required=True, extra=' autocomplete="tel"')}
      {field("Correo electrónico (opcional)", "email", "nombre@correo.com", "mail", typ="email", extra=' autocomplete="email"')}
      <fieldset><legend>¿Cuándo te avisamos?</legend>
        {radio_card("avisos", "instante", "Cada vez que alguien encaja o consulta", "Te escribimos apenas aparece un interesado", checked=True)}
        {radio_card("avisos", "semanal", "Resumen semanal", "Visitas, consultas e interesados de la semana")}
      </fieldset>
      {pills("¿Cómo preferís que te contacten?", "canal", ["WhatsApp", "Llamada", "Solo por Inmoclic"], ["WhatsApp"])}
      <label class="check"><input type="checkbox" name="consentimiento" required checked><span>Confirmo que puedo vender o alquilar este inmueble y acepto recibir mensajes de Inmoclic por WhatsApp.</span></label>
      <button class="btn btn--primary btn--block" type="submit">Publicar mi inmueble</button>
      <p class="small">Revisamos el aviso antes de publicarlo y te avisamos por WhatsApp cuando esté online.</p>
    </form>
    <figure class="chat" style="margin:0;width:100%" aria-label="Ejemplo del mensaje que recibe el anunciante">
      <p class="small" style="font-weight:800">Así te va a llegar</p>
      <div class="chat__bubble"><p style="font-weight:600">¡Hay 3 personas buscando algo como tu casa en Villa Morra! Una ya quiere coordinar una visita.</p>
      <p class="small">Tu propiedad tuvo 48 visitas esta semana.</p>
      <span class="chat__link">Ver interesados {icon("arrow", "icon icon--s")}</span></div>
    </figure>
  </div>
</section>
</main>''' + footer()
    return page('Contacto del anunciante · Inmoclic', 'Dejá tu WhatsApp para recibir avisos cuando haya interesados en tu inmueble.', body)


THANKS = {
    'gracias-busqueda-compra': dict(
        conv='busqueda_compra_activada', title='Búsqueda activada', chip='Búsqueda activada', h1='¡Listo! Tu búsqueda está activa',
        sub='Te vamos a escribir al <strong data-phone>+595 981 000 000</strong> apenas aparezca una propiedad que encaje con lo que buscás.',
        sum_t='Tu búsqueda', sum_k='busqueda', sum=['Comprar', 'Casa', 'Villa Morra, Carmelitas', 'Hasta USD 180.000', '3 dorm.'],
        steps=[('Ahora mismo', 'Tu búsqueda quedó guardada y ya la estamos cruzando con los avisos publicados.'), ('Todos los días', 'Comparamos cada aviso nuevo con tu búsqueda.'),
               ('Cuando algo encaja', 'Te mandamos la propiedad con fotos, precio y ubicación.'), ('Si te interesa', 'Hablás directo con quien vende y coordinás la visita.')],
        tip='Si después de unos días no te llega nada, ampliá la zona o el presupuesto desde "Editar mi búsqueda".',
        primary=('Ver propiedades que ya encajan', 'mi-cuenta-coincidencias.html'), secondary=('Editar mi búsqueda', 'comprar.html')),
    'gracias-busqueda-alquiler': dict(
        conv='busqueda_alquiler_activada', title='Búsqueda activada', chip='Búsqueda activada', h1='¡Listo! Ya estás primero en la fila',
        sub='Te avisamos al <strong data-phone>+595 981 000 000</strong> en el momento en que se publique un alquiler que encaje.',
        sum_t='Tu búsqueda', sum_k='busqueda', sum=['Alquilar', 'Departamento', 'Recoleta, Las Mercedes', 'Hasta Gs. 5.000.000', '2 dorm.', 'Acepta mascotas'],
        steps=[('Ahora mismo', 'Tu búsqueda quedó guardada y ya la estamos cruzando con los avisos publicados.'), ('Al instante', 'Cada alquiler nuevo que encaja te llega apenas se publica.'),
               ('Respondé rápido', 'Los buenos alquileres vuelan: escribí al propietario desde el mismo mensaje.'), ('Visitá y decidí', 'Coordinás la visita directo con el propietario o la inmobiliaria.')],
        tip='Tené a mano tus documentos y garantía. Quien responde primero suele quedarse con el alquiler.',
        primary=('Ver alquileres disponibles', 'alquilar.html#resultados'), secondary=('Editar mi búsqueda', 'alquilar.html')),
    'gracias-publicacion-venta': dict(
        conv='publicacion_venta_enviada', title='Inmueble recibido', chip='Inmueble recibido', h1='¡Recibimos tu inmueble!',
        sub='Lo revisamos y te avisamos por WhatsApp al <strong data-phone>+595 981 000 000</strong> cuando esté publicado.',
        sum_t='Tu inmueble', sum_k='publicacion', sum=['Venta', 'Casa', 'Villa Morra', 'Hasta USD 175.000', '3 dorm.', '220 m²'],
        steps=[('Revisión', 'Revisamos fotos y datos para que el aviso sea confiable (menos de 24 horas).'), ('Publicación', 'Te avisamos por WhatsApp cuando el aviso está online.'),
               ('Coincidencias', 'Se lo mostramos a los compradores cuya búsqueda encaja con tu inmueble.'), ('Interesados', 'Te escribimos cada vez que alguien encaja o consulta, y cada semana te mandamos visitas y consultas.')],
        tip='Los avisos con 10 fotos o más y buena luz reciben más consultas.',
        primary=('Ir a mi panel', 'panel-inmuebles.html'), secondary=('Publicar otro inmueble', 'publicar.html')),
    'gracias-publicacion-alquiler': dict(
        conv='publicacion_alquiler_enviada', title='Inmueble recibido', chip='Inmueble recibido', h1='¡Recibimos tu inmueble en alquiler!',
        sub='Lo revisamos y te avisamos por WhatsApp al <strong data-phone>+595 981 000 000</strong> cuando esté publicado.',
        sum_t='Tu inmueble', sum_k='publicacion', sum=['Alquiler', 'Departamento', 'Recoleta', 'Gs. 4.500.000 / mes', '2 dorm.', 'Disponible enero 2027'],
        steps=[('Revisión', 'Revisamos fotos y datos para que el aviso sea confiable (menos de 24 horas).'), ('Publicación', 'Te avisamos por WhatsApp cuando el aviso está online.'),
               ('Coincidencias', 'Se lo mostramos al instante a los inquilinos cuya búsqueda encaja.'), ('Interesados', 'Te escribimos con cada interesado. Cada 30 días te pedimos confirmar que sigue disponible.')],
        tip='Indicá los requisitos (garantía, documentos) en la descripción para recibir solo consultas que cumplen.',
        primary=('Ir a mi panel', 'panel-inmuebles.html'), secondary=('Publicar otro inmueble', 'publicar.html')),
}


def thanks(slug):
    d = THANKS[slug]
    body = header() + f'''
<main>
<section class="thanks-hero">
  <div class="wrap wrap--narrow">
    <span class="success">{icon("check")}</span>
    <span class="chip">{d["chip"]}</span>
    <h1 class="h1">{d["h1"]}</h1>
    <p class="lead">{d["sub"]}</p>
    <p class="chip" data-coincidencias hidden></p>
    <div class="summary"><div class="summary__head"><span>{d["sum_t"]}</span></div><div class="chips" data-summary="{d["sum_k"]}">{chips(d["sum"])}</div></div>
    <div class="wa-box"><span class="icon-box icon-box--brand">{icon("chat")}</span><div><strong>Agendá a Inmoclic</strong><small>Los avisos te llegan por WhatsApp a este número.</small></div></div>
  </div>
</section>
<section class="section" style="padding-block:32px 28px" aria-labelledby="ahora">
  <div class="wrap wrap--narrow stack stack--l">
    <h2 id="ahora" class="h3" style="font-size:22px">¿Qué pasa ahora?</h2>
    {steps(d["steps"])}
    <p class="tip">{icon("eye")}<span>{d["tip"]}</span></p>
  </div>
</section>
<section style="padding-bottom:32px"><div class="wrap wrap--narrow btn-row">
  <a class="btn btn--primary btn--block" href="{d["primary"][1]}">{d["primary"][0]}</a>
  <a class="btn btn--secondary btn--block" href="{d["secondary"][1]}">{d["secondary"][0]}</a>
  <a class="btn btn--text btn--block" href="index.html">Volver al inicio</a>
</div></section>
</main>''' + footer()
    return page(f'{d["title"]} · Inmoclic', d['h1'], body, conversion=d['conv'])


# ======================= ÁREA PRIVADA =======================
# Una cuenta, dos modos: buscador (/mi-cuenta) y anunciante (/panel).
# Móvil: barra inferior fija. Escritorio (>=1024px): menú lateral + lista y detalle.
NAV_B = [('mi-cuenta-busquedas.html', 'Búsquedas', 'search'), ('mi-cuenta-solicitudes.html', 'Solicitudes', 'chat'),
         ('mi-cuenta-avisos.html', 'Avisos', 'bell'), ('#cuenta', 'Cuenta', 'user')]
NAV_A = [('panel-inmuebles.html', 'Inmuebles', 'home'), ('panel-solicitudes.html', 'Solicitudes', 'chat'),
         ('panel-avisos.html', 'Avisos', 'bell'), ('panel-equipo.html', 'Equipo', 'users')]


def estado(tone, text):
    return f'<span class="estado estado--{tone}">{text}</span>'


def app_bar(avisos_href, unread):
    count = f'<span class="bell__count">{unread}</span>' if unread else ''
    label = f'Avisos, {unread} sin leer' if unread else 'Avisos'
    return f'''<header class="app-bar"><div class="app-bar__in">
  {logo("logo--header")}
  <div class="app-bar__actions">
    <a class="bell" href="{avisos_href}" aria-label="{label}">{icon("bell")}{count}</a>
    <a class="avatar" href="#cuenta" aria-label="Mi cuenta: Ana G.">AG</a>
  </div>
</div></header>'''


def mode(which):
    b = ' aria-current="page"' if which == 'b' else ''
    a = ' aria-current="page"' if which == 'a' else ''
    return f'<nav class="mode" aria-label="Modo"><a href="mi-cuenta-busquedas.html"{b}>Busco inmueble</a><a href="panel-inmuebles.html"{a}>Publico inmuebles</a></nav>'


def app_page(title, desc, role, active, main, detail=False):
    items = NAV_B if role == 'b' else NAV_A
    nav = ''.join(
        f'<a class="app-nav__item" href="{h}"{" aria-current=\"page\"" if t == active else ""}><span class="app-nav__icon">{icon(i)}</span><span>{t}</span></a>'
        for h, t, i in items)
    avisos = 'mi-cuenta-avisos.html' if role == 'b' else 'panel-avisos.html'
    body = app_bar(avisos, '3' if role == 'b' else '2') + f'''
<div class="app{" app--detail" if detail else ""}">
  <nav class="app-nav" aria-label="{"Mi cuenta" if role == "b" else "Panel del anunciante"}">{nav}</nav>
  <main class="app-main" id="contenido">
{main}
  </main>
</div>'''
    return page(f'{title} · Inmoclic', desc, body)


def head(h1, sub=''):
    s = f'<p class="page-sub">{sub}</p>' if sub else ''
    return f'<div class="page-title"><h1>{h1}</h1>{s}</div>'


def back_link(href, text):
    return f'<a class="back" href="{href}">{icon("arrow")}{text}</a>'


def tip_box(text, ic='eye'):
    return f'<p class="tip tip--white">{icon(ic)}<span>{text}</span></p>'


def filters(name, options):
    items = ''.join(
        f'<label class="pill"><input type="radio" name="{name}" value="{v}"{" checked" if i == 0 else ""}><span>{t}</span></label>'
        for i, (v, t) in enumerate(options))
    return f'<div class="pills" role="radiogroup" aria-label="Filtrar" data-filter>{items}</div>'


def search_card(href, tone, est, freq, title, criteria, count, new):
    nuevas = estado('verde', f'{new} nuevas') if new else ''
    return f'''<a class="list-card" href="{href}">
  <span class="list-card__top">{estado(tone, est)}<span class="small">{freq}</span></span>
  <strong class="list-card__title">{title}</strong>
  <span class="small">{criteria}</span>
  <span class="list-card__foot"><span><strong>{count}</strong> {nuevas}</span>{icon("arrow", "icon icon--s")}</span>
</a>'''


def match_row(href, score, price, title, detail, tags, selected=False):
    sel = ' aria-current="true"' if selected else ''
    return f'''<a class="match-row" href="{href}" data-tags="{tags}"{sel}>
  <span class="thumb thumb--l">{icon("home")}</span>
  <span class="match-row__text">{estado("verde", score)}<strong class="match-row__price">{price}</strong><span class="match-row__title">{title}</span><span class="small">{detail}</span></span>
</a>'''


def why_list():
    return f'''<div class="box stack stack--s"><h2 class="h4">Por qué encaja</h2>
  {benefits(["Precio dentro de tu presupuesto", "Está en Villa Morra, una de tus zonas", "Tiene cochera, que marcaste como indispensable"])}
  <p class="nope">{icon("x", "icon icon--s")}No tiene piscina (la marcaste como deseable)</p></div>'''


def request_row(href, ini, name, when, summary, tone, est, tags, selected=False):
    sel = ' aria-current="true"' if selected else ''
    return f'''<a class="req-row" href="{href}" data-tags="{tags}"{sel}>
  <span class="avatar avatar--soft" aria-hidden="true">{ini}</span>
  <span class="req-row__text"><span class="req-row__top"><strong>{name}</strong><span class="small">{when}</span></span>
  <span class="small">{summary}</span>{estado(tone, est)}</span>
</a>'''


def kv(rows):
    return '<dl class="kv">' + ''.join(f'<div><dt>{k}</dt><dd>{v}</dd></div>' for k, v in rows) + '</dl>'


SEARCH_KV = [('Operación', 'Compra'), ('Presupuesto', 'Hasta USD 180.000'), ('Zonas', 'Lambaré, Asunción'),
             ('Dormitorios', '3 o más'), ('Mudanza', 'Marzo 2027')]


def request_detail(in_aside=False):
    hx = 'h2' if in_aside else 'h1'
    return f'''<div class="who"><span class="avatar avatar--soft avatar--l" aria-hidden="true">LM</span>
  <div><{hx} class="who__name">Laura M.</{hx}><p class="small">Quiere ver: Casa 3 dormitorios en Lambaré</p></div></div>
{estado("ambar", "Vence en 5 días")}
<section class="box stack stack--s" aria-label="Su búsqueda"><h2 class="h4">Su búsqueda</h2>{kv(SEARCH_KV + ([] if in_aside else [("Busca hace", "3 semanas")]))}</section>
<section class="stack stack--s" aria-label="Su mensaje"><h2 class="h4">Su mensaje</h2>
  <p class="bubble">Hola, ¿se puede visitar el sábado a la mañana? Tengo el crédito pre-aprobado.<small>hace 2 h</small></p></section>
{tip_box("Si aceptás, le compartimos tu WhatsApp a Laura y te mandamos el suyo para coordinar la visita.", "chat")}
<div class="btn-row">
  <a class="btn btn--primary btn--block" href="panel-solicitudes.html?aceptada=1">Aceptar y compartir WhatsApp</a>
  <a class="btn btn--secondary btn--block" href="panel-solicitudes.html?rechazada=1">Ya no está disponible</a>
  <a class="btn btn--text btn--block" href="#responder">Responder con un mensaje</a>
</div>'''


def ingresar():
    body = header(cta=False) + f'''
<main class="auth">
  <div class="auth__card">
    <span class="icon-box icon-box--round">{icon("chat")}</span>
    <h1 class="h1">Entrá a tu cuenta</h1>
    <p class="lead">Te mandamos un código por WhatsApp. Sin contraseñas.</p>
    <form class="form" data-next="ingresar-codigo.html" data-store="contacto" data-api="codigo">
      {field("Tu número de WhatsApp", "whatsapp", "+595 981 000 000", "chat", typ="tel", required=True, extra=' autocomplete="tel" inputmode="tel"')}
      <button class="btn btn--primary btn--block" type="submit">Enviarme el código</button>
    </form>
    <p class="note">{icon("shield", "icon icon--s")}Usamos tu número solo para avisarte. Nunca lo mostramos en un anuncio.</p>
    <hr class="divider">
    <p class="auth__new">¿Todavía no usás Inmoclic? Tu cuenta se crea sola al activar una búsqueda o al publicar.</p>
    <div class="btn-pair"><a class="btn btn--secondary btn--m" href="comprar.html">Buscar inmueble</a><a class="btn btn--secondary btn--m" href="publicar.html">Publicar</a></div>
  </div>
</main>'''
    return page('Ingresar · Inmoclic', 'Entrá a tu cuenta de Inmoclic con un código por WhatsApp.', body)


def ingresar_codigo():
    boxes = ''.join(
        f'<input class="code__digit" name="d{i}" type="text" inputmode="numeric" pattern="[0-9]" maxlength="1" required aria-label="Dígito {i} de 6"{" autocomplete=\"one-time-code\"" if i == 1 else ""}>'
        for i in range(1, 7))
    body = header(cta=False) + f'''
<main class="auth">
  <div class="auth__card">
    {back_link("ingresar.html", "Cambiar número")}
    <h1 class="h1">Ingresá el código</h1>
    <p class="lead">Te lo mandamos por WhatsApp al <strong data-phone>+595 981 000 000</strong>. Vence en 10 minutos.</p>
    <form class="form" data-next="mi-cuenta-busquedas.html" data-api="verificar">
      <fieldset><legend class="sr-only">Código de 6 dígitos</legend><div class="code" data-code>{boxes}</div></fieldset>
      <button class="btn btn--primary btn--block" type="submit">Entrar</button>
    </form>
    <button class="resend" type="button" data-countdown="45" disabled>{icon("clock", "icon icon--s")}<span>Reenviar el código en <span data-countdown-text>0:45</span></span></button>
    {tip_box("Si tu número cambió, escribinos desde la página de ayuda y recuperamos la cuenta con tu correo.", "shield")}
  </div>
</main>'''
    return page('Código de ingreso · Inmoclic', 'Ingresá el código de 6 dígitos que te mandamos por WhatsApp.', body)


def mc_busquedas():
    main = f'''{mode("b")}
{head("Mis búsquedas", "Te avisamos por WhatsApp cuando aparece algo que encaja.")}
<div class="card-grid">
{search_card("mi-cuenta-coincidencias.html", "verde", "Activa", "Avisos al momento", "Departamento en Villa Morra", "Compra · Hasta USD 180.000 · 2+ dorm. · Villa Morra, Carmelitas", "8 coincidencias", 3)}
{search_card("mi-cuenta-coincidencias.html", "gris", "Pausada", "Resumen diario, 9:00", "Casa para alquilar en Luque", "Alquiler · Hasta Gs. 4.500.000 / mes · 3+ dorm. · Luque, Areguá", "2 coincidencias", 0)}
</div>
<a class="btn btn--secondary btn--block btn--fit" href="comprar.html">{icon("plus", "icon icon--s")}Crear otra búsqueda</a>'''
    return app_page('Mis búsquedas', 'Tus búsquedas activas y lo que encontramos para vos.', 'b', 'Búsquedas', main)


def mc_coincidencias():
    rows = (match_row("mi-cuenta-inmueble.html", "94% encaja", "USD 165.000", "Departamento 2 dormitorios", "Villa Morra · 2 dorm · 2 baños · 95 m²", "nuevas todas", True)
            + match_row("mi-cuenta-inmueble.html", "88% encaja", "USD 172.000", "Departamento con balcón", "Carmelitas · 2 dorm · 2 baños · 102 m²", "nuevas todas interes")
            + match_row("mi-cuenta-inmueble.html", "81% encaja", "USD 158.000", "Dúplex a estrenar", "Villa Morra · 3 dorm · 2 baños · 120 m²", "nuevas todas")
            + match_row("mi-cuenta-inmueble.html", "76% encaja", "USD 179.000", "Departamento con amenities", "Villa Morra · 2 dorm · 1 baño · 88 m²", "todas"))
    main = f'''{back_link("mi-cuenta-busquedas.html", "Mis búsquedas")}
<div class="page-title"><h1>Departamento en Villa Morra</h1>
  <div class="chips">{chips(["Compra", "Villa Morra", "Carmelitas", "Hasta USD 180.000", "2+ dorm.", "Cochera"])}</div></div>
<div class="toolbar">{filters("ver", [("nuevas", "Nuevas · 3"), ("todas", "Todas · 4"), ("interes", "Me interesan · 1")])}
  <span class="toolbar__links"><a class="btn btn--text btn--m" href="comprar.html">Editar búsqueda</a><a class="btn btn--text btn--m" href="#pausar">Pausar avisos</a></span></div>
<div class="split">
  <div class="stack">
    <div class="match-list" data-filter-list>{rows}</div>
    {tip_box("¿Pocas opciones? Si sumás Las Mercedes a tu búsqueda, aparecen más inmuebles en tu presupuesto.", "target")}
  </div>
  <aside class="split__aside box box--flush" aria-label="Inmueble seleccionado">
    <div class="gallery gallery--s">{icon("home", "icon icon--xl")}</div>
    <div class="stack stack--s split__body">
      {estado("verde", "94% encaja con tu búsqueda")}
      <p class="price-l">USD 165.000</p>
      <h2 class="h4">Departamento 2 dormitorios en Villa Morra</h2>
      {benefits(["Precio dentro de tu presupuesto", "Está en Villa Morra, una de tus zonas", "Tiene cochera, que marcaste como indispensable"])}
      <div class="btn-pair btn-pair--grow"><a class="btn btn--primary" href="mi-cuenta-solicitudes.html?nueva=1">Me interesa</a><a class="btn btn--secondary" href="#descartar">Descartar</a></div>
      <p class="small">Tu número se comparte solo si el anunciante acepta.</p>
      <a class="btn btn--text btn--m" href="mi-cuenta-inmueble.html">Ver ficha completa</a>
    </div>
  </aside>
</div>'''
    return app_page('Coincidencias', 'Inmuebles que encajan con tu búsqueda, ordenados por puntaje.', 'b', 'Búsquedas', main)


def mc_inmueble():
    main = f'''<div class="ficha">
  <div class="gallery">{icon("home", "icon icon--xl")}
    <a class="gallery__back" href="mi-cuenta-coincidencias.html" data-back aria-label="Volver">{icon("arrow")}</a>
    <span class="gallery__count">{icon("camera", "icon icon--s")}1 / 12</span></div>
  <div class="ficha__body stack">
    {estado("verde", "94% encaja con tu búsqueda")}
    <p class="price-xl">USD 165.000</p>
    <h1 class="h3">Departamento 2 dormitorios en Villa Morra</h1>
    <div class="chips">{chips(["2 dormitorios", "2 baños", "95 m²", "Cochera", "Piso 6"])}</div>
    {why_list()}
    <section class="stack stack--s"><h2 class="h4">Descripción</h2><p>Luminoso, con balcón al frente y cocina integrada. Edificio con seguridad 24 h y quincho en la terraza. A dos cuadras de Mariscal López.</p></section>
    <section class="stack stack--s"><h2 class="h4">Ubicación aproximada</h2><div class="map" role="img" aria-label="Mapa con un círculo de unos 300 metros en Villa Morra"><span></span></div>
      <p class="small">Villa Morra · la dirección exacta se comparte cuando el anunciante acepta.</p></section>
    <div class="publisher"><span class="thumb thumb--s">{icon("building")}</span><div><strong>Inmobiliaria Horizonte</strong><p class="small">Cuenta verificada · responde en 1 día</p></div>{icon("shield")}</div>
  </div>
  <div class="action-bar">
    <div class="btn-pair btn-pair--grow"><a class="btn btn--primary" href="mi-cuenta-solicitudes.html?nueva=1">{icon("heart", "icon icon--s")}Me interesa</a><a class="btn btn--secondary" href="mi-cuenta-coincidencias.html">Descartar</a></div>
    <p class="small center">Tu número se comparte solo si el anunciante acepta.</p>
  </div>
</div>'''
    return app_page('Departamento 2 dormitorios en Villa Morra', 'Ficha del inmueble que encaja con tu búsqueda.', 'b', 'Búsquedas', main, detail=True)


def sent_card(tone, est, when, title, msg, wa=False):
    btn = '<a class="btn btn--primary btn--m btn--block" href="https://wa.me/595981000000" rel="noopener">Escribir por WhatsApp</a>' if wa else ''
    return f'''<article class="list-card list-card--static"><span class="list-card__top">{estado(tone, est)}<span class="small">{when}</span></span>
  <strong class="list-card__title">{title}</strong><p class="small">{msg}</p>{btn}</article>'''


def mc_solicitudes():
    main = f'''<p class="toast" data-toast="nueva" hidden role="status">{icon("check", "icon icon--s")}Enviamos tu solicitud. Te avisamos por WhatsApp cuando el anunciante responda.</p>
{head("Mis solicitudes", 'Los inmuebles donde tocaste "Me interesa" y qué respondió cada anunciante.')}
<div class="card-grid">
{sent_card("verde", "Aceptada", "Hoy, 10:40", "Departamento 2 dormitorios · Villa Morra", "Inmobiliaria Horizonte aceptó tu solicitud. Ya pueden hablar por WhatsApp.", True)}
{sent_card("gris", "Vista", "Ayer", "Departamento con balcón · Carmelitas", "El anunciante la vio. Tiene hasta el 6 de diciembre para responder.")}
{sent_card("ambar", "Enviada", "Ayer", "Dúplex a estrenar · Villa Morra", "Le avisamos al anunciante por WhatsApp. Te contamos apenas responda.")}
{sent_card("rojo", "No disponible", "12 nov", "Departamento 1 dormitorio · Recoleta", "El anunciante indicó que ya no está disponible. Seguimos buscando por vos.")}
</div>'''
    return app_page('Mis solicitudes', 'El estado de cada inmueble donde tocaste Me interesa.', 'b', 'Solicitudes', main)


def avisos_page(role):
    if role == 'b':
        items = [('home', '3 inmuebles nuevos encajan con "Departamento en Villa Morra"', 'Hoy, 9:00 · WhatsApp leído', 'mi-cuenta-coincidencias.html'),
                 ('check', 'Inmobiliaria Horizonte aceptó tu solicitud', 'Hoy, 10:40 · WhatsApp entregado', 'mi-cuenta-solicitudes.html'),
                 ('eye', 'El anunciante del dúplex vio tu solicitud', 'Ayer, 18:20 · Solo en Inmoclic', 'mi-cuenta-solicitudes.html'),
                 ('clock', '¿Seguís buscando casa en Luque? Tu búsqueda está pausada', 'Lunes, 9:00 · WhatsApp leído', 'mi-cuenta-busquedas.html')]
        freq = ('Frecuencia de coincidencias', [('inmediata', 'Al momento'), ('diaria', 'Diario'), ('semanal', 'Semanal')])
    else:
        items = [('chat', 'Laura M. quiere ver tu casa en Lambaré', 'Hace 2 h · WhatsApp leído', 'panel-solicitud.html'),
                 ('target', '4 buscadores nuevos encajan con tu casa en Lambaré', 'Hoy, 9:00 · Resumen diario', 'panel-demanda.html'),
                 ('clock', 'Tenés una solicitud sin responder hace 48 horas', 'Ayer, 11:00 · WhatsApp entregado', 'panel-solicitudes.html'),
                 ('check', 'Tu departamento en Recoleta está en revisión', 'Lunes · Solo en Inmoclic', 'panel-inmuebles.html')]
        freq = ('Aviso de nuevos interesados', [('inmediata', 'Al momento'), ('diaria', 'Diario'), ('semanal', 'Semanal')])
    rows = ''.join(f'<li><a class="notice" href="{h}"><span class="thumb thumb--round">{icon(i, "icon icon--s")}</span><span><strong>{t}</strong><span class="small">{d}</span></span></a></li>' for i, t, d, h in items)
    pref_pills = pills(freq[0], 'frecuencia', freq[1], ['inmediata'], equal=True)
    main = f'''{head("Avisos")}
<div class="two-col">
  <ul class="box box--list" aria-label="Avisos recientes">{rows}</ul>
  <form class="box stack" aria-labelledby="como-avisamos" onsubmit="return false">
    <h2 class="h4" id="como-avisamos">Cómo te avisamos</h2>
    <label class="switch-row"><span><strong>WhatsApp</strong><span class="small">+595 981 000 000</span></span><input class="switch" type="checkbox" name="whatsapp" checked></label>
    <label class="switch-row"><span><strong>Correo</strong><span class="small">Agregá un correo como respaldo</span></span><input class="switch" type="checkbox" name="correo"></label>
    <hr class="divider">
    {pref_pills}
    <label class="switch-row"><span><strong>Horario de silencio</strong><span class="small">No te escribimos de 21:00 a 8:00</span></span><input class="switch" type="checkbox" name="silencio" checked></label>
  </form>
</div>'''
    return app_page('Avisos', 'Tus avisos y cómo preferís recibirlos.', role, 'Avisos', main)


def panel_row(href, tone, est, title, op, visits, interested, requests):
    return f'''<a class="list-card panel-row" href="{href}">
  <span class="panel-row__top"><span class="thumb thumb--m">{icon("home")}</span>
    <span class="stack stack--xs">{estado(tone, est)}<strong class="list-card__title">{title}</strong><span class="small">{op}</span></span></span>
  <span class="metrics"><span>{icon("eye", "icon icon--s")}{visits}</span><span class="metrics__hi">{icon("target", "icon icon--s")}{interested}</span><span>{icon("chat", "icon icon--s")}{requests}</span></span>
</a>'''


def panel_inmuebles():
    main = f'''{mode("a")}
{head("Mis inmuebles", "Quién busca lo que publicaste y qué te pidieron.")}
<div class="stats">
  <a class="stat stat--hi" href="panel-demanda.html"><strong>23</strong><span>interesados activos</span></a>
  <a class="stat" href="panel-solicitudes.html"><strong>2</strong><span>solicitudes nuevas</span></a>
  <div class="stat"><strong>480</strong><span>visitas en 7 días</span></div>
</div>
<div class="card-grid">
{panel_row("panel-demanda.html", "verde", "Publicado", "Casa 3 dormitorios en Lambaré", "Venta · USD 175.000", "312 visitas", "14 interesados", "3 solicitudes")}
{panel_row("panel-inmueble-editar.html", "ambar", "En revisión", "Departamento 1 dormitorio en Recoleta", "Alquiler · Gs. 3.200.000 / mes", "—", "9 interesados", "—")}
{panel_row("panel-inmueble-editar.html", "gris", "Pausado", "Local comercial sobre Eusebio Ayala", "Alquiler · Gs. 6.500.000 / mes", "58 visitas", "2 interesados", "0 solicitudes")}
</div>
<a class="btn btn--primary btn--block btn--fit" href="publicar.html">{icon("plus", "icon icon--s")}Publicar otro inmueble</a>'''
    return app_page('Mis inmuebles', 'Tus inmuebles publicados, interesados y solicitudes.', 'a', 'Inmuebles', main)


def panel_editar():
    photos = '<div class="photo photo--cover"><span class="badge-dark">Portada</span>' + icon("home") + '</div>' + ''.join(
        f'<div class="photo{" photo--alt" if i % 2 else ""}">{icon("home")}</div>' for i in range(1, 8)) + \
        f'<label class="photo photo--add">{icon("camera")}<span>Agregar</span><input class="sr-only" type="file" accept="image/*" multiple></label>'
    main = f'''{back_link("panel-inmuebles.html", "Mis inmuebles")}
<div class="title-row"><h1 class="h3">Casa 3 dormitorios en Lambaré</h1>{estado("verde", "Publicado")}</div>
<nav class="subtabs" aria-label="Secciones del inmueble"><a href="#fotos" aria-current="page">Fotos</a><a href="#datos">Datos</a><a href="#condiciones">Condiciones</a><a href="panel-demanda.html">Demanda</a></nav>
<form class="stack" onsubmit="return false">
  <div class="title-row" id="fotos"><h2 class="h4">Fotos · 8 de 25</h2><span class="small">Arrastrá para ordenar</span></div>
  <div class="photos">{photos}</div>
  {tip_box("Recomendado: 5 fotos o más, con luz natural. La primera es la portada que ven los buscadores.", "camera")}
  <h2 class="h4" id="datos">Datos</h2>
  {pills("Tipo de inmueble", "tipo", ["Casa", "Departamento", "Dúplex", "Terreno", "Local"], ["Casa"])}
  <div class="row-2">{field("Precio", "precio", "USD 175.000", "wallet", value="USD 175.000")}{field("Zona", "zona", "Lambaré, Centro", "pin", value="Lambaré, Centro")}</div>
  {by_tipo("Local", negocio("¿A qué negocio se puede destinar?"), "stack stack--s")}
  {by_tipo(VIVIENDA, pills("Dormitorios", "dormitorios", ["1", "2", "3", "4+"], ["3"], equal=True))}
  {by_tipo(VIVIENDA + " Local", pills("Baños", "banos", ["1", "2", "3", "4+"], ["2"], equal=True))}
  <div class="row-2">{by_tipo(VIVIENDA + " Local", field("Construidos (m²)", "superficie", "220", "ruler", value="220", extra=' inputmode="numeric"'))}{field("Terreno (m²)", "terreno", "360", "ruler", value="360", extra=' inputmode="numeric"')}</div>
  <button class="btn btn--primary btn--block" type="submit">Guardar cambios</button>
  <div class="btn-pair btn-pair--grow"><button class="btn btn--secondary btn--m" type="button">Pausar</button><button class="btn btn--secondary btn--m" type="button">Marcar como vendido</button></div>
</form>'''
    return app_page('Editar inmueble', 'Fotos, datos y condiciones de tu inmueble.', 'a', 'Inmuebles', main)


def panel_demanda():
    bars = ''.join(
        f'<div class="bar"><div class="bar__label"><span>{l}</span><strong>{n}</strong></div><div class="bar__track"><span style="width:{round(n / 7 * 100)}%"></span></div></div>'
        for l, n in [('Hasta USD 160.000', 5), ('USD 160.000 a 180.000', 7), ('Más de USD 180.000', 2)])
    main = f'''{back_link("panel-inmuebles.html", "Casa 3 dormitorios en Lambaré")}
{head("¿Quién busca algo así?")}
<div class="demand-hero"><strong>14</strong><span>buscadores activos encajan con tu casa</span><small>9 dentro de tu precio · 5 buscan hasta un 10% menos</small></div>
<div class="two-col">
  <section class="box stack" aria-labelledby="presupuesto"><h2 class="h4" id="presupuesto">Presupuesto de los interesados</h2>{bars}</section>
  <section class="box stack stack--s" aria-labelledby="piden"><h2 class="h4" id="piden">Qué más piden</h2><div class="chips">{chips(["Cochera · 11", "Patio · 7", "Quincho · 5", "Piscina · 4"])}</div></section>
</div>
{tip_box("Si ajustás el precio a USD 165.000, tu casa entra en el presupuesto de 5 buscadores más.", "target")}
<p class="note">{icon("shield", "icon icon--s")}No mostramos datos personales. Ves a cada interesado recién cuando te envía una solicitud.</p>'''
    return app_page('Demanda', 'Cuántos buscadores activos encajan con tu inmueble y qué piden.', 'a', 'Inmuebles', main)


def panel_solicitudes():
    rows = (request_row("panel-solicitud.html", "LM", "Laura M.", "hace 2 h", "Casa 3 dorm. en Lambaré · Presupuesto USD 180.000 · Se muda en marzo", "ambar", "Esperando tu respuesta", "nuevas todas", True)
            + request_row("panel-solicitud.html", "JP", "Jorge P.", "hace 5 h", "Casa 3 dorm. en Lambaré · Presupuesto USD 170.000 · Crédito aprobado", "ambar", "Esperando tu respuesta", "nuevas todas")
            + request_row("panel-solicitud.html", "SR", "Sofía R.", "ayer", "Depto. en Recoleta · Gs. 3.000.000 / mes · Con garante", "verde", "Aceptada", "aceptadas todas")
            + request_row("panel-solicitud.html", "MD", "Marcos D.", "8 nov", "Local en Eusebio Ayala · Gs. 6.000.000 / mes", "gris", "Vencida", "todas"))
    main = f'''<p class="toast" data-toast="aceptada" hidden role="status">{icon("check", "icon icon--s")}Aceptaste la solicitud de Laura. Les mandamos el WhatsApp a los dos.</p>
<p class="toast toast--muted" data-toast="rechazada" hidden role="status">{icon("check", "icon icon--s")}Le avisamos a Laura que ya no está disponible.</p>
{mode("a")}
{head("Solicitudes", 'Personas que tocaron "Me interesa" en tus inmuebles.')}
{filters("ver", [("nuevas", "Nuevas · 2"), ("aceptadas", "Aceptadas · 1"), ("todas", "Todas · 4")])}
<div class="split">
  <div class="stack">
    <div class="req-list" data-filter-list>{rows}</div>
    <p class="note">{icon("clock", "icon icon--s")}Las solicitudes vencen a los 7 días. Te recordamos por WhatsApp a las 48 horas.</p>
  </div>
  <aside class="split__aside box stack" aria-label="Solicitud seleccionada">{request_detail(in_aside=True)}</aside>
</div>'''
    return app_page('Solicitudes', 'Las solicitudes de quienes quieren ver tus inmuebles.', 'a', 'Solicitudes', main)


def panel_solicitud():
    main = f'''{back_link("panel-solicitudes.html", "Solicitudes")}
<div class="narrow stack">{request_detail()}</div>'''
    return app_page('Solicitud de Laura M.', 'Revisá quién quiere ver tu inmueble y aceptá o rechazá la solicitud.', 'a', 'Solicitudes', main)


def panel_equipo():
    members = ''.join(
        f'<li class="member"><span class="avatar" aria-hidden="true">{i}</span><span><strong>{n}</strong><span class="small">{d}</span></span>{estado(t, e)}</li>'
        for i, n, d, t, e in [('AG', 'Ana G.', '6 inmuebles · 4 solicitudes abiertas', 'gris', 'Dueña'),
                              ('CR', 'Carlos R.', '9 inmuebles · 3 solicitudes abiertas', 'gris', 'Agente'),
                              ('MB', 'Mirta B.', 'Invitación enviada por WhatsApp', 'ambar', 'Pendiente')])
    main = f'''{head("Equipo", "Inmobiliaria Horizonte · solo para cuentas de empresa")}
<div class="two-col">
  <div class="stack">
    <ul class="stack stack--s" aria-label="Miembros">{members}</ul>
    <a class="btn btn--secondary btn--block" href="#invitar">{icon("users", "icon icon--s")}Invitar agente por WhatsApp</a>
  </div>
  <div class="stack">
    <fieldset class="box stack stack--s"><legend class="h4 legend-box">¿A quién le llegan las solicitudes?</legend>
      {radio_card("reparto", "agente", "Al agente de cada inmueble", "Cada agente atiende sus propias solicitudes.", checked=True)}
      {radio_card("reparto", "duena", "A la dueña de la cuenta", "Ana reparte las solicitudes a mano.")}
    </fieldset>
    <div class="plan"><span><strong>Plan Gratis</strong><span>15 inmuebles publicados</span></span><a href="publicar.html#planes">Ver planes</a></div>
  </div>
</div>'''
    return app_page('Equipo', 'Agentes de tu inmobiliaria y reparto de solicitudes.', 'a', 'Equipo', main)

# ---------- Panel de administración (/admin) ----------
# Solo la estructura: los datos llegan de /api/v1/admin/* con assets/admin.js. No se indexa.
def admin():
    body = f'''<header class="app-bar adm-bar"><div class="app-bar__in">
  <div class="adm-brand">{logo("logo--header")}<span class="adm-tag">Administración</span></div>
  <div class="app-bar__actions">
    <a class="btn btn--text btn--m adm-hide-s" href="index.html" target="_blank" rel="noopener">Ver la web</a>
    <button class="btn btn--secondary btn--m" type="button" data-salir hidden>Salir</button>
  </div>
</div></header>

<main class="adm" id="contenido">
  <div class="adm-cargando" data-vista="cargando" aria-live="polite"><span class="adm-spinner" aria-hidden="true"></span><span class="sr-only">Cargando…</span></div>

  <section class="adm-login" data-vista="login" hidden>
    <form class="adm-login__card stack" data-login novalidate>
      <span class="icon-box icon-box--brand adm-login__icon">{icon("shield")}</span>
      <div class="stack stack--xs">
        <h1 class="h3">Panel de administración</h1>
        <p class="muted">Ingresá con la clave de administración para moderar la oferta y ver la demanda.</p>
      </div>
      <div class="field">
        <label class="label" for="adm-clave">Clave</label>
        <div class="input">{icon("key")}<input id="adm-clave" name="clave" type="password" autocomplete="current-password" required autofocus>
          <button class="adm-ojo" type="button" data-ver-clave aria-label="Mostrar la clave" aria-pressed="false">{icon("eye", "icon icon--s")}</button></div>
      </div>
      <p class="adm-error" data-login-error role="alert" hidden></p>
      <button class="btn btn--primary btn--block" type="submit">Entrar</button>
      <p class="small muted">Tu sesión dura 12 horas en este dispositivo.</p>
    </form>
  </section>

  <div class="adm-app stack" data-vista="app" hidden>
    <div class="adm-stats" data-resumen aria-live="polite"></div>

    <nav class="adm-tabs" role="tablist" aria-label="Secciones">
      <button type="button" role="tab" id="tab-oferta" aria-controls="panel-lista" data-tab="oferta">{icon("home", "icon icon--s")}Oferta <span class="adm-count" data-count-oferta hidden></span></button>
      <button type="button" role="tab" id="tab-demanda" aria-controls="panel-lista" data-tab="demanda">{icon("search", "icon icon--s")}Demanda</button>
    </nav>

    <div class="adm-toolbar">
      <div class="adm-seg" role="group" aria-label="Filtrar por estado" data-estados></div>
      <div class="adm-toolbar__right">
        <div class="input adm-search">{icon("search", "icon icon--s")}<input type="search" placeholder="Buscar por zona, nombre, WhatsApp o número" aria-label="Buscar" data-q><kbd class="adm-kbd adm-hide-s" aria-hidden="true">/</kbd></div>
        <div class="input adm-select"><select aria-label="Operación" data-operacion><option value="">Venta y alquiler</option><option value="venta">Venta</option><option value="alquiler">Alquiler</option></select></div>
        <button class="btn btn--secondary btn--m adm-icon-btn" type="button" data-refrescar aria-label="Actualizar">{icon("clock", "icon icon--s")}<span class="adm-hide-s">Actualizar</span></button>
      </div>
    </div>

    <section id="panel-lista" role="tabpanel" aria-live="polite" aria-busy="false">
      <p class="adm-total small muted" data-total></p>
      <div class="adm-list" data-lista></div>
      <div class="center"><button class="btn btn--secondary btn--m" type="button" data-mas hidden>Ver más</button></div>
    </section>
  </div>
</main>

<div class="adm-toasts" aria-live="polite" data-toasts></div>
<datalist id="adm-zonas"></datalist>'''
    html = page('Administración · Inmoclic', 'Panel de administración de Inmoclic.', body)
    html = html.replace('<meta name="description"', '<meta name="robots" content="noindex, nofollow">\n<meta name="description"', 1)
    css = f'<link rel="stylesheet" href="assets/styles.css?v={V_CSS}">'
    js = f'<script src="assets/app.js?v={V_JS}"></script>'
    assert css in html and js in html, 'page() cambió: actualizar admin()'
    html = html.replace(css, f'{css}\n<link rel="stylesheet" href="assets/admin.css?v={_version("admin.css")}">', 1)
    html = html.replace(js, f'<script src="assets/admin.js?v={_version("admin.js")}"></script>', 1)
    return html


PAGES = {
    'index': home,
    'comprar': lambda: search_page('compra'),
    'alquilar': lambda: search_page('alquiler'),
    'activar-alertas': activar,
    'publicar': publicar,
    'publicar-inmueble': publicar_inmueble,
    'publicar-contacto': publicar_contacto,
    'ingresar': ingresar,
    'ingresar-codigo': ingresar_codigo,
    'mi-cuenta-busquedas': mc_busquedas,
    'mi-cuenta-coincidencias': mc_coincidencias,
    'mi-cuenta-inmueble': mc_inmueble,
    'mi-cuenta-solicitudes': mc_solicitudes,
    'mi-cuenta-avisos': lambda: avisos_page('b'),
    'panel-inmuebles': panel_inmuebles,
    'panel-inmueble-editar': panel_editar,
    'panel-demanda': panel_demanda,
    'panel-solicitudes': panel_solicitudes,
    'panel-solicitud': panel_solicitud,
    'panel-avisos': lambda: avisos_page('a'),
    'panel-equipo': panel_equipo,
    'admin': admin,
}
for slug in THANKS:
    PAGES[slug] = (lambda s: (lambda: thanks(s)))(slug)


def main(out):
    os.makedirs(os.path.join(out, 'assets'), exist_ok=True)
    for f in ('styles.css', 'app.js', 'logo.svg', 'admin.css', 'admin.js', 'mapa-zonas.js', 'mapa-zonas.json'):
        shutil.copy(os.path.join(SRC, 'assets', f), os.path.join(out, 'assets', f))
    for slug, fn in PAGES.items():
        with open(os.path.join(out, f'{slug}.html'), 'w', encoding='utf-8') as fh:
            fh.write(fn())
    print('Generadas', len(PAGES), 'páginas en', out)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(SRC, '..', 'dist'))
