-- Inmoclic · Motor de coincidencias dentro de PostgreSQL
-- 1. Un cambio en inmuebles o búsquedas deja un registro en eventos_pendientes (misma transacción).
-- 2. procesar_eventos() cruza en los dos sentidos, puntúa de 0 a 100 y guarda las coincidencias de 60 o más.
-- 3. Se crea la notificación pendiente para el buscador (el envío por WhatsApp lo hace otro proceso).
-- La API llama a procesar_eventos() al guardar, y pg_cron lo repite cada minuto como respaldo.

-- ---------------------------------------------------------------------------
-- Eventos automáticos
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION inmuebles_evento() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.estado = 'publicado' AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM NEW.estado
     OR OLD.precio_pyg IS DISTINCT FROM NEW.precio_pyg OR OLD.zona_id IS DISTINCT FROM NEW.zona_id
     OR OLD.tipo_id IS DISTINCT FROM NEW.tipo_id OR OLD.dormitorios IS DISTINCT FROM NEW.dormitorios
     OR OLD.banos IS DISTINCT FROM NEW.banos) THEN
    IF TG_OP = 'UPDATE' AND OLD.estado IS DISTINCT FROM 'publicado' AND NEW.publicado_en IS NULL THEN
      NEW.publicado_en := now();
    END IF;
    INSERT INTO eventos_pendientes (tipo, entidad_id) VALUES ('inmueble_publicado', NEW.id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER inmuebles_eventos BEFORE INSERT OR UPDATE ON inmuebles
  FOR EACH ROW EXECUTE FUNCTION inmuebles_evento();

CREATE OR REPLACE FUNCTION busquedas_evento() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.estado = 'activa' AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM NEW.estado
     OR OLD.precio_max_pyg IS DISTINCT FROM NEW.precio_max_pyg
     OR OLD.dormitorios_min IS DISTINCT FROM NEW.dormitorios_min) THEN
    INSERT INTO eventos_pendientes (tipo, entidad_id) VALUES ('busqueda_activada', NEW.id);
  END IF;
  RETURN NEW;
END $$;
-- AFTER: las tablas busqueda_zonas/tipos se cargan en la misma transacción antes de procesar
CREATE TRIGGER busquedas_eventos AFTER INSERT OR UPDATE ON busquedas
  FOR EACH ROW EXECUTE FUNCTION busquedas_evento();

-- ---------------------------------------------------------------------------
-- Filtro duro inverso: inmuebles publicados que encajan con una búsqueda
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION inmuebles_para_busqueda(p_busqueda bigint, p_tolerancia numeric DEFAULT 1.10)
RETURNS SETOF inmuebles
LANGUAGE sql STABLE AS $$
  SELECT i.*
  FROM busquedas b
  JOIN inmuebles i
    ON i.estado = 'publicado'
   AND i.operacion = b.operacion
   AND (b.precio_max_pyg IS NULL OR i.precio_pyg <= b.precio_max_pyg * p_tolerancia)
   AND (b.dormitorios_min IS NULL OR i.dormitorios >= b.dormitorios_min)
   AND (b.banos_min IS NULL OR i.banos >= b.banos_min)
  JOIN zonas z ON z.id = i.zona_id
  WHERE b.id = p_busqueda
    AND b.estado = 'activa'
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

-- ---------------------------------------------------------------------------
-- Puntaje de 0 a 100 (precio 35, zona 20, ambientes 20, deseables 15, calidad 10)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION puntuar(p_busqueda bigint, p_inmueble bigint)
RETURNS TABLE (puntaje smallint, detalle jsonb)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  b busquedas; i inmuebles;
  p_precio numeric; p_zona numeric; p_amb numeric; p_des numeric; p_cal numeric;
  n_des int; n_tiene int; n_fotos int;
