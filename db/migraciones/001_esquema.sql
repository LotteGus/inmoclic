-- Inmoclic · Esquema de base de datos (PostgreSQL 16)
-- Acompaña al documento "Inmoclic · Arquitectura del backend y base de datos".
-- Los nombres de campo coinciden con los formularios de la maqueta (operacion, tipo, zona, precio, dormitorios...).

CREATE EXTENSION IF NOT EXISTS citext;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
CREATE TYPE operacion        AS ENUM ('venta', 'alquiler');
CREATE TYPE moneda           AS ENUM ('PYG', 'USD');
CREATE TYPE nivel_zona       AS ENUM ('departamento', 'ciudad', 'barrio');
CREATE TYPE tipo_organizacion AS ENUM ('inmobiliaria', 'desarrolladora', 'empresa');
CREATE TYPE rol_miembro      AS ENUM ('dueno', 'agente');
CREATE TYPE canal            AS ENUM ('whatsapp', 'email', 'app');
CREATE TYPE estado_inmueble  AS ENUM ('borrador', 'en_revision', 'publicado', 'pausado', 'vendido', 'alquilado', 'rechazado');
CREATE TYPE estado_busqueda  AS ENUM ('borrador', 'activa', 'pausada', 'cerrada');
CREATE TYPE frecuencia       AS ENUM ('inmediata', 'diaria', 'semanal');
CREATE TYPE estado_coincidencia AS ENUM ('nueva', 'vista', 'me_interesa', 'descartada', 'oculta');
CREATE TYPE estado_solicitud AS ENUM ('enviada', 'vista', 'aceptada', 'rechazada', 'vencida', 'cerrada');
CREATE TYPE estado_notificacion AS ENUM ('pendiente', 'enviada', 'entregada', 'leida', 'fallida', 'cancelada');
CREATE TYPE garantia         AS ENUM ('garante', 'seguro_caucion', 'deposito', 'a_convenir');

-- ---------------------------------------------------------------------------
-- Personas
-- ---------------------------------------------------------------------------
CREATE TABLE usuarios (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  whatsapp        text NOT NULL UNIQUE CHECK (whatsapp ~ '^\+[1-9][0-9]{7,14}$'),  -- formato E.164, ej. +595981123456
  nombre          text,
  email           citext UNIQUE,
  verificado_en   timestamptz,
  es_admin        boolean NOT NULL DEFAULT false,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  borrado_en      timestamptz
);

CREATE TABLE organizaciones (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo            tipo_organizacion NOT NULL,
  nombre          text NOT NULL,
  ruc             text UNIQUE,
  plan            text NOT NULL DEFAULT 'gratis',
  verificada_en   timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE organizacion_miembros (
  organizacion_id bigint NOT NULL REFERENCES organizaciones(id) ON DELETE CASCADE,
  usuario_id      bigint NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  rol             rol_miembro NOT NULL DEFAULT 'agente',
  creado_en       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacion_id, usuario_id)
);

CREATE TABLE consentimientos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id      bigint NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  canal           canal NOT NULL,
  aceptado_en     timestamptz NOT NULL DEFAULT now(),
  revocado_en     timestamptz,
  origen          text NOT NULL            -- ej. 'activar-alertas', 'publicar-contacto', 'respuesta BAJA'
);
CREATE UNIQUE INDEX consentimiento_vigente ON consentimientos (usuario_id, canal) WHERE revocado_en IS NULL;

