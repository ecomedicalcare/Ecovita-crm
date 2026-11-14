-- 011 · Documentos médicos: indicaciones, recetas, certificados, médico-legales, plantillas y catálogos. Generado por tools/pg/generar.py desde la estructura del CRM: no editar a mano.

CREATE TABLE IF NOT EXISTS documentos.medicamentos (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre_comercial    text,
  principio_activo    text,
  concentracion       text,
  forma_farmaceutica  text,
  laboratorio         text,
  categoria           text,
  dosis_usual         text,
  indicaciones        text,
  contraindicaciones  text,
  reacciones_adversas text,
  requiere_receta     boolean,
  es_controlado       boolean,
  activo              boolean,
  creado_en           timestamptz,
  fecha_actualizacion timestamptz,
  via_usual           text,
  frecuencia_usual    text,
  duracion_usual      text,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_id           bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS documentos.vademecum (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre_comercial    text,
  principio_activo    text,
  concentracion       text,
  forma_farmaceutica  text,
  laboratorio         text,
  categoria           text,
  indicaciones        text,
  contraindicaciones  text,
  reacciones_adversas text,
  dosis_usual         text,
  es_controlado       boolean,
  requiere_receta     boolean,
  activo              boolean,
  creado_en           timestamptz,
  actualizado_en      timestamptz,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_id           bigint UNIQUE
);
DROP TRIGGER IF EXISTS vademecum_tocar ON documentos.vademecum;
CREATE TRIGGER vademecum_tocar BEFORE UPDATE ON documentos.vademecum FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS documentos.indicacion_plantillas (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave          text,
  nombre         text,
  icono          text,
  texto          text,
  orden          integer,
  activo         boolean,
  creado_por     bigint,
  creado_en      timestamptz,
  color          text,
  simbolo        text,
  titulo         text,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS indicacion_plantillas_creado_por_idx ON documentos.indicacion_plantillas (creado_por);

CREATE TABLE IF NOT EXISTS documentos.indicaciones (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero_indicacion text,
  tipo              text,
  paciente_id       bigint,
  medico_usuario_id bigint,
  medico_ref_id     bigint,
  fecha_emision     date,
  fecha_vencimiento date,
  dias_vigencia     integer,
  cuerpo            text,
  qr_token          text,
  estado            text,
  veces_impresa     integer,
  fecha_impresion   timestamptz,
  creado_por        bigint,
  creado_en         timestamptz,
  actualizado_en    timestamptz,
  grupo             text,
  diagnostico       text,
  signos            text,
  deleted_at        timestamptz,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_refs       jsonb,
  papelera_datos    jsonb,
  legacy_id         bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS indicaciones_paciente_id_idx ON documentos.indicaciones (paciente_id);
CREATE INDEX IF NOT EXISTS indicaciones_medico_usuario_id_idx ON documentos.indicaciones (medico_usuario_id);
CREATE INDEX IF NOT EXISTS indicaciones_medico_ref_id_idx ON documentos.indicaciones (medico_ref_id);
CREATE INDEX IF NOT EXISTS indicaciones_creado_por_idx ON documentos.indicaciones (creado_por);
DROP TRIGGER IF EXISTS indicaciones_tocar ON documentos.indicaciones;
CREATE TRIGGER indicaciones_tocar BEFORE UPDATE ON documentos.indicaciones FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS documentos.indicacion_medicamentos (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  indicacion_id      bigint,
  vademecum_id       bigint,
  orden              integer,
  nombre_medicamento text,
  principio_activo   text,
  concentracion      text,
  forma_farmaceutica text,
  es_controlado      boolean,
  dosis              text,
  via_administracion text,
  frecuencia         text,
  duracion           text,
  cantidad_total     text,
  instrucciones_esp  text,
  creado_en          timestamptz,
  deleted_at         timestamptz,
  deleted_by         bigint,
  motivo_borrado     text,
  legacy_refs        jsonb,
  legacy_id          bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS indicacion_medicamentos_indicacion_id_idx ON documentos.indicacion_medicamentos (indicacion_id);
CREATE INDEX IF NOT EXISTS indicacion_medicamentos_vademecum_id_idx ON documentos.indicacion_medicamentos (vademecum_id);

CREATE TABLE IF NOT EXISTS documentos.indicacion_envios (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  indicacion_id  bigint,
  canal          text,
  destino        text,
  estado         text,
  detalle        text,
  enviado_por    bigint,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS indicacion_envios_indicacion_id_idx ON documentos.indicacion_envios (indicacion_id);
CREATE INDEX IF NOT EXISTS indicacion_envios_enviado_por_idx ON documentos.indicacion_envios (enviado_por);

CREATE TABLE IF NOT EXISTS documentos.recetas (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero_receta     text,
  paciente_id       bigint,
  medico_usuario_id bigint,
  medico_ref_id     bigint,
  consulta_id       bigint,
  historia_id       bigint,
  diagnostico       text,
  diagnostico_cie10 text,
  instrucciones     text,
  observaciones     text,
  fecha_emision     timestamptz,
  fecha_vencimiento date,
  dias_vigencia     integer,
  estado            text,
  fecha_impresion   timestamptz,
  veces_impresa     integer,
  fecha_anulacion   timestamptz,
  anulada_por       bigint,
  motivo_anulacion  text,
  qr_token          text,
  creado_por        bigint,
  actualizado_por   bigint,
  creado_en         timestamptz,
  actualizado_en    timestamptz,
  deleted_at        timestamptz,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_refs       jsonb,
  papelera_datos    jsonb,
  legacy_id         bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS recetas_paciente_id_idx ON documentos.recetas (paciente_id);
CREATE INDEX IF NOT EXISTS recetas_medico_usuario_id_idx ON documentos.recetas (medico_usuario_id);
CREATE INDEX IF NOT EXISTS recetas_medico_ref_id_idx ON documentos.recetas (medico_ref_id);
CREATE INDEX IF NOT EXISTS recetas_consulta_id_idx ON documentos.recetas (consulta_id);
CREATE INDEX IF NOT EXISTS recetas_historia_id_idx ON documentos.recetas (historia_id);
CREATE INDEX IF NOT EXISTS recetas_anulada_por_idx ON documentos.recetas (anulada_por);
CREATE INDEX IF NOT EXISTS recetas_creado_por_idx ON documentos.recetas (creado_por);
CREATE INDEX IF NOT EXISTS recetas_actualizado_por_idx ON documentos.recetas (actualizado_por);
DROP TRIGGER IF EXISTS recetas_tocar ON documentos.recetas;
CREATE TRIGGER recetas_tocar BEFORE UPDATE ON documentos.recetas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS documentos.receta_medicamentos (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  receta_id          bigint,
  vademecum_id       bigint,
  orden              integer,
  nombre_medicamento text,
  principio_activo   text,
  concentracion      text,
  forma_farmaceutica text,
  es_controlado      boolean,
  dosis              text,
  via_administracion text,
  frecuencia         text,
  duracion           text,
  cantidad_total     text,
  instrucciones_esp  text,
  creado_en          timestamptz,
  deleted_at         timestamptz,
  deleted_by         bigint,
  motivo_borrado     text,
  legacy_refs        jsonb,
  legacy_id          bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS receta_medicamentos_receta_id_idx ON documentos.receta_medicamentos (receta_id);
CREATE INDEX IF NOT EXISTS receta_medicamentos_vademecum_id_idx ON documentos.receta_medicamentos (vademecum_id);

CREATE TABLE IF NOT EXISTS documentos.receta_envios (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  receta_id      bigint,
  accion         text,
  descripcion    text,
  usuario_id     bigint,
  ip_address     text,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS receta_envios_receta_id_idx ON documentos.receta_envios (receta_id);
CREATE INDEX IF NOT EXISTS receta_envios_usuario_id_idx ON documentos.receta_envios (usuario_id);

CREATE TABLE IF NOT EXISTS documentos.certificado_plantillas (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo_certificado text,
  idioma           text,
  nombre           text,
  contenido_base   text,
  activo           boolean,
  creado_en        timestamptz,
  actualizado_en   timestamptz,
  deleted_at       timestamptz,
  deleted_by       bigint,
  motivo_borrado   text,
  legacy_id        bigint UNIQUE
);
DROP TRIGGER IF EXISTS certificado_plantillas_tocar ON documentos.certificado_plantillas;
CREATE TRIGGER certificado_plantillas_tocar BEFORE UPDATE ON documentos.certificado_plantillas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS documentos.certificados (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero_certificado    text,
  paciente_id           bigint,
  empresa_id            bigint,
  evaluacion_id         bigint,
  renovado_de_id        bigint,
  medico_usuario_id     bigint,
  tipo_certificado      text,
  idioma_certificado    text,
  diagnostico           text,
  reposo_dias           integer,
  fecha_inicio          date,
  fecha_fin             date,
  observaciones         text,
  apto                  boolean,
  justificacion_no_apto text,
  fecha_emision         timestamptz,
  estado                text,
  motivo_anulacion      text,
  fecha_anulacion       timestamptz,
  qr_token              text,
  pdf_hash              text,
  pdf_generado_en       timestamptz,
  pdf_ruta              text,
  codigo_corto          text,
  dias_vigencia         integer,
  fecha_vencimiento     date,
  creado_en             timestamptz,
  actualizado_en        timestamptz,
  texto_personalizado   text,
  sv_ta_sistolica       integer,
  sv_ta_diastolica      integer,
  sv_fc                 integer,
  sv_resp               integer,
  sv_peso               numeric(5,1),
  sv_peso_unidad        text,
  sv_talla              numeric(5,1),
  medico_ref_id         bigint,
  medico_cofirmante_id  bigint,
  sv_incluir_en_pdf     boolean,
  deleted_at            timestamptz,
  deleted_by            bigint,
  motivo_borrado        text,
  legacy_refs           jsonb,
  papelera_datos        jsonb,
  legacy_tabla          text,
  legacy_id             bigint,
  UNIQUE (legacy_tabla, legacy_id)
);
CREATE INDEX IF NOT EXISTS certificados_paciente_id_idx ON documentos.certificados (paciente_id);
CREATE INDEX IF NOT EXISTS certificados_empresa_id_idx ON documentos.certificados (empresa_id);
CREATE INDEX IF NOT EXISTS certificados_evaluacion_id_idx ON documentos.certificados (evaluacion_id);
CREATE INDEX IF NOT EXISTS certificados_renovado_de_id_idx ON documentos.certificados (renovado_de_id);
CREATE INDEX IF NOT EXISTS certificados_medico_usuario_id_idx ON documentos.certificados (medico_usuario_id);
CREATE INDEX IF NOT EXISTS certificados_medico_ref_id_idx ON documentos.certificados (medico_ref_id);
CREATE INDEX IF NOT EXISTS certificados_medico_cofirmante_id_idx ON documentos.certificados (medico_cofirmante_id);
DROP TRIGGER IF EXISTS certificados_tocar ON documentos.certificados;
CREATE TRIGGER certificados_tocar BEFORE UPDATE ON documentos.certificados FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS documentos.certificado_envios (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  certificado_id bigint,
  canal          text,
  destino        text,
  ok             boolean,
  detalle        text,
  enviado_por    bigint,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS certificado_envios_certificado_id_idx ON documentos.certificado_envios (certificado_id);
CREATE INDEX IF NOT EXISTS certificado_envios_enviado_por_idx ON documentos.certificado_envios (enviado_por);

CREATE TABLE IF NOT EXISTS documentos.certificado_historial (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  certificado_id bigint,
  usuario_id     bigint,
  campo          text,
  valor_anterior text,
  valor_nuevo    text,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS certificado_historial_certificado_id_idx ON documentos.certificado_historial (certificado_id);
CREATE INDEX IF NOT EXISTS certificado_historial_usuario_id_idx ON documentos.certificado_historial (usuario_id);

CREATE TABLE IF NOT EXISTS documentos.medico_legal_plantillas (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug             text,
  nombre           text,
  descripcion      text,
  contenido_html   text,
  version          text,
  activo           boolean,
  obligatorio      boolean,
  orden            integer,
  creado_en        timestamptz,
  actualizado_en   timestamptz,
  creado_por       bigint,
  puntos_confirmar text,
  requiere_lectura boolean,
  palabras_clave   text,
  deleted_at       timestamptz,
  deleted_by       bigint,
  motivo_borrado   text,
  legacy_refs      jsonb,
  legacy_id        bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS medico_legal_plantillas_creado_por_idx ON documentos.medico_legal_plantillas (creado_por);
DROP TRIGGER IF EXISTS medico_legal_plantillas_tocar ON documentos.medico_legal_plantillas;
CREATE TRIGGER medico_legal_plantillas_tocar BEFORE UPDATE ON documentos.medico_legal_plantillas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS documentos.medico_legales (
  id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  paciente_id             bigint,
  template_id             bigint,
  evaluacion_id           bigint,
  medico_id               bigint,
  firma_paciente          text,
  firma_medico            text,
  nombre_paciente_firmado text,
  procedimiento           text,
  fecha_firma             timestamptz,
  pdf_path                text,
  ip_firmante             text,
  user_agent_firmante     text,
  estado                  text,
  creado_en               timestamptz,
  creado_por              bigint,
  deleted_at              timestamptz,
  contenido_snapshot      text,
  hash_integridad         text,
  modo_firma              text,
  lectura_seg             integer,
  puntos_confirmados      text,
  firmante_tipo           text,
  firmante_nombre         text,
  firmante_cedula         text,
  firmante_parentesco     text,
  testigo_nombre          text,
  testigo_cedula          text,
  firma_testigo           text,
  revocado_at             timestamptz,
  revocado_motivo         text,
  revocado_por            bigint,
  anulado_at              timestamptz,
  anulado_motivo          text,
  anulado_por             bigint,
  deleted_by              bigint,
  motivo_borrado          text,
  legacy_refs             jsonb,
  legacy_id               bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS medico_legales_paciente_id_idx ON documentos.medico_legales (paciente_id);
CREATE INDEX IF NOT EXISTS medico_legales_template_id_idx ON documentos.medico_legales (template_id);
CREATE INDEX IF NOT EXISTS medico_legales_evaluacion_id_idx ON documentos.medico_legales (evaluacion_id);
CREATE INDEX IF NOT EXISTS medico_legales_medico_id_idx ON documentos.medico_legales (medico_id);
CREATE INDEX IF NOT EXISTS medico_legales_creado_por_idx ON documentos.medico_legales (creado_por);
CREATE INDEX IF NOT EXISTS medico_legales_revocado_por_idx ON documentos.medico_legales (revocado_por);
CREATE INDEX IF NOT EXISTS medico_legales_anulado_por_idx ON documentos.medico_legales (anulado_por);

CREATE TABLE IF NOT EXISTS documentos.medico_legal_eventos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  doc_id         bigint,
  tipo           text,
  detalle        text,
  usuario_id     bigint,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS medico_legal_eventos_doc_id_idx ON documentos.medico_legal_eventos (doc_id);
CREATE INDEX IF NOT EXISTS medico_legal_eventos_usuario_id_idx ON documentos.medico_legal_eventos (usuario_id);

-- Llaves foráneas (también las de tablas anteriores que apuntan a las de este archivo)

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicacion_plantillas_creado_por_fk') THEN
  ALTER TABLE documentos.indicacion_plantillas ADD CONSTRAINT indicacion_plantillas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicaciones_paciente_id_fk') THEN
  ALTER TABLE documentos.indicaciones ADD CONSTRAINT indicaciones_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicaciones_medico_usuario_id_fk') THEN
  ALTER TABLE documentos.indicaciones ADD CONSTRAINT indicaciones_medico_usuario_id_fk FOREIGN KEY (medico_usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicaciones_medico_ref_id_fk') THEN
  ALTER TABLE documentos.indicaciones ADD CONSTRAINT indicaciones_medico_ref_id_fk FOREIGN KEY (medico_ref_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicaciones_creado_por_fk') THEN
  ALTER TABLE documentos.indicaciones ADD CONSTRAINT indicaciones_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicacion_medicamentos_indicacion_id_fk') THEN
  ALTER TABLE documentos.indicacion_medicamentos ADD CONSTRAINT indicacion_medicamentos_indicacion_id_fk FOREIGN KEY (indicacion_id) REFERENCES documentos.indicaciones(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicacion_medicamentos_vademecum_id_fk') THEN
  ALTER TABLE documentos.indicacion_medicamentos ADD CONSTRAINT indicacion_medicamentos_vademecum_id_fk FOREIGN KEY (vademecum_id) REFERENCES documentos.vademecum(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicacion_envios_indicacion_id_fk') THEN
  ALTER TABLE documentos.indicacion_envios ADD CONSTRAINT indicacion_envios_indicacion_id_fk FOREIGN KEY (indicacion_id) REFERENCES documentos.indicaciones(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicacion_envios_enviado_por_fk') THEN
  ALTER TABLE documentos.indicacion_envios ADD CONSTRAINT indicacion_envios_enviado_por_fk FOREIGN KEY (enviado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recetas_paciente_id_fk') THEN
  ALTER TABLE documentos.recetas ADD CONSTRAINT recetas_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recetas_medico_usuario_id_fk') THEN
  ALTER TABLE documentos.recetas ADD CONSTRAINT recetas_medico_usuario_id_fk FOREIGN KEY (medico_usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recetas_medico_ref_id_fk') THEN
  ALTER TABLE documentos.recetas ADD CONSTRAINT recetas_medico_ref_id_fk FOREIGN KEY (medico_ref_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recetas_consulta_id_fk') THEN
  ALTER TABLE documentos.recetas ADD CONSTRAINT recetas_consulta_id_fk FOREIGN KEY (consulta_id) REFERENCES clinico.hc_consultas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recetas_historia_id_fk') THEN
  ALTER TABLE documentos.recetas ADD CONSTRAINT recetas_historia_id_fk FOREIGN KEY (historia_id) REFERENCES clinico.historias_clinicas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recetas_anulada_por_fk') THEN
  ALTER TABLE documentos.recetas ADD CONSTRAINT recetas_anulada_por_fk FOREIGN KEY (anulada_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recetas_creado_por_fk') THEN
  ALTER TABLE documentos.recetas ADD CONSTRAINT recetas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recetas_actualizado_por_fk') THEN
  ALTER TABLE documentos.recetas ADD CONSTRAINT recetas_actualizado_por_fk FOREIGN KEY (actualizado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'receta_medicamentos_receta_id_fk') THEN
  ALTER TABLE documentos.receta_medicamentos ADD CONSTRAINT receta_medicamentos_receta_id_fk FOREIGN KEY (receta_id) REFERENCES documentos.recetas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'receta_medicamentos_vademecum_id_fk') THEN
  ALTER TABLE documentos.receta_medicamentos ADD CONSTRAINT receta_medicamentos_vademecum_id_fk FOREIGN KEY (vademecum_id) REFERENCES documentos.vademecum(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'receta_envios_receta_id_fk') THEN
  ALTER TABLE documentos.receta_envios ADD CONSTRAINT receta_envios_receta_id_fk FOREIGN KEY (receta_id) REFERENCES documentos.recetas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'receta_envios_usuario_id_fk') THEN
  ALTER TABLE documentos.receta_envios ADD CONSTRAINT receta_envios_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificados_paciente_id_fk') THEN
  ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificados_empresa_id_fk') THEN
  ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_empresa_id_fk FOREIGN KEY (empresa_id) REFERENCES ocupacional.empresas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificados_evaluacion_id_fk') THEN
  ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_evaluacion_id_fk FOREIGN KEY (evaluacion_id) REFERENCES clinico.evaluaciones(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificados_renovado_de_id_fk') THEN
  ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_renovado_de_id_fk FOREIGN KEY (renovado_de_id) REFERENCES documentos.certificados(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificados_medico_usuario_id_fk') THEN
  ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_medico_usuario_id_fk FOREIGN KEY (medico_usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificados_medico_ref_id_fk') THEN
  ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_medico_ref_id_fk FOREIGN KEY (medico_ref_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificados_medico_cofirmante_id_fk') THEN
  ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_medico_cofirmante_id_fk FOREIGN KEY (medico_cofirmante_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificado_envios_certificado_id_fk') THEN
  ALTER TABLE documentos.certificado_envios ADD CONSTRAINT certificado_envios_certificado_id_fk FOREIGN KEY (certificado_id) REFERENCES documentos.certificados(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificado_envios_enviado_por_fk') THEN
  ALTER TABLE documentos.certificado_envios ADD CONSTRAINT certificado_envios_enviado_por_fk FOREIGN KEY (enviado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificado_historial_certificado_id_fk') THEN
  ALTER TABLE documentos.certificado_historial ADD CONSTRAINT certificado_historial_certificado_id_fk FOREIGN KEY (certificado_id) REFERENCES documentos.certificados(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificado_historial_usuario_id_fk') THEN
  ALTER TABLE documentos.certificado_historial ADD CONSTRAINT certificado_historial_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legal_plantillas_creado_por_fk') THEN
  ALTER TABLE documentos.medico_legal_plantillas ADD CONSTRAINT medico_legal_plantillas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legales_paciente_id_fk') THEN
  ALTER TABLE documentos.medico_legales ADD CONSTRAINT medico_legales_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legales_template_id_fk') THEN
  ALTER TABLE documentos.medico_legales ADD CONSTRAINT medico_legales_template_id_fk FOREIGN KEY (template_id) REFERENCES documentos.medico_legal_plantillas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legales_evaluacion_id_fk') THEN
  ALTER TABLE documentos.medico_legales ADD CONSTRAINT medico_legales_evaluacion_id_fk FOREIGN KEY (evaluacion_id) REFERENCES clinico.evaluaciones(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legales_medico_id_fk') THEN
  ALTER TABLE documentos.medico_legales ADD CONSTRAINT medico_legales_medico_id_fk FOREIGN KEY (medico_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legales_creado_por_fk') THEN
  ALTER TABLE documentos.medico_legales ADD CONSTRAINT medico_legales_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legales_revocado_por_fk') THEN
  ALTER TABLE documentos.medico_legales ADD CONSTRAINT medico_legales_revocado_por_fk FOREIGN KEY (revocado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legales_anulado_por_fk') THEN
  ALTER TABLE documentos.medico_legales ADD CONSTRAINT medico_legales_anulado_por_fk FOREIGN KEY (anulado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legal_eventos_doc_id_fk') THEN
  ALTER TABLE documentos.medico_legal_eventos ADD CONSTRAINT medico_legal_eventos_doc_id_fk FOREIGN KEY (doc_id) REFERENCES documentos.medico_legales(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medico_legal_eventos_usuario_id_fk') THEN
  ALTER TABLE documentos.medico_legal_eventos ADD CONSTRAINT medico_legal_eventos_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;
