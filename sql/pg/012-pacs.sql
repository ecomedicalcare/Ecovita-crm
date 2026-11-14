-- 012 · PACS: estudios (+ papelera), archivos, informes, plantillas, entregas y el módulo de imágenes anterior. Generado por tools/pg/generar.py desde la estructura del CRM: no editar a mano.

CREATE TABLE IF NOT EXISTS pacs.plantillas_categorias (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  modalidad      text,
  nombre         text,
  color          text,
  creado_por     bigint,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS plantillas_categorias_creado_por_idx ON pacs.plantillas_categorias (creado_por);

CREATE TABLE IF NOT EXISTS pacs.tipo_categoria (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  modalidad      text,
  tipo_estudio   text,
  categoria_id   bigint,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  UNIQUE (modalidad, tipo_estudio)
);
CREATE INDEX IF NOT EXISTS tipo_categoria_categoria_id_idx ON pacs.tipo_categoria (categoria_id);

CREATE TABLE IF NOT EXISTS pacs.plantillas_informe (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre               text,
  modalidad            text,
  tipo_estudio         text,
  clasificacion        text,
  tecnica_base         text,
  hallazgos_base       text,
  conclusion_base      text,
  recomendaciones_base text,
  activa               boolean,
  deleted_at           timestamptz,
  creado_por           bigint,
  creado_en            timestamptz,
  actualizado_en       timestamptz,
  orden                integer,
  deleted_by           bigint,
  motivo_borrado       text,
  legacy_refs          jsonb,
  papelera_datos       jsonb,
  legacy_id            bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS plantillas_informe_creado_por_idx ON pacs.plantillas_informe (creado_por);
DROP TRIGGER IF EXISTS plantillas_informe_tocar ON pacs.plantillas_informe;
CREATE TRIGGER plantillas_informe_tocar BEFORE UPDATE ON pacs.plantillas_informe FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS pacs.estudios (
  id                       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero_estudio           text,
  paciente_id              bigint,
  cita_id                  bigint,
  item_id                  bigint,
  medico_solicitante_id    bigint,
  medico_solicitante_texto text,
  medico_interpreta_id     bigint,
  modalidad                text,
  tipo_estudio             text,
  region_anatomica         text,
  indicacion_clinica       text,
  urgente                  boolean,
  estado                   text,
  prioridad                text,
  fecha_solicitud          timestamptz,
  fecha_realizacion        timestamptz,
  fecha_informe            timestamptz,
  fecha_entrega            timestamptz,
  equipo_utilizado         text,
  observaciones            text,
  notas_tecnico            text,
  total_imagenes           integer,
  imagenes_vigencia_dias   integer,
  imagenes_expires_at      timestamptz,
  creado_por               bigint,
  actualizado_por          bigint,
  deleted_at               timestamptz,
  creado_en                timestamptz,
  actualizado_en           timestamptz,
  deleted_by               bigint,
  motivo_borrado           text,
  legacy_refs              jsonb,
  papelera_datos           jsonb,
  legacy_id                bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS estudios_paciente_id_idx ON pacs.estudios (paciente_id);
CREATE INDEX IF NOT EXISTS estudios_cita_id_idx ON pacs.estudios (cita_id);
CREATE INDEX IF NOT EXISTS estudios_item_id_idx ON pacs.estudios (item_id);
CREATE INDEX IF NOT EXISTS estudios_medico_solicitante_id_idx ON pacs.estudios (medico_solicitante_id);
CREATE INDEX IF NOT EXISTS estudios_medico_interpreta_id_idx ON pacs.estudios (medico_interpreta_id);
CREATE INDEX IF NOT EXISTS estudios_creado_por_idx ON pacs.estudios (creado_por);
CREATE INDEX IF NOT EXISTS estudios_actualizado_por_idx ON pacs.estudios (actualizado_por);
DROP TRIGGER IF EXISTS estudios_tocar ON pacs.estudios;
CREATE TRIGGER estudios_tocar BEFORE UPDATE ON pacs.estudios FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS pacs.archivos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estudio_id      bigint,
  nombre_archivo  text,
  nombre_original text,
  ruta_relativa   text,
  tipo_mime       text,
  extension       text,
  tamano_bytes    integer,
  ancho_px        integer,
  alto_px         integer,
  es_clave        boolean,
  anotacion       text,
  orden           integer,
  subido_por      bigint,
  creado_en       timestamptz,
  deleted_at      timestamptz,
  deleted_by      bigint,
  motivo_borrado  text,
  legacy_refs     jsonb,
  papelera_datos  jsonb,
  legacy_tabla    text,
  legacy_id       bigint,
  UNIQUE (legacy_tabla, legacy_id)
);
CREATE INDEX IF NOT EXISTS archivos_estudio_id_idx ON pacs.archivos (estudio_id);
CREATE INDEX IF NOT EXISTS archivos_subido_por_idx ON pacs.archivos (subido_por);

CREATE TABLE IF NOT EXISTS pacs.informes (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estudio_id         bigint,
  medico_firmante_id bigint,
  plantilla_id       bigint,
  tecnica            text,
  hallazgos          text,
  conclusion         text,
  recomendaciones    text,
  estado_informe     text,
  firmado_en         timestamptz,
  version            integer,
  creado_por         bigint,
  actualizado_por    bigint,
  creado_en          timestamptz,
  actualizado_en     timestamptz,
  qr_token           text,
  token_pub          text,
  deleted_at         timestamptz,
  deleted_by         bigint,
  motivo_borrado     text,
  legacy_refs        jsonb,
  legacy_id          bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS informes_estudio_id_idx ON pacs.informes (estudio_id);
CREATE INDEX IF NOT EXISTS informes_medico_firmante_id_idx ON pacs.informes (medico_firmante_id);
CREATE INDEX IF NOT EXISTS informes_plantilla_id_idx ON pacs.informes (plantilla_id);
CREATE INDEX IF NOT EXISTS informes_creado_por_idx ON pacs.informes (creado_por);
CREATE INDEX IF NOT EXISTS informes_actualizado_por_idx ON pacs.informes (actualizado_por);
DROP TRIGGER IF EXISTS informes_tocar ON pacs.informes;
CREATE TRIGGER informes_tocar BEFORE UPDATE ON pacs.informes FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS pacs.informes_versiones (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  informe_id         bigint,
  estudio_id         bigint,
  version            integer,
  tecnica            text,
  hallazgos          text,
  conclusion         text,
  recomendaciones    text,
  medico_firmante_id bigint,
  estado_informe     text,
  firmado_en         timestamptz,
  guardado_por       bigint,
  motivo_cambio      text,
  creado_en          timestamptz,
  deleted_at         timestamptz,
  deleted_by         bigint,
  motivo_borrado     text,
  legacy_refs        jsonb,
  legacy_id          bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS informes_versiones_informe_id_idx ON pacs.informes_versiones (informe_id);
CREATE INDEX IF NOT EXISTS informes_versiones_estudio_id_idx ON pacs.informes_versiones (estudio_id);
CREATE INDEX IF NOT EXISTS informes_versiones_medico_firmante_id_idx ON pacs.informes_versiones (medico_firmante_id);
CREATE INDEX IF NOT EXISTS informes_versiones_guardado_por_idx ON pacs.informes_versiones (guardado_por);

CREATE TABLE IF NOT EXISTS pacs.entregas (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estudio_id     bigint,
  metodo         text,
  destino        text,
  realizado_por  bigint,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS entregas_estudio_id_idx ON pacs.entregas (estudio_id);
CREATE INDEX IF NOT EXISTS entregas_realizado_por_idx ON pacs.entregas (realizado_por);

CREATE TABLE IF NOT EXISTS pacs.ia_mensajes (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estudio_id     bigint,
  rol            text,
  contenido      text,
  proveedor      text,
  tokens         integer,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS ia_mensajes_estudio_id_idx ON pacs.ia_mensajes (estudio_id);

CREATE TABLE IF NOT EXISTS pacs.antiguo_categorias (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre            text,
  modalidad_default text,
  activa            boolean,
  orden             integer,
  creado_en         timestamptz,
  deleted_at        timestamptz,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_id         bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS pacs.antiguo_tipos_estudio (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  categoria_id   bigint,
  nombre         text,
  modalidad      text,
  activo         boolean,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS antiguo_tipos_estudio_categoria_id_idx ON pacs.antiguo_tipos_estudio (categoria_id);

CREATE TABLE IF NOT EXISTS pacs.antiguo_estudios (
  id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero_estudio          text,
  paciente_id             bigint,
  medico_solicitante_id   bigint,
  medico_externo_nombre   text,
  medico_interpretador_id bigint,
  cita_id                 bigint,
  estudio_tipo            text,
  modalidad               text,
  region_anatomica        text,
  estado                  text,
  fecha_solicitud         timestamptz,
  fecha_realizacion       timestamptz,
  fecha_informe           timestamptz,
  precio                  numeric(10,2),
  factura_id              bigint,
  notas_clinicas          text,
  urgente                 boolean,
  creado_por              bigint,
  creado_en               timestamptz,
  actualizado_en          timestamptz,
  deleted_at              timestamptz,
  deleted_by              bigint,
  motivo_borrado          text,
  legacy_refs             jsonb,
  legacy_id               bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS antiguo_estudios_paciente_id_idx ON pacs.antiguo_estudios (paciente_id);
CREATE INDEX IF NOT EXISTS antiguo_estudios_medico_solicitante_id_idx ON pacs.antiguo_estudios (medico_solicitante_id);
CREATE INDEX IF NOT EXISTS antiguo_estudios_medico_interpretador_id_idx ON pacs.antiguo_estudios (medico_interpretador_id);
CREATE INDEX IF NOT EXISTS antiguo_estudios_cita_id_idx ON pacs.antiguo_estudios (cita_id);
CREATE INDEX IF NOT EXISTS antiguo_estudios_factura_id_idx ON pacs.antiguo_estudios (factura_id);
CREATE INDEX IF NOT EXISTS antiguo_estudios_creado_por_idx ON pacs.antiguo_estudios (creado_por);
DROP TRIGGER IF EXISTS antiguo_estudios_tocar ON pacs.antiguo_estudios;
CREATE TRIGGER antiguo_estudios_tocar BEFORE UPDATE ON pacs.antiguo_estudios FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

-- Llaves foráneas (también las de tablas anteriores que apuntan a las de este archivo)

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plantillas_categorias_creado_por_fk') THEN
  ALTER TABLE pacs.plantillas_categorias ADD CONSTRAINT plantillas_categorias_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tipo_categoria_categoria_id_fk') THEN
  ALTER TABLE pacs.tipo_categoria ADD CONSTRAINT tipo_categoria_categoria_id_fk FOREIGN KEY (categoria_id) REFERENCES pacs.plantillas_categorias(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plantillas_informe_creado_por_fk') THEN
  ALTER TABLE pacs.plantillas_informe ADD CONSTRAINT plantillas_informe_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'estudios_paciente_id_fk') THEN
  ALTER TABLE pacs.estudios ADD CONSTRAINT estudios_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'estudios_cita_id_fk') THEN
  ALTER TABLE pacs.estudios ADD CONSTRAINT estudios_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'estudios_item_id_fk') THEN
  ALTER TABLE pacs.estudios ADD CONSTRAINT estudios_item_id_fk FOREIGN KEY (item_id) REFERENCES finanzas.items(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'estudios_medico_solicitante_id_fk') THEN
  ALTER TABLE pacs.estudios ADD CONSTRAINT estudios_medico_solicitante_id_fk FOREIGN KEY (medico_solicitante_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'estudios_medico_interpreta_id_fk') THEN
  ALTER TABLE pacs.estudios ADD CONSTRAINT estudios_medico_interpreta_id_fk FOREIGN KEY (medico_interpreta_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'estudios_creado_por_fk') THEN
  ALTER TABLE pacs.estudios ADD CONSTRAINT estudios_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'estudios_actualizado_por_fk') THEN
  ALTER TABLE pacs.estudios ADD CONSTRAINT estudios_actualizado_por_fk FOREIGN KEY (actualizado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'archivos_estudio_id_fk') THEN
  ALTER TABLE pacs.archivos ADD CONSTRAINT archivos_estudio_id_fk FOREIGN KEY (estudio_id) REFERENCES pacs.estudios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'archivos_subido_por_fk') THEN
  ALTER TABLE pacs.archivos ADD CONSTRAINT archivos_subido_por_fk FOREIGN KEY (subido_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'informes_estudio_id_fk') THEN
  ALTER TABLE pacs.informes ADD CONSTRAINT informes_estudio_id_fk FOREIGN KEY (estudio_id) REFERENCES pacs.estudios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'informes_medico_firmante_id_fk') THEN
  ALTER TABLE pacs.informes ADD CONSTRAINT informes_medico_firmante_id_fk FOREIGN KEY (medico_firmante_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'informes_plantilla_id_fk') THEN
  ALTER TABLE pacs.informes ADD CONSTRAINT informes_plantilla_id_fk FOREIGN KEY (plantilla_id) REFERENCES pacs.plantillas_informe(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'informes_creado_por_fk') THEN
  ALTER TABLE pacs.informes ADD CONSTRAINT informes_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'informes_actualizado_por_fk') THEN
  ALTER TABLE pacs.informes ADD CONSTRAINT informes_actualizado_por_fk FOREIGN KEY (actualizado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'informes_versiones_informe_id_fk') THEN
  ALTER TABLE pacs.informes_versiones ADD CONSTRAINT informes_versiones_informe_id_fk FOREIGN KEY (informe_id) REFERENCES pacs.informes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'informes_versiones_estudio_id_fk') THEN
  ALTER TABLE pacs.informes_versiones ADD CONSTRAINT informes_versiones_estudio_id_fk FOREIGN KEY (estudio_id) REFERENCES pacs.estudios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'informes_versiones_medico_firmante_id_fk') THEN
  ALTER TABLE pacs.informes_versiones ADD CONSTRAINT informes_versiones_medico_firmante_id_fk FOREIGN KEY (medico_firmante_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'informes_versiones_guardado_por_fk') THEN
  ALTER TABLE pacs.informes_versiones ADD CONSTRAINT informes_versiones_guardado_por_fk FOREIGN KEY (guardado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entregas_estudio_id_fk') THEN
  ALTER TABLE pacs.entregas ADD CONSTRAINT entregas_estudio_id_fk FOREIGN KEY (estudio_id) REFERENCES pacs.estudios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entregas_realizado_por_fk') THEN
  ALTER TABLE pacs.entregas ADD CONSTRAINT entregas_realizado_por_fk FOREIGN KEY (realizado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ia_mensajes_estudio_id_fk') THEN
  ALTER TABLE pacs.ia_mensajes ADD CONSTRAINT ia_mensajes_estudio_id_fk FOREIGN KEY (estudio_id) REFERENCES pacs.estudios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'antiguo_tipos_estudio_categoria_id_fk') THEN
  ALTER TABLE pacs.antiguo_tipos_estudio ADD CONSTRAINT antiguo_tipos_estudio_categoria_id_fk FOREIGN KEY (categoria_id) REFERENCES pacs.antiguo_categorias(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'antiguo_estudios_paciente_id_fk') THEN
  ALTER TABLE pacs.antiguo_estudios ADD CONSTRAINT antiguo_estudios_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'antiguo_estudios_medico_solicitante_id_fk') THEN
  ALTER TABLE pacs.antiguo_estudios ADD CONSTRAINT antiguo_estudios_medico_solicitante_id_fk FOREIGN KEY (medico_solicitante_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'antiguo_estudios_medico_interpretador_id_fk') THEN
  ALTER TABLE pacs.antiguo_estudios ADD CONSTRAINT antiguo_estudios_medico_interpretador_id_fk FOREIGN KEY (medico_interpretador_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'antiguo_estudios_cita_id_fk') THEN
  ALTER TABLE pacs.antiguo_estudios ADD CONSTRAINT antiguo_estudios_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'antiguo_estudios_factura_id_fk') THEN
  ALTER TABLE pacs.antiguo_estudios ADD CONSTRAINT antiguo_estudios_factura_id_fk FOREIGN KEY (factura_id) REFERENCES finanzas.facturas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'antiguo_estudios_creado_por_fk') THEN
  ALTER TABLE pacs.antiguo_estudios ADD CONSTRAINT antiguo_estudios_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;
