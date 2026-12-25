-- 112 · Ponche pon-2a: marcar desde el teléfono (aprobado por Carlos el 15-dic-2026, docs/propuesta-ponche.md D4, D6,
-- D8, D9, D12). Idempotente.

-- D4: un solo teléfono aprobado por empleado. El primero se aprueba solo; cambiarlo lo aprueba RR. HH.
-- `huella` es el SHA-256 de una llave al azar que guarda el teléfono (nunca la llave).
CREATE TABLE IF NOT EXISTS nomina.dispositivos_ponche (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id  bigint NOT NULL REFERENCES nomina.empleados(id),
  huella       text NOT NULL,
  nombre       text,
  estado       text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobado', 'revocado', 'rechazado')),
  creado_en    timestamptz NOT NULL DEFAULT now(),
  revisado_por bigint REFERENCES seguridad.usuarios(id),
  revisado_en  timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS dispositivos_ponche_aprobado_uq ON nomina.dispositivos_ponche (empleado_id) WHERE estado = 'aprobado';
CREATE UNIQUE INDEX IF NOT EXISTS dispositivos_ponche_huella_uq ON nomina.dispositivos_ponche (empleado_id, huella) WHERE estado IN ('pendiente', 'aprobado');

-- D8: marcas inmutables. `hora` es la del servidor; si la marca se hizo sin internet (D6) es la del teléfono, queda
-- `fuera_linea` y alguien la revisa. Una corrección aprobada (D12) entra como otra marca con `origen = 'ajuste'`.
CREATE TABLE IF NOT EXISTS nomina.marcas (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id   bigint NOT NULL REFERENCES nomina.empleados(id),
  tipo          text NOT NULL CHECK (tipo IN ('entrada', 'almuerzo', 'regreso', 'salida')),
  hora          timestamptz NOT NULL,
  hora_equipo   timestamptz,
  recibida_en   timestamptz NOT NULL DEFAULT now(),
  origen        text NOT NULL CHECK (origen IN ('movil', 'kiosco', 'reloj', 'ajuste')),
  dispositivo_id bigint REFERENCES nomina.dispositivos_ponche(id),
  sucursal_id   bigint REFERENCES finanzas.sucursales(id),
  lat           numeric(9,6),
  lng           numeric(9,6),
  distancia_m   integer,
  precision_m   integer,
  foto          text,
  fuera_linea   boolean NOT NULL DEFAULT false,
  ip            text,
  usuario_id    bigint REFERENCES seguridad.usuarios(id),
  ajuste_id     bigint,
  reemplaza_id  bigint REFERENCES nomina.marcas(id),
  revisada_por  bigint REFERENCES seguridad.usuarios(id),
  revisada_en   timestamptz
);
CREATE INDEX IF NOT EXISTS marcas_emp_hora_idx ON nomina.marcas (empleado_id, hora DESC);
CREATE INDEX IF NOT EXISTS marcas_hora_idx ON nomina.marcas (hora DESC);

-- Nadie borra ni cambia una marca: solo se anota quién revisó una marca hecha sin internet.
CREATE OR REPLACE FUNCTION nomina.marcas_inmutables() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Las marcas del ponche no se borran'; END IF;
  IF (to_jsonb(NEW) - 'revisada_por' - 'revisada_en') IS DISTINCT FROM (to_jsonb(OLD) - 'revisada_por' - 'revisada_en') THEN
    RAISE EXCEPTION 'Las marcas del ponche no se cambian: se corrigen con un ajuste';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS marcas_inmutables ON nomina.marcas;
CREATE TRIGGER marcas_inmutables BEFORE UPDATE OR DELETE ON nomina.marcas FOR EACH ROW EXECUTE FUNCTION nomina.marcas_inmutables();

-- D12: el empleado pide la corrección con su motivo; la aprueba otra persona que gestiona el ponche.
CREATE TABLE IF NOT EXISTS nomina.ajustes_marca (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id  bigint NOT NULL REFERENCES nomina.empleados(id),
  marca_id     bigint REFERENCES nomina.marcas(id),
  tipo         text NOT NULL CHECK (tipo IN ('entrada', 'almuerzo', 'regreso', 'salida')),
  hora         timestamptz NOT NULL,
  motivo       text NOT NULL,
  estado       text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobado', 'rechazado')),
  pedido_por   bigint REFERENCES seguridad.usuarios(id),
  pedido_en    timestamptz NOT NULL DEFAULT now(),
  revisado_por bigint REFERENCES seguridad.usuarios(id),
  revisado_en  timestamptz,
  nota         text
);
CREATE INDEX IF NOT EXISTS ajustes_marca_pend_idx ON nomina.ajustes_marca (estado, pedido_en DESC);
DO $$ BEGIN
  ALTER TABLE nomina.marcas ADD CONSTRAINT marcas_ajuste_fk FOREIGN KEY (ajuste_id) REFERENCES nomina.ajustes_marca(id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
