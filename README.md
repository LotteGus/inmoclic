# Inmoclic

Plataforma que une a quien busca comprar o alquilar con propietarios, inmobiliarias y desarrolladoras de Paraguay.
La web pública y la API corren en **Vercel**; la base de datos y las fotos, en **Supabase**. Las dos en São Paulo.

## Arquitectura de producción

| Pieza | Dónde | Qué hay |
| --- | --- | --- |
| Web | Vercel (estático, `public/`) | Las páginas de la maqueta, generadas por `web/src/build.py` |
| API | Vercel Functions (`api/index.js` → `servidor/v1/*`) | `/api/v1/...`, Node 22, región `gru1` |
| Base de datos | Supabase Postgres 16 (`sa-east-1`) | Esquema en `db/migraciones/`, se aplica solo en cada build |
| Motor de coincidencias | Dentro de Postgres (`procesar_eventos()`) | Lo llama la API al guardar y `pg_cron` cada minuto |
| Fotos | Supabase Storage, bucket `fotos` | Pendiente: subida desde el panel |
| Ingreso | Código de 6 dígitos por WhatsApp + cookie firmada | Tabla `accesos`, sin contraseñas |
| WhatsApp | WhatsApp Business Platform (Meta) | Pendiente: elegir proveedor y aprobar plantillas |

Cambios respecto del documento "Arquitectura del backend y base de datos": en lugar de NestJS + Redis + Cloudflare R2
se usan funciones de Vercel, `pg_cron` de Supabase y Supabase Storage. Son menos piezas y menos costo para el MVP;
el modelo de datos, el motor y los flujos son los mismos.

La web nunca se conecta a la base directo. Todas las tablas tienen RLS activo sin políticas para los roles públicos
de Supabase, así que la API REST automática de Supabase no expone nada; solo la API de Vercel lee y escribe.

## API (`/api/v1`)

| Método y ruta | Qué hace |
| --- | --- |
| `GET /salud` | Estado de la API, la base y las migraciones aplicadas |
| `GET /catalogos` | Zonas, tipos, rubros y características |
| `GET /demanda` | Contador "X compradores buscan algo así" del paso 2 de Publicar |
| `POST /busquedas` | Comprar o Alquilar + Activar alertas: crea el usuario, la búsqueda activa y cruza |
| `POST /publicaciones` | Publicar pasos 1 a 3: crea el usuario y el inmueble "en revisión" |
| `POST /auth/codigo`, `POST /auth/verificar`, `POST /auth/salir` | Ingreso con código por WhatsApp |
| `GET /yo` | Datos de la sesión |
| `GET/POST/DELETE /admin/sesion` | Panel: ver sesión, ingresar con la clave, salir |
| `GET /admin/resumen` | Panel: totales de oferta y demanda |
| `GET/POST /admin/inmuebles` | Panel: listar la oferta y moderar (aprobar, rechazar, pausar, volver a revisión) |
| `GET /admin/busquedas` | Panel: listar la demanda |

## Elegir zonas en el mapa

En Comprar y Alquilar, debajo de "¿Dónde?", los botones **Asunción** (barrios) y **Central** (ciudades) abren un mapa
donde se tocan varias zonas (`web/src/assets/mapa-zonas.js`). Cada zona viaja como `zonas: ["Villa Morra, Asunción", "Luque, Central"]`
y `POST /busquedas` guarda una fila por zona en `busqueda_zonas`. El texto libre sigue funcionando como antes.
Los contornos están en `web/src/assets/mapa-zonas.json`, generado con `web/src/mapas/generar.py` a partir de OpenStreetMap (ODbL);
los barrios y ciudades que OSM no tiene dibujados se completaron desde mapas de referencia. La migración `007_zonas_mapa.sql`
agrega esos barrios y ciudades al catálogo.

## Despliegue

1. Repositorio en GitHub importado en Vercel ("Add New → Project"). No hace falta tocar la configuración: `vercel.json` la trae.
2. En el proyecto de Vercel: **Storage → Supabase → Create**, región São Paulo, conectado a Production, Preview y Development.
   La integración agrega sola las variables `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, `SUPABASE_JWT_SECRET`, etc.
3. Volver a desplegar (Deployments → Redeploy). El build aplica las migraciones; se ve en el log como `[migrar] aplicada ...`.
4. Comprobar `https://<tu-dominio>/api/v1/salud`: debe decir `"base": "ok"`.

Variables opcionales (Settings → Environment Variables):

| Variable | Para qué |
| --- | --- |
| `SESSION_SECRET` | Clave para firmar la sesión. Si no está, se usa `SUPABASE_JWT_SECRET` |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Envío de códigos y alertas por WhatsApp (Cloud API de Meta) |
| `ADMIN_CLAVE` | Clave del panel `/admin` (16 caracteres o más). Sin ella el panel no deja entrar |
| `WHATSAPP_PLANTILLA_CODIGO`, `WHATSAPP_IDIOMA` | Nombre e idioma de la plantilla del código (por defecto `codigo_ingreso`, `es`) |

## Panel de administración (`/admin`)

Muestra la oferta (inmuebles) y la demanda (búsquedas) con totales, filtros y búsqueda por texto.
Los avisos nuevos quedan en `estado = 'en_revision'` y se moderan desde ahí:

- **Aprobar y publicar**: pasa a `publicado` y el motor lo cruza con las búsquedas en el momento.
  Si la zona escrita no está en el catálogo, el panel pide elegirla antes de aprobar.
- **Rechazar**: pide un motivo (queda en `inmuebles.motivo_rechazo`). Se puede deshacer unos segundos.
- **Pausar**, **Volver a publicar**, **Volver a revisión**. Cada cambio queda en la tabla `moderaciones`.

Ingreso: con la clave `ADMIN_CLAVE` (variable de Vercel). Abre una cookie firmada solo para `/api/v1/admin`
que dura 12 horas; cambiar la clave cierra todas las sesiones. Hay un límite de 8 intentos fallidos por IP cada
15 minutos. Cuando el ingreso por WhatsApp funcione, también entra cualquier usuario con `usuarios.es_admin = true`.

La cotización del dólar se actualiza agregando una fila en `tipos_cambio`.

## Desarrollo local

```bash
npm install
# Postgres local en el puerto 5432 con una base "inmoclic"
POSTGRES_URL_NON_POOLING=postgres://postgres@localhost:5432/inmoclic npm run build   # migraciones
POSTGRES_URL=postgres://postgres@localhost:5432/inmoclic npm run dev                 # http://localhost:3000
npm test                                                                             # pruebas unitarias
node test/e2e-api.cjs http://localhost:3000                                          # recorridos con Playwright
```

Para cambiar textos o estructura de las páginas: editar `web/src/build.py` o `web/src/assets/*` y correr `npm run web`
(Python 3.12 o más nuevo). `public/` se versiona generado.

## Qué falta para el lanzamiento

- Áreas privadas (`/mi-cuenta`, `/panel`) conectadas a la API: hoy muestran datos de ejemplo.
- Envío por WhatsApp de alertas y códigos (proveedor y plantillas aprobadas por Meta).
- Subida de fotos al bucket `fotos` y su procesamiento.
- Control antibots (Cloudflare Turnstile) en los formularios públicos.
