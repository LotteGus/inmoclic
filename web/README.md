# Inmoclic · Maquetación HTML/CSS (móvil primero)

Maqueta navegable de las páginas diseñadas en Figma (archivo "Inmoclic - Home (UX)"), incluidas las áreas privadas
del buscador (/mi-cuenta) y del anunciante (/panel).
Es HTML + CSS + un JS pequeño, sin dependencias, pensada para que el equipo de desarrollo
la lleve al framework que elija (Next.js, Astro, Laravel Blade, etc.) sin reinterpretar el diseño.

## Cómo verla

```bash
cd dist
python3 -m http.server 8080
# abrir http://localhost:8080
```

Para regenerar las páginas después de cambiar textos o estructura (Python 3.12 o más nuevo):

```bash
python3 src/build.py dist
```

## Estructura

```
src/build.py          Plantillas y contenido de cada página (encabezado, pestañas, pie e iconos compartidos)
src/assets/styles.css Tokens de color y tipografía, componentes y responsive (móvil primero, escritorio desde 1024 px)
src/assets/app.js     Comportamiento: navegación entre pasos, venta/alquiler, resúmenes, eventos de conversión
src/assets/logo.svg   Logo vectorizado (el texto usa currentColor para la versión en blanco)
dist/                 Páginas generadas, listas para servir
qa/flujos.js          Prueba con Playwright: desborde horizontal, capturas y los 3 recorridos completos
qa/areas-privadas.js  Prueba con Playwright de las áreas privadas: desborde a 360/390/1440, ingreso, filtros, solicitudes y enlaces rotos
```

## Rutas

| Archivo en la maqueta | URL definitiva | Qué es |
| --- | --- | --- |
| index.html | / | Home: "¿Qué querés hacer?" y accesos por perfil |
| comprar.html | /comprar | Búsqueda de compra, paso 1 de 2 |
| alquilar.html | /alquilar | Búsqueda de alquiler, paso 1 de 2 |
| activar-alertas.html?origen=compra\|alquiler | /activar-alertas | WhatsApp y frecuencia de alertas, paso 2 de 2 |
| publicar.html | /publicar | Publicar paso 1: perfil y operación |
| publicar-inmueble.html?operacion=venta\|alquiler | /publicar/inmueble | Publicar paso 2: datos del inmueble |
| publicar-contacto.html?operacion=venta\|alquiler | /publicar/contacto | Publicar paso 3: WhatsApp del anunciante |
| gracias-busqueda-compra.html | /gracias/busqueda-compra | Confirmación compra |
| gracias-busqueda-alquiler.html | /gracias/busqueda-alquiler | Confirmación alquiler |
| gracias-publicacion-venta.html | /gracias/publicacion-venta | Confirmación publicación en venta |
| gracias-publicacion-alquiler.html | /gracias/publicacion-alquiler | Confirmación publicación en alquiler |

### Área privada (las dos partes)

Ingreso sin contraseña: WhatsApp y código de 6 dígitos. Una misma cuenta puede buscar y publicar; el selector
"Busco inmueble / Publico inmuebles" cambia de área. En móvil hay barra de navegación inferior; en escritorio,
menú lateral y, en listas, panel de detalle a la derecha.

| Archivo en la maqueta | URL definitiva | Qué es |
| --- | --- | --- |
| ingresar.html | /ingresar | Pide el WhatsApp |
| ingresar-codigo.html | /ingresar/codigo | Código de 6 dígitos, reenvío a los 45 s |
| mi-cuenta-busquedas.html | /mi-cuenta/busquedas | Búsquedas activas y pausadas del buscador |
| mi-cuenta-coincidencias.html | /mi-cuenta/busquedas/:id | Inmuebles que encajan, filtro Nuevas / Todas / Me interesan |
| mi-cuenta-inmueble.html | /mi-cuenta/inmuebles/:id | Ficha con "Por qué encaja", "Me interesa" y "Descartar" |
| mi-cuenta-solicitudes.html | /mi-cuenta/solicitudes | Solicitudes enviadas y su estado (`?nueva=1` muestra la confirmación) |
| mi-cuenta-avisos.html | /mi-cuenta/avisos | Notificaciones y preferencias de aviso |
| panel-inmuebles.html | /panel/inmuebles | Inmuebles publicados con visitas, interesados y solicitudes |
| panel-inmueble-editar.html | /panel/inmuebles/:id | Editar: fotos (portada, orden, agregar), datos y estado |
| panel-demanda.html | /panel/inmuebles/:id/demanda | Cuántos buscadores encajan, presupuestos y qué piden |
| panel-solicitudes.html | /panel/solicitudes | Solicitudes recibidas (`?aceptada=1` / `?rechazada=1` muestran la confirmación) |
| panel-solicitud.html | /panel/solicitudes/:id | Detalle: búsqueda del interesado, mensaje, aceptar o rechazar |
| panel-avisos.html | /panel/avisos | Notificaciones del anunciante |
| panel-equipo.html | /panel/equipo | Agentes de la inmobiliaria y a quién llegan las solicitudes |

Regla de privacidad: el WhatsApp de cada parte se comparte solo cuando el anunciante acepta la solicitud.
Hasta entonces la ficha muestra la zona aproximada y el anunciante ve la búsqueda del interesado sin datos personales.

## Tokens