CREATE TABLE accesos (                     -- códigos de ingreso y enlaces mágicos
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id      bigint NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo            text NOT NULL CHECK (tipo IN ('codigo', 'enlace')),
  secreto_hash    text NOT NULL,           -- nunca el código en claro
  intentos        int NOT NULL DEFAULT 0,
  expira_en       timestamptz NOT NULL,
  usado_en        timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON accesos (usuario_id, expira_en);

-- ---------------------------------------------------------------------------
-- Catálogos
-- ---------------------------------------------------------------------------
CREATE TABLE zonas (
  id              int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre          text NOT NULL,
  nivel           nivel_zona NOT NULL,
  padre_id        int REFERENCES zonas(id),
  ruta            int[] NOT NULL DEFAULT '{}',  -- ids de los ancestros + el propio, ej. {1, 12, 340}; facilita "ciudad incluye sus barrios"
  latitud         numeric(9,6),
  longitud        numeric(9,6),
  CHECK ((nivel = 'departamento') = (padre_id IS NULL))
);
CREATE INDEX ON zonas USING gin (ruta);

CREATE TABLE tipos_inmueble (
  id              smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave           text NOT NULL UNIQUE,     -- casa, departamento, duplex, terreno, local
  nombre          text NOT NULL,
  usa_dormitorios boolean NOT NULL DEFAULT true,  -- false en terreno y local: el formulario no los pide
  usa_banos       boolean NOT NULL DEFAULT true,  -- false en terreno
  usa_rubro       boolean NOT NULL DEFAULT false  -- true en local: pide el tipo de negocio
);

-- Tipo de negocio al que se puede destinar un local (lista desplegable; "otro" habilita texto libre)
CREATE TABLE rubros (
  id              smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave           text NOT NULL UNIQUE,     -- comercio, gastronomia, oficina, consultorio, deposito, showroom, otro
  nombre          text NOT NULL
);

CREATE TABLE caracteristicas (
  id              smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave           text NOT NULL UNIQUE,     -- piscina, quincho, cochera, amoblado, mascotas, seguridad
  nombre          text NOT NULL,
  aplica_a        operacion,                -- NULL = venta y alquiler
  aplica_tipos    text[]                    -- claves de tipos_inmueble (ej. {terreno}); NULL = todos
);

CREATE TABLE tipos_cambio (
  fecha           date PRIMARY KEY,
  usd_a_pyg       numeric(12,2) NOT NULL CHECK (usd_a_pyg > 0)
);

-- ---------------------------------------------------------------------------
-- Oferta
-- ---------------------------------------------------------------------------
CREATE TABLE inmuebles (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  anunciante_id   bigint NOT NULL REFERENCES usuarios(id),
  organizacion_id bigint REFERENCES organizaciones(id),
  agente_id       bigint REFERENCES usuarios(id),
  operacion       operacion NOT NULL,
  tipo_id         smallint NOT NULL REFERENCES tipos_inmueble(id),
  zona_id         int NOT NULL REFERENCES zonas(id),      -- el nivel más fino conocido, idealmente barrio
  direccion       text,                                    -- privada: no se muestra en la ficha
  latitud         numeric(9,6),
  longitud        numeric(9,6),
  titulo          text,
  descripcion     text,
  precio          numeric(14,2) NOT NULL CHECK (precio > 0), -- venta: precio total; alquiler: por mes
  moneda          moneda NOT NULL,
  precio_pyg      numeric(16,2) NOT NULL,                  -- normalizado con tipos_cambio al guardar
  expensas_pyg    numeric(14,2),
  dormitorios     smallint CHECK (dormitorios >= 0),
  banos           smallint CHECK (banos >= 0),
  superficie_m2   numeric(8,2),
  terreno_m2      numeric(10,2),
  frente_m        numeric(6,2),                            -- terrenos
  rubro_id        smallint REFERENCES rubros(id),          -- locales: a qué negocio se puede destinar
  rubro_otro      text,                                    -- texto libre cuando el rubro es "otro"
  cocheras        smallint,
  estado          estado_inmueble NOT NULL DEFAULT 'borrador',
  publicado_en    timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  CHECK (rubro_otro IS NULL OR rubro_id IS NOT NULL)
);
CREATE INDEX inmuebles_cruce ON inmuebles (operacion, tipo_id, precio_pyg) WHERE estado = 'publicado';
CREATE INDEX ON inmuebles (zona_id);
CREATE INDEX ON inmuebles (anunciante_id);
CREATE INDEX ON inmuebles (organizacion_id);

CREATE TABLE inmueble_caracteristicas (
  inmueble_id     bigint NOT NULL REFERENCES inmuebles(id) ON DELETE CASCADE,
  caracteristica_id smallint NOT NULL REFERENCES caracteristicas(id),
  PRIMARY KEY (inmueble_id, caracteristica_id)
);

CREATE TABLE inmueble_fotos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inmueble_id     bigint NOT NULL REFERENCES inmuebles(id) ON DELETE CASCADE,
  archivo         text NOT NULL,           -- clave en el almacenamiento (R2/S3)
  orden           smallint NOT NULL DEFAULT 0,
  es_portada      boolean NOT NULL DEFAULT false,
  ancho           int,
  alto            int,
  procesada_en    timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX una_portada ON inmueble_fotos (inmueble_id) WHERE es_portada;

CREATE TABLE condiciones_alquiler (
  inmueble_id     bigint PRIMARY KEY REFERENCES inmuebles(id) ON DELETE CASCADE,
  garantia        garantia,
  meses_deposito  smallint,
  plazo_minimo_meses smallint,
  disponible_desde date,
  amoblado        boolean,
  acepta_mascotas boolean
);

-- ---------------------------------------------------------------------------
-- Demanda
-- ---------------------------------------------------------------------------
CREATE TABLE busquedas (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id      bigint REFERENCES usuarios(id) ON DELETE CASCADE, -- NULL hasta el paso 2 (WhatsApp)
  operacion       operacion NOT NULL,
  precio_min      numeric(14,2),
  precio_max      numeric(14,2),
  moneda          moneda NOT NULL DEFAULT 'PYG',
  precio_max_pyg  numeric(16,2),
  dormitorios_min smallint,
  banos_min       smallint,
  superficie_min_m2 numeric(8,2),
  rubro_id        smallint REFERENCES rubros(id),          -- solo si busca local
  rubro_otro      text,
  mudanza_desde   date,
  frecuencia_avisos frecuencia NOT NULL DEFAULT 'inmediata',
  estado          estado_busqueda NOT NULL DEFAULT 'borrador',
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  CHECK (estado = 'borrador' OR usuario_id IS NOT NULL)
);
CREATE INDEX busquedas_cruce ON busquedas (operacion, precio_max_pyg) WHERE estado = 'activa';
CREATE INDEX ON busquedas (usuario_id);

CREATE TABLE busqueda_tipos (
  busqueda_id     bigint NOT NULL REFERENCES busquedas(id) ON DELETE CASCADE,
  tipo_id         smallint NOT NULL REFERENCES tipos_inmueble(id),
  PRIMARY KEY (busqueda_id, tipo_id)
);

CREATE TABLE busqueda_zonas (
  busqueda_id     bigint NOT NULL REFERENCES busquedas(id) ON DELETE CASCADE,
  zona_id         int NOT NULL REFERENCES zonas(id),       -- cualquier nivel: elegir una ciudad incluye sus barrios
  PRIMARY KEY (busqueda_id, zona_id)
);
CREATE INDEX ON busqueda_zonas (zona_id);

CREATE TABLE busqueda_caracteristicas (
  busqueda_id     bigint NOT NULL REFERENCES busquedas(id) ON DELETE CASCADE,
  caracteristica_id smallint NOT NULL REFERENCES caracteristicas(id),
  obligatoria     boolean NOT NULL DEFAULT false,          -- true = indispensable (filtro duro), false = suma puntaje
  PRIMARY KEY (busqueda_id, caracteristica_id)
);

-- ---------------------------------------------------------------------------
-- Cruce y contacto
-- ---------------------------------------------------------------------------
CREATE TABLE coincidencias (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  busqueda_id     bigint NOT NULL REFERENCES busquedas(id) ON DELETE CASCADE,
  inmueble_id     bigint NOT NULL REFERENCES inmuebles(id) ON DELETE CASCADE,
  puntaje         smallint NOT NULL CHECK (puntaje BETWEEN 0 AND 100),
  detalle         jsonb NOT NULL DEFAULT '{}',              -- qué criterios cumple y cuáles no, para mostrarlo
  estado          estado_coincidencia NOT NULL DEFAULT 'nueva',
  avisada_en      timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (busqueda_id, inmueble_id)
);
CREATE INDEX ON coincidencias (inmueble_id, estado);
CREATE INDEX coincidencias_por_avisar ON coincidencias (busqueda_id) WHERE avisada_en IS NULL;

CREATE TABLE solicitudes (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  coincidencia_id bigint NOT NULL UNIQUE REFERENCES coincidencias(id) ON DELETE CASCADE,
  buscador_id     bigint NOT NULL REFERENCES usuarios(id),
  inmueble_id     bigint NOT NULL REFERENCES inmuebles(id),
  mensaje         text,
  estado          estado_solicitud NOT NULL DEFAULT 'enviada',
  vista_en        timestamptz,
  respondida_en   timestamptz,
  vence_en        timestamptz NOT NULL DEFAULT now() + interval '7 days',
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON solicitudes (inmueble_id, estado);
CREATE INDEX ON solicitudes (buscador_id, estado);

CREATE TABLE mensajes (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  solicitud_id    bigint NOT NULL REFERENCES solicitudes(id) ON DELETE CASCADE,
  autor_id        bigint NOT NULL REFERENCES usuarios(id),
  texto           text NOT NULL,
  leido_en        timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON mensajes (solicitud_id, creado_en);

-- ---------------------------------------------------------------------------
-- Avisos y cola de eventos
-- ---------------------------------------------------------------------------
CREATE TABLE notificaciones (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id      bigint NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo            text NOT NULL,           -- nueva_coincidencia, nueva_solicitud, solicitud_aceptada, codigo_ingreso...
  canal           canal NOT NULL,
  plantilla       text,                    -- nombre de la plantilla aprobada por Meta
  datos           jsonb NOT NULL DEFAULT '{}',
  estado          estado_notificacion NOT NULL DEFAULT 'pendiente',
  proveedor_id    text,                    -- id del mensaje en WhatsApp, para los webhooks de estado
  programada_para timestamptz NOT NULL DEFAULT now(),
  enviada_en      timestamptz,
  leida_en        timestamptz,
  error           text,
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notificaciones_por_enviar ON notificaciones (programada_para) WHERE estado = 'pendiente';
CREATE INDEX ON notificaciones (usuario_id, creado_en DESC);
CREATE UNIQUE INDEX ON notificaciones (proveedor_id) WHERE proveedor_id IS NOT NULL;

CREATE TABLE eventos_pendientes (          -- se escribe en la misma transacción que el cambio
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo            text NOT NULL,           -- inmueble_publicado, inmueble_actualizado, busqueda_activada, busqueda_actualizada...
  entidad_id      bigint NOT NULL,
  procesado_en    timestamptz,
  intentos        int NOT NULL DEFAULT 0,
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX eventos_sin_procesar ON eventos_pendientes (creado_en) WHERE procesado_en IS NULL;

-- ---------------------------------------------------------------------------
-- Filtro duro del motor: búsquedas activas que encajan con un inmueble
-- (el proceso de fondo calcula después el puntaje de 0 a 100 sobre este resultado)
-- ---------------------------------------------------------------------------
CREATE FUNCTION busquedas_para_inmueble(p_inmueble bigint, p_tolerancia numeric DEFAULT 1.10)
RETURNS SETOF busquedas
LANGUAGE sql STABLE AS $$
  SELECT b.*
  FROM inmuebles i
  JOIN zonas z ON z.id = i.zona_id
  JOIN busquedas b
    ON b.estado = 'activa'
   AND b.operacion = i.operacion
   AND (b.precio_max_pyg IS NULL OR i.precio_pyg <= b.precio_max_pyg * p_tolerancia)
   AND (b.dormitorios_min IS NULL OR i.dormitorios >= b.dormitorios_min)
   AND (b.banos_min IS NULL OR i.banos >= b.banos_min)
  WHERE i.id = p_inmueble
    AND i.estado = 'publicado'
    AND (NOT EXISTS (SELECT 1 FROM busqueda_tipos bt WHERE bt.busqueda_id = b.id)
         OR EXISTS (SELECT 1 FROM busqueda_tipos bt WHERE bt.busqueda_id = b.id AND bt.tipo_id = i.tipo_id))
    AND (NOT EXISTS (SELECT 1 FROM busqueda_zonas bz WHERE bz.busqueda_id = b.id)
         OR EXISTS (SELECT 1 FROM busqueda_zonas bz WHERE bz.busqueda_id = b.id AND bz.zona_id = ANY (z.ruta)))
    AND NOT EXISTS (
      SELECT 1 FROM busqueda_caracteristicas bc
      WHERE bc.busqueda_id = b.id AND bc.obligatoria
        AND NOT EXISTS (SELECT 1 FROM inmueble_caracteristicas ic
                        WHERE ic.inmueble_id = i.id AND ic.caracteristica_id = bc.caracteristica_id)
    );
$$;
