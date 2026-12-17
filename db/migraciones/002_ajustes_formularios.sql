-- Inmoclic · Ajustes del esquema para los formularios de la web
-- La zona se escribe como texto libre ("Villa Morra", "Luque"). Se guarda el texto y, si coincide
-- con el catálogo, también zona_id. Lo que no coincide queda para que lo resuelva moderación.

ALTER TABLE inmuebles ALTER COLUMN zona_id DROP NOT NULL;
ALTER TABLE inmuebles ADD COLUMN zona_texto text;
ALTER TABLE inmuebles ADD COLUMN perfil text;                    -- particular, inmobiliaria, desarrolladora
ALTER TABLE inmuebles ADD COLUMN datos_formulario jsonb NOT NULL DEFAULT '{}';  -- lo enviado tal cual, para no perder nada

ALTER TABLE busquedas ADD COLUMN zona_texto text;
ALTER TABLE busquedas ADD COLUMN datos_formulario jsonb NOT NULL DEFAULT '{}';

-- Preferencias de contacto del anunciante (paso 3 de Publicar)
ALTER TABLE usuarios ADD COLUMN canal_contacto text;              -- WhatsApp, Llamada, Solo por Inmoclic
ALTER TABLE usuarios ADD COLUMN frecuencia_resumen frecuencia NOT NULL DEFAULT 'inmediata';

-- Normalización para comparar nombres sin tildes ni mayúsculas
CREATE OR REPLACE FUNCTION normalizar(t text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(trim(translate(coalesce(t, ''), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')));
$$;

-- Zonas: la ruta (ancestros + propio) se calcula sola
CREATE OR REPLACE FUNCTION zonas_calcular_ruta() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.padre_id IS NULL THEN
    NEW.ruta := ARRAY[NEW.id];
  ELSE
    SELECT ruta || NEW.id INTO NEW.ruta FROM zonas WHERE id = NEW.padre_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER zonas_ruta BEFORE INSERT OR UPDATE OF padre_id ON zonas
  FOR EACH ROW EXECUTE FUNCTION zonas_calcular_ruta();

-- Busca una zona por nombre. Prefiere barrio, luego ciudad, luego departamento.
CREATE OR REPLACE FUNCTION zona_por_nombre(p_texto text) RETURNS int
LANGUAGE sql STABLE AS $$
  SELECT id FROM zonas
  WHERE normalizar(nombre) = normalizar(split_part(p_texto, ',', 1))
  ORDER BY CASE nivel WHEN 'barrio' THEN 1 WHEN 'ciudad' THEN 2 ELSE 3 END
  LIMIT 1;
$$;

-- Precio en guaraníes con la última cotización cargada
CREATE OR REPLACE FUNCTION a_guaranies(p_monto numeric, p_moneda moneda) RETURNS numeric
LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN p_moneda = 'PYG' THEN p_monto
              ELSE p_monto * (SELECT usd_a_pyg FROM tipos_cambio ORDER BY fecha DESC LIMIT 1) END;
$$;

-- actualizado_en al día
CREATE OR REPLACE FUNCTION tocar_actualizado() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN NEW.actualizado_en := now(); RETURN NEW; END $$;
CREATE TRIGGER inmuebles_actualizado BEFORE UPDATE ON inmuebles FOR EACH ROW EXECUTE FUNCTION tocar_actualizado();
CREATE TRIGGER busquedas_actualizado BEFORE UPDATE ON busquedas FOR EACH ROW EXECUTE FUNCTION tocar_actualizado();
CREATE TRIGGER coincidencias_actualizado BEFORE UPDATE ON coincidencias FOR EACH ROW EXECUTE FUNCTION tocar_actualizado();