| Token | Valor | Uso |
| --- | --- | --- |
| --brand | #10B523 | Botón principal, números de pasos, acentos |
| --brand-dark | #0A7D18 | Texto verde sobre blanco (contraste AA). En Figma figura #0B8A1A; se oscureció para accesibilidad |
| --brand-soft | #E8F7EA | Fondos de hero, chips |
| --ink | #111111 | Texto, tarjeta del vendedor, pie |
| --muted | #5B6470 | Texto secundario |
| --bg-soft | #F5F7F4 | Secciones alternas |
| --border | #E3E7E1 | Bordes de campos y opciones |

Tipografía: Nunito (Google Fonts) 400/600/700/800. Radios: 14, 18 y 24 px; botones y chips en píldora.

## Campos según el tipo de inmueble

Tipos: Casa, Departamento, Dúplex, Terreno y Local (Alquilar no ofrece Terreno). "Habitación" se quitó.

| Tipo | Se pide | No se pide |
| --- | --- | --- |
| Casa, Departamento, Dúplex | Dormitorios, baños, m² construidos, características de vivienda | Tipo de negocio |
| Terreno | Superficie y frente (publicar) o superficie mínima (buscar); esquina, muro, agua y luz, asfalto, título | Dormitorios, baños, m² construidos |
| Local | Tipo de negocio (lista: comercio, gastronomía, oficina, consultorio, depósito, showroom u "Otro" con texto libre), baños, m², vidriera, estacionamiento | Dormitorios |

En el HTML cada bloque lleva `data-tipo="..."`; el JS oculta y deshabilita lo que no corresponde, así no se valida
ni se envía. Si se elige "Otro", el texto escrito reemplaza al valor de `negocio`. Prueba: `qa/tipos-de-inmueble.js`.

## Datos que se cruzan (motor de coincidencias)

La búsqueda y el inmueble usan los mismos nombres de campo para poder compararlos:
`operacion`, `tipo`, `zona`, `presupuesto` / `precio` / `alquiler`, `moneda`, `dormitorios`,
`banos`, `superficie`, `superficie_min`, `terreno`, `frente`, `negocio`, `extras` / `caracteristicas` / `condiciones`.

## Qué hace el JS hoy y qué debe hacer el backend

- Cada formulario guarda lo elegido en `sessionStorage` y navega al paso siguiente. **En producción** cada envío va a la API:
  - `POST /api/busquedas` (comprar o alquilar) y `POST /api/busquedas/:id/alertas` (WhatsApp y frecuencia).
  - `POST /api/publicaciones` (perfil, operación, datos del inmueble, fotos) y `POST /api/publicaciones/:id/contacto`.
- El contador "X compradores buscan algo así" del paso 2 es un dato de ejemplo; debe venir de la API.
- Las páginas de gracias empujan a `window.dataLayer` los eventos `busqueda_compra_activada`,
  `busqueda_alquiler_activada`, `publicacion_venta_enviada` y `publicacion_alquiler_enviada`.
  Mostrarlas solo si el envío fue exitoso.
- Área privada, en producción:
  - `POST /api/auth/codigo` y `POST /api/auth/verificar` (código por WhatsApp, sesión con cookie httpOnly).
  - `GET /api/mi-cuenta/busquedas`, `GET /api/busquedas/:id/coincidencias`, `POST /api/coincidencias/:id/interes` y `/descartar`.
  - `GET /api/mi-cuenta/solicitudes`, `GET /api/panel/solicitudes`, `POST /api/solicitudes/:id/aceptar` y `/rechazar`.
  - `GET /api/panel/inmuebles`, `PATCH /api/inmuebles/:id`, `POST /api/inmuebles/:id/fotos`, `GET /api/inmuebles/:id/demanda`.
  - `GET /api/avisos`, `PATCH /api/preferencias`, `GET/POST /api/equipo`.
  - Los números, nombres y porcentajes de "encaja" son de ejemplo; salen de la base descrita en `../backend/esquema.sql`.
- Montos (`data-money`): se formatean con punto de miles mientras se escribe (180000 → 180.000). Al enviar a la API, quitar los puntos.
- Fechas (`data-date`): campo nativo `type="date"` que abre el calendario del dispositivo (día, mes y año), sin fechas pasadas.
  El formato visible (dd/mm/aaaa) lo pone el idioma del navegador; el valor enviado es AAAA-MM-DD.
- Comportamientos del JS en el área privada: filtros de listas (`data-filter` + `data-filter-list` + `data-tags`),
  código de 6 dígitos (avanza solo, borra hacia atrás, acepta pegar), cuenta regresiva de reenvío (`data-countdown`)
  y mensajes de confirmación según la URL (`data-toast`).
- Pendiente de diseño: planes para empresas y subida real de fotos (hoy el botón "Agregar" abre el selector de archivos sin enviar nada).

## Revisión hecha

- Sin desborde horizontal a 390 px y 1440 px en todas las páginas; las del área privada también a 360 px. Sin errores de JS.
- Recorridos completos probados con Playwright: Home → Comprar → Activar alertas → Gracias compra;
  Alquilar → Activar alertas → Gracias alquiler; Publicar (inmobiliaria, alquiler) → Inmueble → Contacto → Gracias alquiler.
- Área privada: Home → Ingresar → Código → Mis búsquedas → Coincidencias (filtros) → Ficha → Me interesa → Mis solicitudes con confirmación;
  Panel → Solicitudes → Detalle → Aceptar con confirmación. Ningún enlace interno roto.
- Controles nativos (radio, checkbox, inputs con label), foco visible, `prefers-reduced-motion` respetado.