BEGIN
  SELECT * INTO b FROM busquedas WHERE id = p_busqueda;
  SELECT * INTO i FROM inmuebles WHERE id = p_inmueble;

  -- Precio
  IF b.precio_max_pyg IS NULL OR i.precio_pyg <= b.precio_max_pyg THEN p_precio := 35;
  ELSE p_precio := greatest(0, 35 * (1 - ((i.precio_pyg / b.precio_max_pyg) - 1) / 0.10));
  END IF;

  -- Zona: exacta 20, dentro de la zona elegida pero otro barrio 14
  IF NOT EXISTS (SELECT 1 FROM busqueda_zonas WHERE busqueda_id = b.id)
     OR EXISTS (SELECT 1 FROM busqueda_zonas WHERE busqueda_id = b.id AND zona_id = i.zona_id)
     OR EXISTS (SELECT 1 FROM busqueda_zonas bz JOIN zonas z ON z.id = bz.zona_id
                JOIN zonas zi ON zi.id = i.zona_id
                WHERE bz.busqueda_id = b.id AND z.nivel <> 'barrio' AND bz.zona_id = ANY (zi.ruta)) THEN
    p_zona := 20;
  ELSE p_zona := 14;
  END IF;

  -- Ambientes y superficie
  p_amb := 0;
  p_amb := p_amb + CASE WHEN b.dormitorios_min IS NULL OR i.dormitorios >= b.dormitorios_min THEN 10 ELSE 0 END;
  p_amb := p_amb + CASE WHEN b.banos_min IS NULL OR i.banos >= b.banos_min THEN 5 ELSE 0 END;
  p_amb := p_amb + CASE WHEN b.superficie_min_m2 IS NULL THEN 5
                        WHEN coalesce(i.superficie_m2, i.terreno_m2) IS NULL THEN 2
                        ELSE least(5, 5 * coalesce(i.superficie_m2, i.terreno_m2) / b.superficie_min_m2) END;

  -- Características deseables
  SELECT count(*), count(ic.caracteristica_id) INTO n_des, n_tiene
  FROM busqueda_caracteristicas bc
  LEFT JOIN inmueble_caracteristicas ic ON ic.inmueble_id = i.id AND ic.caracteristica_id = bc.caracteristica_id
  WHERE bc.busqueda_id = b.id AND NOT bc.obligatoria;
  p_des := CASE WHEN n_des = 0 THEN 15 ELSE 15.0 * n_tiene / n_des END;

  -- Calidad del aviso
  SELECT count(*) INTO n_fotos FROM inmueble_fotos WHERE inmueble_id = i.id;
  p_cal := least(5, n_fotos)
         + CASE WHEN length(coalesce(i.descripcion, '')) >= 200 THEN 3 WHEN length(coalesce(i.descripcion, '')) >= 50 THEN 1 ELSE 0 END
         + CASE WHEN i.publicado_en > now() - interval '30 days' THEN 2 ELSE 0 END;

  puntaje := round(p_precio + p_zona + p_amb + p_des + p_cal)::smallint;
  detalle := jsonb_build_object('precio', round(p_precio), 'zona', p_zona, 'ambientes', round(p_amb),
                                'deseables', round(p_des), 'calidad', p_cal,
                                'deseables_cumplidas', n_tiene, 'deseables_pedidas', n_des);
  RETURN NEXT;
END $$;

-- ---------------------------------------------------------------------------
-- Guardar un par búsqueda-inmueble si alcanza el mínimo
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION guardar_coincidencia(p_busqueda bigint, p_inmueble bigint, p_minimo int DEFAULT 60)
RETURNS boolean
LANGUAGE plpgsql AS $$
DECLARE r record; v_id bigint; v_nueva boolean; v_usuario bigint; v_frec frecuencia;
BEGIN
  SELECT * INTO r FROM puntuar(p_busqueda, p_inmueble);
  IF r.puntaje < p_minimo THEN RETURN false; END IF;

  INSERT INTO coincidencias (busqueda_id, inmueble_id, puntaje, detalle)
  VALUES (p_busqueda, p_inmueble, r.puntaje, r.detalle)
  ON CONFLICT (busqueda_id, inmueble_id) DO UPDATE SET puntaje = EXCLUDED.puntaje, detalle = EXCLUDED.detalle
  RETURNING id, (xmax = 0) INTO v_id, v_nueva;

  IF v_nueva THEN
    SELECT usuario_id, frecuencia_avisos INTO v_usuario, v_frec FROM busquedas WHERE id = p_busqueda;
    IF EXISTS (SELECT 1 FROM consentimientos WHERE usuario_id = v_usuario AND canal = 'whatsapp' AND revocado_en IS NULL) THEN
      INSERT INTO notificaciones (usuario_id, tipo, canal, datos, programada_para)
      VALUES (v_usuario, 'nueva_coincidencia', 'whatsapp',
              jsonb_build_object('coincidencia_id', v_id, 'busqueda_id', p_busqueda, 'inmueble_id', p_inmueble, 'puntaje', r.puntaje),
              CASE v_frec
                WHEN 'inmediata' THEN now()
                WHEN 'diaria' THEN (date_trunc('day', now() AT TIME ZONE 'America/Asuncion') + interval '1 day 9 hours') AT TIME ZONE 'America/Asuncion'
                ELSE (date_trunc('week', now() AT TIME ZONE 'America/Asuncion') + interval '7 days 9 hours') AT TIME ZONE 'America/Asuncion'
              END);
    END IF;
  END IF;
  RETURN true;
