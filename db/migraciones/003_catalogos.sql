-- Inmoclic · Catálogos iniciales (lanzamiento: Asunción y Gran Asunción)
-- Los nombres coinciden con las opciones de los formularios de la web.

INSERT INTO tipos_inmueble (clave, nombre, usa_dormitorios, usa_banos, usa_rubro) VALUES
  ('casa', 'Casa', true, true, false),
  ('departamento', 'Departamento', true, true, false),
  ('duplex', 'Dúplex', true, true, false),
  ('terreno', 'Terreno', false, false, false),
  ('local', 'Local', false, true, true);

INSERT INTO rubros (clave, nombre) VALUES
  ('comercio', 'Comercio o tienda'),
  ('gastronomia', 'Gastronomía'),
  ('oficina', 'Oficina'),
  ('consultorio', 'Consultorio o clínica'),
  ('deposito', 'Depósito o logística'),
  ('showroom', 'Showroom'),
  ('otro', 'Otro');

INSERT INTO caracteristicas (clave, nombre, aplica_a, aplica_tipos) VALUES
  ('cochera', 'Cochera', NULL, NULL),
  ('patio', 'Patio', NULL, '{casa,departamento,duplex}'),
  ('piscina', 'Piscina', NULL, '{casa,departamento,duplex}'),
  ('quincho', 'Quincho', NULL, '{casa,departamento,duplex}'),
  ('seguridad', 'Seguridad 24 h', NULL, '{casa,departamento,duplex}'),
  ('amoblado', 'Amoblado', 'alquiler', NULL),
  ('mascotas', 'Acepta mascotas', 'alquiler', NULL),
  ('aire', 'Aire acondicionado', NULL, NULL),
  ('esquina', 'Esquina', NULL, '{terreno,local}'),
  ('agua_luz', 'Agua y luz', NULL, '{terreno}'),
  ('asfalto', 'Calle asfaltada', NULL, '{terreno}'),
  ('titulo', 'Título al día', 'venta', '{terreno}'),
  ('muro', 'Con muro', NULL, '{terreno}'),
  ('vidriera', 'Vidriera a la calle', NULL, '{local}'),
  ('estacionamiento', 'Estacionamiento', NULL, '{local}'),
  ('avenida', 'Sobre avenida', NULL, '{local}'),
  ('deposito', 'Depósito', NULL, '{local}');

-- Cotización inicial de referencia. Actualizar desde el panel de Supabase (tabla tipos_cambio).
INSERT INTO tipos_cambio (fecha, usd_a_pyg) VALUES ('2026-12-01', 7100);

-- Zonas: departamento > ciudad > barrio
INSERT INTO zonas (nombre, nivel) VALUES ('Asunción', 'departamento'), ('Central', 'departamento');

INSERT INTO zonas (nombre, nivel, padre_id)
SELECT c.nombre, 'ciudad', d.id
FROM (VALUES ('Asunción', 'Asunción'),
             ('Luque', 'Central'), ('San Lorenzo', 'Central'), ('Lambaré', 'Central'),
             ('Fernando de la Mora', 'Central'), ('Mariano Roque Alonso', 'Central'),
             ('Capiatá', 'Central'), ('Ñemby', 'Central'), ('Limpio', 'Central'),
             ('Villa Elisa', 'Central'), ('San Antonio', 'Central')) AS c(nombre, depto)
JOIN zonas d ON d.nombre = c.depto AND d.nivel = 'departamento';

INSERT INTO zonas (nombre, nivel, padre_id)
SELECT b.nombre, 'barrio', c.id
FROM (VALUES ('Villa Morra'), ('Recoleta'), ('Carmelitas'), ('Las Lomas'), ('Las Mercedes'),
             ('Mburucuyá'), ('Los Laureles'), ('Herrera'), ('Sajonia'), ('San Vicente'),
             ('Ycuá Satí'), ('Manorá'), ('Jara'), ('Mariscal López'), ('Mariscal Estigarribia'),
             ('Ciudad Nueva'), ('San Cristóbal'), ('Villa Aurelia'), ('Santísima Trinidad'),
             ('Madame Lynch'), ('Centro'), ('Santa María'), ('Seminario'), ('Hipódromo')) AS b(nombre)
JOIN zonas c ON c.nombre = 'Asunción' AND c.nivel = 'ciudad';
