-- Inmoclic · Panel de administración
-- Moderación de inmuebles con historial, y registro de intentos de ingreso al panel (límite contra fuerza bruta).

ALTER TABLE inmuebles ADD COLUMN IF NOT EXISTS motivo_rechazo text;
ALTER TABLE inmuebles ADD COLUMN IF NOT EXISTS moderado_en timestamptz;

CREATE TABLE IF NOT EXISTS moderaciones (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inmueble_id     bigint NOT NULL REFERENCES inmuebles(id) ON DELETE CASCADE,
  estado_anterior estado_inmueble NOT NULL,
  estado_nuevo    estado_inmueble NOT NULL,
  motivo          text,
  zona_id         int REFERENCES zonas(id),          -- si moderación completó la zona al aprobar
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS moderaciones_inmueble ON moderaciones (inmueble_id, creado_en DESC);

CREATE TABLE IF NOT EXISTS admin_intentos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip              text NOT NULL,
  ok              boolean NOT NULL,
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_intentos_ip ON admin_intentos (ip, creado_en);

-- Igual que el resto: RLS activo y sin acceso para los roles públicos de Supabase.
ALTER TABLE moderaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_intentos ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON moderaciones, admin_intentos FROM anon, authenticated';
  END IF;
END $$;