END $$;

-- ---------------------------------------------------------------------------
-- Procesar la cola de eventos
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION procesar_eventos(p_limite int DEFAULT 200)
RETURNS int
LANGUAGE plpgsql AS $$
DECLARE e eventos_pendientes; n int := 0; x record;
BEGIN
  FOR e IN SELECT * FROM eventos_pendientes WHERE procesado_en IS NULL AND intentos < 5
           ORDER BY creado_en LIMIT p_limite FOR UPDATE SKIP LOCKED LOOP
    BEGIN
      IF e.tipo = 'inmueble_publicado' THEN
        FOR x IN SELECT id FROM busquedas_para_inmueble(e.entidad_id) LOOP
          PERFORM guardar_coincidencia(x.id, e.entidad_id);
        END LOOP;
      ELSIF e.tipo = 'busqueda_activada' THEN
        FOR x IN SELECT id FROM inmuebles_para_busqueda(e.entidad_id) LOOP
          PERFORM guardar_coincidencia(e.entidad_id, x.id);
        END LOOP;
      END IF;
      UPDATE eventos_pendientes SET procesado_en = now(), intentos = intentos + 1 WHERE id = e.id;
      n := n + 1;
    EXCEPTION WHEN OTHERS THEN
      UPDATE eventos_pendientes SET intentos = intentos + 1 WHERE id = e.id;
      RAISE WARNING 'evento % falló: %', e.id, SQLERRM;
    END;
  END LOOP;
  RETURN n;
END $$;

-- ---------------------------------------------------------------------------
-- Contador "X compradores buscan algo así" (paso 2 de Publicar), sin datos personales
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION demanda_para(p_operacion operacion, p_tipo smallint, p_zona int,
                                        p_precio_pyg numeric, p_dormitorios smallint, p_banos smallint,
                                        p_tolerancia numeric DEFAULT 1.10)
RETURNS bigint
LANGUAGE sql STABLE AS $$
  SELECT count(*) FROM busquedas b
  WHERE b.estado = 'activa' AND b.operacion = p_operacion
    AND (p_precio_pyg IS NULL OR b.precio_max_pyg IS NULL OR p_precio_pyg <= b.precio_max_pyg * p_tolerancia)
    AND (p_dormitorios IS NULL OR b.dormitorios_min IS NULL OR p_dormitorios >= b.dormitorios_min)
    AND (p_banos IS NULL OR b.banos_min IS NULL OR p_banos >= b.banos_min)
    AND (p_tipo IS NULL OR NOT EXISTS (SELECT 1 FROM busqueda_tipos bt WHERE bt.busqueda_id = b.id)
         OR EXISTS (SELECT 1 FROM busqueda_tipos bt WHERE bt.busqueda_id = b.id AND bt.tipo_id = p_tipo))
    AND (p_zona IS NULL OR NOT EXISTS (SELECT 1 FROM busqueda_zonas bz WHERE bz.busqueda_id = b.id)
         OR EXISTS (SELECT 1 FROM busqueda_zonas bz JOIN zonas z2 ON z2.id = p_zona
                    WHERE bz.busqueda_id = b.id AND bz.zona_id = ANY (z2.ruta)));
$$;

-- ---------------------------------------------------------------------------
-- Tareas programadas (Supabase trae pg_cron). Si la extensión no está, se omite.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.schedule('inmoclic-procesar-eventos', '* * * * *', 'SELECT procesar_eventos()');
  -- Solicitudes sin respuesta a los 7 días
  PERFORM cron.schedule('inmoclic-vencer-solicitudes', '15 * * * *',
    $q$UPDATE solicitudes SET estado = 'vencida' WHERE estado IN ('enviada', 'vista') AND vence_en < now()$q$);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron no disponible (%): el motor corre solo cuando la API lo llama', SQLERRM;
END $$;
