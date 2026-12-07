-- 081 · fin-13a · Factura primero (docs/plan-finanzas.md fin-13, docs/auditoria/flujo-6-clinico.md §9.1). Solo la base:
-- nada la usa todavía para bloquear (13b–13d entran apagadas con la configuración fin13_activo). Idempotente.

-- 1) Qué servicio clínico genera cada ítem: por subcategoría, con excepción por ítem (NULL = el de su subcategoría).
ALTER TABLE finanzas.item_subcategorias ADD COLUMN IF NOT EXISTS servicio_clinico text;
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS servicio_clinico text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'item_subcategorias_servicio_ck') THEN
    ALTER TABLE finanzas.item_subcategorias ADD CONSTRAINT item_subcategorias_servicio_ck CHECK (servicio_clinico IS NULL
      OR servicio_clinico IN ('ninguno', 'imagen', 'evaluacion', 'consulta', 'certificado', 'laboratorio'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_servicio_ck') THEN
    ALTER TABLE finanzas.items ADD CONSTRAINT items_servicio_ck CHECK (servicio_clinico IS NULL
      OR servicio_clinico IN ('ninguno', 'imagen', 'evaluacion', 'consulta', 'certificado', 'laboratorio'));
  END IF;
END $$;
-- Valor inicial desde lo que ya decide hoy (modalidad PACS y «genera evaluación»); «consulta» y «certificado» los marca
-- Carlos en Ítems.
UPDATE finanzas.item_subcategorias SET servicio_clinico = CASE
    WHEN upper(trim(coalesce(pacs_modalidad, ''))) <> '' THEN 'imagen'
    WHEN coalesce(genera_evaluacion, false) THEN 'evaluacion'
    ELSE 'ninguno' END
  WHERE servicio_clinico IS NULL;

-- 2) La línea sabe de qué estudio de la cita sale; la cortesía lleva motivo y quién la autorizó (D3).
ALTER TABLE ventas.lineas ADD COLUMN IF NOT EXISTS cita_estudio_id bigint REFERENCES agenda.cita_estudios (id);
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS cortesia_motivo text;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS cortesia_por bigint REFERENCES seguridad.usuarios (id);

-- 3) Crédito aprobado (empresa, ARS o convenio): su factura con saldo cuenta como cubierta (13f).
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS credito_aprobado boolean NOT NULL DEFAULT false;
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS credito_aprobado_por bigint REFERENCES seguridad.usuarios (id);
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS credito_aprobado_en timestamptz;

-- 4) La orden clínica: una por línea de factura y unidad, una por estudio cubierto por la ARS o una urgencia sin factura.
CREATE TABLE IF NOT EXISTS clinico.ordenes (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  servicio           text NOT NULL CHECK (servicio IN ('imagen', 'evaluacion', 'consulta', 'certificado', 'laboratorio')),
  origen             text NOT NULL CHECK (origen IN ('factura', 'ars', 'sin_factura')),
  paciente_id        bigint NOT NULL REFERENCES clinico.pacientes (id),
  cita_id            bigint REFERENCES agenda.citas (id),
  cita_estudio_id    bigint REFERENCES agenda.cita_estudios (id),
  item_id            bigint REFERENCES finanzas.items (id),
  factura_id         bigint REFERENCES ventas.documentos (id),
  factura_linea_id   bigint REFERENCES ventas.lineas (id),
  unidad             smallint NOT NULL DEFAULT 1 CHECK (unidad >= 1),
  ars_reclamo_id     bigint REFERENCES finanzas.ars_reclamos (id),
  estado             text NOT NULL DEFAULT 'solicitado'
                     CHECK (estado IN ('solicitado', 'en_proceso', 'informado', 'entregado', 'anulada')),
  por_facturar       boolean NOT NULL DEFAULT false,
  urgente            boolean NOT NULL DEFAULT false,
  motivo_sin_factura text,
  autorizado_por     bigint REFERENCES seguridad.usuarios (id),
  anulada_en         timestamptz,
  anulada_por        bigint REFERENCES seguridad.usuarios (id),
  motivo_anulacion   text,
  creado_por         bigint REFERENCES seguridad.usuarios (id),
  creado_en          timestamptz NOT NULL DEFAULT now(),
  actualizado_en     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ordenes_factura_ck CHECK (origen <> 'factura' OR (factura_id IS NOT NULL AND factura_linea_id IS NOT NULL)),
  CONSTRAINT ordenes_ars_ck CHECK (origen <> 'ars' OR cita_estudio_id IS NOT NULL),
  CONSTRAINT ordenes_sin_factura_ck CHECK (origen <> 'sin_factura'
    OR (length(btrim(coalesce(motivo_sin_factura, ''))) >= 10 AND autorizado_por IS NOT NULL)),
  CONSTRAINT ordenes_por_facturar_ck CHECK (NOT por_facturar OR (origen = 'sin_factura' AND factura_id IS NULL))
);
-- Una línea (y unidad) = una orden vigente; un estudio cubierto por la ARS = una orden vigente (I1).
CREATE UNIQUE INDEX IF NOT EXISTS ordenes_linea_uq ON clinico.ordenes (factura_linea_id, unidad)
  WHERE factura_linea_id IS NOT NULL AND estado <> 'anulada';
CREATE UNIQUE INDEX IF NOT EXISTS ordenes_ars_uq ON clinico.ordenes (cita_estudio_id) WHERE origen = 'ars' AND estado <> 'anulada';
CREATE INDEX IF NOT EXISTS ordenes_por_facturar_idx ON clinico.ordenes (creado_en) WHERE por_facturar AND estado <> 'anulada';
CREATE INDEX IF NOT EXISTS ordenes_paciente_idx ON clinico.ordenes (paciente_id, estado);
CREATE INDEX IF NOT EXISTS ordenes_factura_idx ON clinico.ordenes (factura_id);
CREATE INDEX IF NOT EXISTS ordenes_cita_idx ON clinico.ordenes (cita_id);
DROP TRIGGER IF EXISTS ordenes_tocar ON clinico.ordenes;
CREATE TRIGGER ordenes_tocar BEFORE UPDATE ON clinico.ordenes FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

-- 5) Cada módulo apunta a su orden: una orden = un registro.
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS orden_id bigint REFERENCES clinico.ordenes (id);
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS orden_id bigint REFERENCES clinico.ordenes (id);
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS orden_id bigint REFERENCES clinico.ordenes (id);
ALTER TABLE clinico.hc_consultas ADD COLUMN IF NOT EXISTS orden_id bigint REFERENCES clinico.ordenes (id);
CREATE UNIQUE INDEX IF NOT EXISTS estudios_orden_uq ON pacs.estudios (orden_id) WHERE orden_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS evaluaciones_orden_uq ON clinico.evaluaciones (orden_id)
  WHERE orden_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS certificados_orden_uq ON documentos.certificados (orden_id)
  WHERE orden_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS hc_consultas_orden_uq ON clinico.hc_consultas (orden_id)
  WHERE orden_id IS NOT NULL AND deleted_at IS NULL;
