-- 010 · Historia clínica, evaluaciones médicas, notas de evolución y correos a empresas. Generado por tools/pg/generar.py desde la estructura del CRM: no editar a mano.

CREATE TABLE IF NOT EXISTS clinico.historias_clinicas (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  paciente_id         bigint,
  numero_expediente   text,
  tipo_sangre         text,
  ocupacion           text,
  nivel_educativo     text,
  estado_civil        text,
  religion            text,
  seguro_medico       text,
  numero_poliza       text,
  observaciones       text,
  creado_por          bigint,
  actualizado_por     bigint,
  creado_en           timestamptz,
  actualizado_en      timestamptz,
  secciones_no_aplica jsonb,
  medico_ref_id       bigint,
  contacto_nombre     text,
  contacto_telefono   text,
  contacto_parentesco text,
  acompanante         text,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS historias_clinicas_paciente_id_idx ON clinico.historias_clinicas (paciente_id);
CREATE INDEX IF NOT EXISTS historias_clinicas_creado_por_idx ON clinico.historias_clinicas (creado_por);
CREATE INDEX IF NOT EXISTS historias_clinicas_actualizado_por_idx ON clinico.historias_clinicas (actualizado_por);
CREATE INDEX IF NOT EXISTS historias_clinicas_medico_ref_id_idx ON clinico.historias_clinicas (medico_ref_id);
DROP TRIGGER IF EXISTS historias_clinicas_tocar ON clinico.historias_clinicas;
CREATE TRIGGER historias_clinicas_tocar BEFORE UPDATE ON clinico.historias_clinicas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS clinico.hc_consultas (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  historia_clinica_id   bigint,
  cita_id               bigint,
  motivo_consulta       text,
  enfermedad_actual     text,
  tiempo_evolucion      text,
  examen_fisico         text,
  diagnostico_cie10     text,
  diagnostico_nombre    text,
  diagnosticos_otros    text,
  tipo_diagnostico      text,
  plan_tratamiento      text,
  indicaciones          text,
  proximo_control       date,
  medico_id             bigint,
  especialidad          text,
  fecha_consulta        timestamptz,
  creado_en             timestamptz,
  actualizado_en        timestamptz,
  tipo_consulta         text,
  estado                text,
  notas_privadas        text,
  examen_sistemas       text,
  revision_sistemas     text,
  tratamientos_borrador text,
  creado_por            bigint,
  cerrada_en            timestamptz,
  cerrada_por           bigint,
  deleted_at            timestamptz,
  deleted_by            integer,
  motivo_borrado        text,
  legacy_refs           jsonb,
  legacy_id             bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS hc_consultas_historia_clinica_id_idx ON clinico.hc_consultas (historia_clinica_id);
CREATE INDEX IF NOT EXISTS hc_consultas_cita_id_idx ON clinico.hc_consultas (cita_id);
CREATE INDEX IF NOT EXISTS hc_consultas_medico_id_idx ON clinico.hc_consultas (medico_id);
CREATE INDEX IF NOT EXISTS hc_consultas_creado_por_idx ON clinico.hc_consultas (creado_por);
CREATE INDEX IF NOT EXISTS hc_consultas_cerrada_por_idx ON clinico.hc_consultas (cerrada_por);
DROP TRIGGER IF EXISTS hc_consultas_tocar ON clinico.hc_consultas;
CREATE TRIGGER hc_consultas_tocar BEFORE UPDATE ON clinico.hc_consultas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS clinico.hc_signos_vitales (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  consulta_id         bigint,
  presion_sistolica   integer,
  presion_diastolica  integer,
  frecuencia_cardiaca integer,
  frecuencia_resp     integer,
  temperatura         numeric(4,1),
  saturacion_o2       integer,
  peso                numeric(5,1),
  talla               numeric(5,1),
  imc                 numeric(4,1),
  glucosa             integer,
  perimetro_abdominal numeric(5,1),
  tomados_en          timestamptz,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS hc_signos_vitales_consulta_id_idx ON clinico.hc_signos_vitales (consulta_id);

CREATE TABLE IF NOT EXISTS clinico.hc_adendas (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  consulta_id    bigint,
  texto          text,
  autor_id       bigint,
  autor_nombre   text,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS hc_adendas_consulta_id_idx ON clinico.hc_adendas (consulta_id);
CREATE INDEX IF NOT EXISTS hc_adendas_autor_id_idx ON clinico.hc_adendas (autor_id);

CREATE TABLE IF NOT EXISTS clinico.hc_alergias (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  historia_clinica_id bigint,
  tipo                text,
  agente              text,
  reaccion            text,
  severidad           text,
  confirmada          boolean,
  fecha_deteccion     date,
  notas               text,
  creado_en           timestamptz,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS hc_alergias_historia_clinica_id_idx ON clinico.hc_alergias (historia_clinica_id);

CREATE TABLE IF NOT EXISTS clinico.hc_antecedentes_personales (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  historia_clinica_id   bigint,
  hipertension          boolean,
  diabetes              boolean,
  asma                  boolean,
  cardiopatia           boolean,
  epilepsia             boolean,
  enf_renal             boolean,
  enf_hepatica          boolean,
  enf_tiroidea          boolean,
  cancer                boolean,
  vih                   boolean,
  otras_enfermedades    text,
  cirugias_previas      text,
  num_embarazos         integer,
  num_partos            integer,
  num_cesareas          integer,
  num_abortos           integer,
  fecha_ultima_regla    date,
  metodo_anticonceptivo text,
  fuma                  boolean,
  consume_alcohol       boolean,
  consume_drogas        boolean,
  habitos_detalle       text,
  hospitalizaciones     text,
  actualizado_en        timestamptz,
  traumaticos           text,
  transfusiones         text,
  deleted_at            timestamptz,
  deleted_by            bigint,
  motivo_borrado        text,
  legacy_refs           jsonb,
  legacy_id             bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS hc_antecedentes_personales_historia_clinica_id_idx ON clinico.hc_antecedentes_personales (historia_clinica_id);
DROP TRIGGER IF EXISTS hc_antecedentes_personales_tocar ON clinico.hc_antecedentes_personales;
CREATE TRIGGER hc_antecedentes_personales_tocar BEFORE UPDATE ON clinico.hc_antecedentes_personales FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS clinico.hc_antecedentes_familiares (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  historia_clinica_id bigint,
  hipertension        boolean,
  diabetes            boolean,
  cardiopatia         boolean,
  cancer              boolean,
  enf_mental          boolean,
  enf_hereditarias    boolean,
  otras               text,
  actualizado_en      timestamptz,
  parentescos         text,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS hc_antecedentes_familiares_historia_clinica_id_idx ON clinico.hc_antecedentes_familiares (historia_clinica_id);
DROP TRIGGER IF EXISTS hc_antecedentes_familiares_tocar ON clinico.hc_antecedentes_familiares;
CREATE TRIGGER hc_antecedentes_familiares_tocar BEFORE UPDATE ON clinico.hc_antecedentes_familiares FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS clinico.hc_tratamientos (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  historia_clinica_id bigint,
  consulta_id         bigint,
  medicamento         text,
  principio_activo    text,
  dosis               text,
  via                 text,
  frecuencia          text,
  duracion            text,
  fecha_inicio        date,
  fecha_fin           date,
  activo              boolean,
  indicaciones        text,
  prescrito_por       bigint,
  creado_en           timestamptz,
  medicamento_id      bigint,
  finalizado_en       timestamptz,
  motivo_fin          text,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS hc_tratamientos_historia_clinica_id_idx ON clinico.hc_tratamientos (historia_clinica_id);
CREATE INDEX IF NOT EXISTS hc_tratamientos_consulta_id_idx ON clinico.hc_tratamientos (consulta_id);
CREATE INDEX IF NOT EXISTS hc_tratamientos_prescrito_por_idx ON clinico.hc_tratamientos (prescrito_por);
COMMENT ON COLUMN clinico.hc_tratamientos.medicamento_id IS 'id del CRM sin traducir (referencia variable); se resuelve al migrar el módulo';

CREATE TABLE IF NOT EXISTS clinico.hc_vacunas (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  historia_clinica_id bigint,
  nombre_vacuna       text,
  dosis               text,
  fecha_aplicacion    date,
  proximo_refuerzo    date,
  lote                text,
  administrada_en     text,
  notas               text,
  creado_en           timestamptz,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS hc_vacunas_historia_clinica_id_idx ON clinico.hc_vacunas (historia_clinica_id);

CREATE TABLE IF NOT EXISTS clinico.evaluaciones (
  id                           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo                       text,
  paciente_id                  bigint,
  empresa_id                   bigint,
  dias_vigencia                integer,
  fecha_vencimiento            date,
  medico_usuario_id            bigint,
  medico_firma_id              bigint,
  motivo_viaje_turistico       boolean,
  motivo_viaje_laboral         boolean,
  motivo_estudios              boolean,
  motivo_migracion             boolean,
  motivo_otro                  text,
  ant_hipertension             boolean,
  ant_hipertension_desc        text,
  ant_diabetes                 boolean,
  ant_diabetes_desc            text,
  ant_cardiaca                 boolean,
  ant_cardiaca_desc            text,
  ant_respiratoria             boolean,
  ant_respiratoria_desc        text,
  ant_renal                    boolean,
  ant_renal_desc               text,
  ant_hepatica                 boolean,
  ant_hepatica_desc            text,
  ant_infecciosas              boolean,
  ant_infecciosas_desc         text,
  ant_cirugias                 boolean,
  ant_cirugias_desc            text,
  ant_hospitalizaciones        boolean,
  ant_hospitalizaciones_desc   text,
  ant_alergias_med             boolean,
  ant_alergias_med_desc        text,
  antfam_hipertension          boolean,
  antfam_hipertension_desc     text,
  antfam_diabetes              boolean,
  antfam_diabetes_desc         text,
  antfam_cardiaca              boolean,
  antfam_cardiaca_desc         text,
  antfam_cancer                boolean,
  antfam_cancer_desc           text,
  antfam_renal                 boolean,
  antfam_renal_desc            text,
  antfam_mental                boolean,
  antfam_mental_desc           text,
  antfam_otros                 text,
  ant_otros                    text,
  medicamentos_actuales        text,
  epi_contacto_infeccioso      boolean,
  epi_fiebre                   boolean,
  epi_tos                      boolean,
  epi_perdida_peso             boolean,
  epi_viajes_endemicos         boolean,
  epi_observaciones            text,
  vac_triple_viral             boolean,
  vac_hepatitis_b              boolean,
  vac_tetanos                  boolean,
  vac_covid19                  boolean,
  vac_fiebre_amarilla          boolean,
  vac_otras                    text,
  sv_presion_sistolica         integer,
  sv_presion_diastolica        integer,
  sv_fc                        integer,
  sv_fr                        integer,
  sv_temperatura               numeric(4,1),
  sv_peso                      numeric(5,1),
  sv_talla                     numeric(5,1),
  sv_imc                       numeric(4,1),
  ef_estado_general            text,
  ef_respiratorio              text,
  ef_cardiovascular            text,
  ef_abdomen                   text,
  ef_neurologico               text,
  ef_otros                     text,
  est_hemograma                boolean,
  est_glicemia                 boolean,
  est_orina                    boolean,
  est_urea                     boolean,
  est_creatinina               boolean,
  est_tgo                      boolean,
  est_tgp                      boolean,
  est_lipidico                 boolean,
  est_tiroideo                 boolean,
  est_serologias               boolean,
  est_rx_torax                 boolean,
  est_tipificacion             boolean,
  est_otros                    text,
  observaciones_medicas        text,
  firma_paciente               text,
  firma_paciente_img           text,
  estado                       text,
  creado_por                   bigint,
  actualizado_por              bigint,
  creado_en                    timestamptz,
  actualizado_en               timestamptz,
  deleted_at                   timestamptz,
  sv_peso_unidad               text,
  epi_tabaquismo               boolean,
  epi_tabaquismo_desc          text,
  epi_alcoholismo              boolean,
  epi_alcoholismo_desc         text,
  epi_drogas                   boolean,
  epi_drogas_desc              text,
  epi_exposicion_laboral       boolean,
  epi_exposicion_laboral_desc  text,
  epi_actividad_fisica         text,
  epi_contacto_infeccioso_desc text,
  epi_fiebre_desc              text,
  epi_tos_desc                 text,
  epi_perdida_peso_desc        text,
  epi_viajes_endemicos_desc    text,
  est_ecg                      boolean,
  est_ecografia                boolean,
  est_hemograma_resultado      text,
  est_glicemia_resultado       text,
  est_orina_resultado          text,
  est_urea_resultado           text,
  est_creatinina_resultado     text,
  est_tgo_resultado            text,
  est_tgp_resultado            text,
  est_lipidico_resultado       text,
  est_tiroideo_resultado       text,
  est_serologias_resultado     text,
  est_rx_torax_resultado       text,
  est_tipificacion_resultado   text,
  est_ecg_resultado            text,
  est_ecografia_resultado      text,
  ant_negados                  text,
  antfam_negados               text,
  epi_negados                  text,
  vac_negados                  text,
  vac_pendientes               text,
  motivo_chequeo_rutinario     boolean,
  motivo_preempleo             boolean,
  motivo_control_periodico     boolean,
  gineco_aplica                boolean,
  gineco_menarquia_edad        integer,
  gineco_gestas                integer,
  gineco_partos                integer,
  gineco_abortos               integer,
  gineco_fum                   date,
  gineco_metodo_planificacion  text,
  gineco_citologia_vigente     boolean,
  gineco_citologia_fecha       date,
  gineco_observaciones         text,
  motivo_detalle               text,
  lab_empresa_nombre           text,
  lab_puesto                   text,
  lab_departamento             text,
  lab_contacto                 text,
  lab_contacto_cargo           text,
  lab_correo                   text,
  lab_telefono                 text,
  aut_destinatario             text,
  aut_correo                   text,
  aut_estudios                 boolean,
  aut_aptitud                  boolean,
  aut_no_autoriza              boolean,
  aptitud                      text,
  aptitud_restricciones        text,
  impresion_clinica            text,
  sv_spo2                      integer,
  ef_cabeza_cuello             text,
  ef_musculoesqueletico        text,
  est_tox_otro                 text,
  est_img_otros                text,
  est_tox_panel5               boolean,
  est_tox_panel5_resultado     text,
  est_tox_thc                  boolean,
  est_tox_coc                  boolean,
  est_tox_amp                  boolean,
  est_tox_opi                  boolean,
  est_tox_pcp                  boolean,
  deleted_by                   bigint,
  motivo_borrado               text,
  legacy_refs                  jsonb,
  legacy_id                    bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS evaluaciones_paciente_id_idx ON clinico.evaluaciones (paciente_id);
CREATE INDEX IF NOT EXISTS evaluaciones_empresa_id_idx ON clinico.evaluaciones (empresa_id);
CREATE INDEX IF NOT EXISTS evaluaciones_medico_usuario_id_idx ON clinico.evaluaciones (medico_usuario_id);
CREATE INDEX IF NOT EXISTS evaluaciones_medico_firma_id_idx ON clinico.evaluaciones (medico_firma_id);
CREATE INDEX IF NOT EXISTS evaluaciones_creado_por_idx ON clinico.evaluaciones (creado_por);
CREATE INDEX IF NOT EXISTS evaluaciones_actualizado_por_idx ON clinico.evaluaciones (actualizado_por);
DROP TRIGGER IF EXISTS evaluaciones_tocar ON clinico.evaluaciones;
CREATE TRIGGER evaluaciones_tocar BEFORE UPDATE ON clinico.evaluaciones FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS clinico.notas_evolucion (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  evaluacion_id     bigint,
  paciente_id       bigint,
  medico_usuario_id bigint,
  medico_firma_id   bigint,
  codigo            text,
  fecha_nota        date,
  estado            text,
  estado_evolucion  text,
  subjetivo         text,
  objetivo          text,
  analisis          text,
  plan              text,
  ta_sistolica      integer,
  ta_diastolica     integer,
  fc                integer,
  fr                integer,
  temperatura       numeric(4,1),
  spo2              integer,
  peso              numeric(5,1),
  motivo_anulacion  text,
  creado_por        bigint,
  creado_en         timestamptz,
  actualizado_en    timestamptz,
  deleted_at        timestamptz,
  proximo_control   date,
  dolor_eva         integer,
  glucemia          numeric(6,1),
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_refs       jsonb,
  legacy_id         bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS notas_evolucion_evaluacion_id_idx ON clinico.notas_evolucion (evaluacion_id);
CREATE INDEX IF NOT EXISTS notas_evolucion_paciente_id_idx ON clinico.notas_evolucion (paciente_id);
CREATE INDEX IF NOT EXISTS notas_evolucion_medico_usuario_id_idx ON clinico.notas_evolucion (medico_usuario_id);
CREATE INDEX IF NOT EXISTS notas_evolucion_medico_firma_id_idx ON clinico.notas_evolucion (medico_firma_id);
CREATE INDEX IF NOT EXISTS notas_evolucion_creado_por_idx ON clinico.notas_evolucion (creado_por);
DROP TRIGGER IF EXISTS notas_evolucion_tocar ON clinico.notas_evolucion;
CREATE TRIGGER notas_evolucion_tocar BEFORE UPDATE ON clinico.notas_evolucion FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS clinico.evaluacion_archivos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  evaluacion_id  bigint,
  paciente_id    bigint,
  categoria      text,
  nombre_mostrar text,
  nombre_archivo text,
  ruta           text,
  tipo_mime      text,
  extension      text,
  tamano_kb      integer,
  subido_por     bigint,
  creado_en      timestamptz,
  nota_id        bigint,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS evaluacion_archivos_evaluacion_id_idx ON clinico.evaluacion_archivos (evaluacion_id);
CREATE INDEX IF NOT EXISTS evaluacion_archivos_paciente_id_idx ON clinico.evaluacion_archivos (paciente_id);
CREATE INDEX IF NOT EXISTS evaluacion_archivos_subido_por_idx ON clinico.evaluacion_archivos (subido_por);
CREATE INDEX IF NOT EXISTS evaluacion_archivos_nota_id_idx ON clinico.evaluacion_archivos (nota_id);

CREATE TABLE IF NOT EXISTS clinico.notas_evolucion_adjuntos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nota_id         bigint,
  categoria       text,
  nombre_original text,
  archivo_path    text,
  mime            text,
  tamano          integer,
  descripcion     text,
  subido_por      bigint,
  creado_en       timestamptz,
  deleted_at      timestamptz,
  deleted_by      bigint,
  motivo_borrado  text,
  legacy_refs     jsonb,
  legacy_id       bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS notas_evolucion_adjuntos_nota_id_idx ON clinico.notas_evolucion_adjuntos (nota_id);
CREATE INDEX IF NOT EXISTS notas_evolucion_adjuntos_subido_por_idx ON clinico.notas_evolucion_adjuntos (subido_por);

CREATE TABLE IF NOT EXISTS ocupacional.plantillas_correo (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre                text,
  asunto                text,
  cuerpo                text,
  adjuntar_reporte      boolean,
  adjuntar_evaluaciones boolean,
  es_predeterminada     boolean,
  activo                boolean,
  creado_por            bigint,
  creado_en             timestamptz,
  actualizado_en        timestamptz,
  deleted_at            timestamptz,
  deleted_by            bigint,
  motivo_borrado        text,
  legacy_refs           jsonb,
  legacy_id             bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS plantillas_correo_creado_por_idx ON ocupacional.plantillas_correo (creado_por);
DROP TRIGGER IF EXISTS plantillas_correo_tocar ON ocupacional.plantillas_correo;
CREATE TRIGGER plantillas_correo_tocar BEFORE UPDATE ON ocupacional.plantillas_correo FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS ocupacional.correos_enviados (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id            bigint,
  plantilla_id          bigint,
  destinatarios         text,
  asunto                text,
  adjunto_reporte       boolean,
  adjuntas_evaluaciones integer,
  ok                    boolean,
  detalle               text,
  enviado_por           bigint,
  creado_en             timestamptz,
  deleted_at            timestamptz,
  deleted_by            bigint,
  motivo_borrado        text,
  legacy_refs           jsonb,
  legacy_id             bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS correos_enviados_empresa_id_idx ON ocupacional.correos_enviados (empresa_id);
CREATE INDEX IF NOT EXISTS correos_enviados_plantilla_id_idx ON ocupacional.correos_enviados (plantilla_id);
CREATE INDEX IF NOT EXISTS correos_enviados_enviado_por_idx ON ocupacional.correos_enviados (enviado_por);

-- Llaves foráneas (también las de tablas anteriores que apuntan a las de este archivo)

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'historias_clinicas_paciente_id_fk') THEN
  ALTER TABLE clinico.historias_clinicas ADD CONSTRAINT historias_clinicas_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'historias_clinicas_creado_por_fk') THEN
  ALTER TABLE clinico.historias_clinicas ADD CONSTRAINT historias_clinicas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'historias_clinicas_actualizado_por_fk') THEN
  ALTER TABLE clinico.historias_clinicas ADD CONSTRAINT historias_clinicas_actualizado_por_fk FOREIGN KEY (actualizado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'historias_clinicas_medico_ref_id_fk') THEN
  ALTER TABLE clinico.historias_clinicas ADD CONSTRAINT historias_clinicas_medico_ref_id_fk FOREIGN KEY (medico_ref_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_consultas_historia_clinica_id_fk') THEN
  ALTER TABLE clinico.hc_consultas ADD CONSTRAINT hc_consultas_historia_clinica_id_fk FOREIGN KEY (historia_clinica_id) REFERENCES clinico.historias_clinicas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_consultas_cita_id_fk') THEN
  ALTER TABLE clinico.hc_consultas ADD CONSTRAINT hc_consultas_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_consultas_medico_id_fk') THEN
  ALTER TABLE clinico.hc_consultas ADD CONSTRAINT hc_consultas_medico_id_fk FOREIGN KEY (medico_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_consultas_creado_por_fk') THEN
  ALTER TABLE clinico.hc_consultas ADD CONSTRAINT hc_consultas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_consultas_cerrada_por_fk') THEN
  ALTER TABLE clinico.hc_consultas ADD CONSTRAINT hc_consultas_cerrada_por_fk FOREIGN KEY (cerrada_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_signos_vitales_consulta_id_fk') THEN
  ALTER TABLE clinico.hc_signos_vitales ADD CONSTRAINT hc_signos_vitales_consulta_id_fk FOREIGN KEY (consulta_id) REFERENCES clinico.hc_consultas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_adendas_consulta_id_fk') THEN
  ALTER TABLE clinico.hc_adendas ADD CONSTRAINT hc_adendas_consulta_id_fk FOREIGN KEY (consulta_id) REFERENCES clinico.hc_consultas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_adendas_autor_id_fk') THEN
  ALTER TABLE clinico.hc_adendas ADD CONSTRAINT hc_adendas_autor_id_fk FOREIGN KEY (autor_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_alergias_historia_clinica_id_fk') THEN
  ALTER TABLE clinico.hc_alergias ADD CONSTRAINT hc_alergias_historia_clinica_id_fk FOREIGN KEY (historia_clinica_id) REFERENCES clinico.historias_clinicas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_antecedentes_personales_historia_clinica_id_fk') THEN
  ALTER TABLE clinico.hc_antecedentes_personales ADD CONSTRAINT hc_antecedentes_personales_historia_clinica_id_fk FOREIGN KEY (historia_clinica_id) REFERENCES clinico.historias_clinicas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_antecedentes_familiares_historia_clinica_id_fk') THEN
  ALTER TABLE clinico.hc_antecedentes_familiares ADD CONSTRAINT hc_antecedentes_familiares_historia_clinica_id_fk FOREIGN KEY (historia_clinica_id) REFERENCES clinico.historias_clinicas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_tratamientos_historia_clinica_id_fk') THEN
  ALTER TABLE clinico.hc_tratamientos ADD CONSTRAINT hc_tratamientos_historia_clinica_id_fk FOREIGN KEY (historia_clinica_id) REFERENCES clinico.historias_clinicas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_tratamientos_consulta_id_fk') THEN
  ALTER TABLE clinico.hc_tratamientos ADD CONSTRAINT hc_tratamientos_consulta_id_fk FOREIGN KEY (consulta_id) REFERENCES clinico.hc_consultas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_tratamientos_prescrito_por_fk') THEN
  ALTER TABLE clinico.hc_tratamientos ADD CONSTRAINT hc_tratamientos_prescrito_por_fk FOREIGN KEY (prescrito_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_vacunas_historia_clinica_id_fk') THEN
  ALTER TABLE clinico.hc_vacunas ADD CONSTRAINT hc_vacunas_historia_clinica_id_fk FOREIGN KEY (historia_clinica_id) REFERENCES clinico.historias_clinicas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluaciones_paciente_id_fk') THEN
  ALTER TABLE clinico.evaluaciones ADD CONSTRAINT evaluaciones_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluaciones_empresa_id_fk') THEN
  ALTER TABLE clinico.evaluaciones ADD CONSTRAINT evaluaciones_empresa_id_fk FOREIGN KEY (empresa_id) REFERENCES ocupacional.empresas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluaciones_medico_usuario_id_fk') THEN
  ALTER TABLE clinico.evaluaciones ADD CONSTRAINT evaluaciones_medico_usuario_id_fk FOREIGN KEY (medico_usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluaciones_medico_firma_id_fk') THEN
  ALTER TABLE clinico.evaluaciones ADD CONSTRAINT evaluaciones_medico_firma_id_fk FOREIGN KEY (medico_firma_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluaciones_creado_por_fk') THEN
  ALTER TABLE clinico.evaluaciones ADD CONSTRAINT evaluaciones_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluaciones_actualizado_por_fk') THEN
  ALTER TABLE clinico.evaluaciones ADD CONSTRAINT evaluaciones_actualizado_por_fk FOREIGN KEY (actualizado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notas_evolucion_evaluacion_id_fk') THEN
  ALTER TABLE clinico.notas_evolucion ADD CONSTRAINT notas_evolucion_evaluacion_id_fk FOREIGN KEY (evaluacion_id) REFERENCES clinico.evaluaciones(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notas_evolucion_paciente_id_fk') THEN
  ALTER TABLE clinico.notas_evolucion ADD CONSTRAINT notas_evolucion_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notas_evolucion_medico_usuario_id_fk') THEN
  ALTER TABLE clinico.notas_evolucion ADD CONSTRAINT notas_evolucion_medico_usuario_id_fk FOREIGN KEY (medico_usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notas_evolucion_medico_firma_id_fk') THEN
  ALTER TABLE clinico.notas_evolucion ADD CONSTRAINT notas_evolucion_medico_firma_id_fk FOREIGN KEY (medico_firma_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notas_evolucion_creado_por_fk') THEN
  ALTER TABLE clinico.notas_evolucion ADD CONSTRAINT notas_evolucion_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluacion_archivos_evaluacion_id_fk') THEN
  ALTER TABLE clinico.evaluacion_archivos ADD CONSTRAINT evaluacion_archivos_evaluacion_id_fk FOREIGN KEY (evaluacion_id) REFERENCES clinico.evaluaciones(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluacion_archivos_paciente_id_fk') THEN
  ALTER TABLE clinico.evaluacion_archivos ADD CONSTRAINT evaluacion_archivos_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluacion_archivos_subido_por_fk') THEN
  ALTER TABLE clinico.evaluacion_archivos ADD CONSTRAINT evaluacion_archivos_subido_por_fk FOREIGN KEY (subido_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluacion_archivos_nota_id_fk') THEN
  ALTER TABLE clinico.evaluacion_archivos ADD CONSTRAINT evaluacion_archivos_nota_id_fk FOREIGN KEY (nota_id) REFERENCES clinico.notas_evolucion(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notas_evolucion_adjuntos_nota_id_fk') THEN
  ALTER TABLE clinico.notas_evolucion_adjuntos ADD CONSTRAINT notas_evolucion_adjuntos_nota_id_fk FOREIGN KEY (nota_id) REFERENCES clinico.notas_evolucion(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notas_evolucion_adjuntos_subido_por_fk') THEN
  ALTER TABLE clinico.notas_evolucion_adjuntos ADD CONSTRAINT notas_evolucion_adjuntos_subido_por_fk FOREIGN KEY (subido_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plantillas_correo_creado_por_fk') THEN
  ALTER TABLE ocupacional.plantillas_correo ADD CONSTRAINT plantillas_correo_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'correos_enviados_empresa_id_fk') THEN
  ALTER TABLE ocupacional.correos_enviados ADD CONSTRAINT correos_enviados_empresa_id_fk FOREIGN KEY (empresa_id) REFERENCES ocupacional.empresas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'correos_enviados_plantilla_id_fk') THEN
  ALTER TABLE ocupacional.correos_enviados ADD CONSTRAINT correos_enviados_plantilla_id_fk FOREIGN KEY (plantilla_id) REFERENCES ocupacional.plantillas_correo(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'correos_enviados_enviado_por_fk') THEN
  ALTER TABLE ocupacional.correos_enviados ADD CONSTRAINT correos_enviados_enviado_por_fk FOREIGN KEY (enviado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;
