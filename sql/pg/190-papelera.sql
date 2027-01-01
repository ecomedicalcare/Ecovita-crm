-- 190 · Papelera general, ronda pap-1 (Carlos, 1-ene-2027; plan docs/plan-papelera.md, ficha docs/modulos/papelera.md).
-- La papelera no copia nada: lista lo que tiene deleted_at en su propia tabla. Aquí va lo que le faltaba. Idempotente.

-- Quién y por qué (revisión tabla por tabla de pap-0): Seguros y Contactos no guardaban el motivo; almacenes y los seguros
-- del paciente no guardaban quién borró
ALTER TABLE finanzas.ars ADD COLUMN IF NOT EXISTS motivo_borrado text;
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS motivo_borrado text;
ALTER TABLE inventario.almacenes ADD COLUMN IF NOT EXISTS deleted_by bigint;
ALTER TABLE clinico.paciente_seguros ADD COLUMN IF NOT EXISTS deleted_by bigint;

-- P1: plazo de cada pestaña, 30 días de fábrica, de 1 a 365. Al vencer, lo no protegido se borra y lo protegido se
-- archiva (pap-6). La Agenda toma el plazo que ya tenía su Zafacón (papelera_citas_dias)
CREATE TABLE IF NOT EXISTS sistema.papelera_plazos (
  pestana text PRIMARY KEY,
  dias smallint NOT NULL DEFAULT 30 CHECK (dias BETWEEN 1 AND 365),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por bigint
);
INSERT INTO sistema.papelera_plazos (pestana, dias)
SELECT p, CASE WHEN p = 'agenda' THEN coalesce((SELECT least(365, greatest(1, round(nullif(valor, '')::numeric)))::smallint
  FROM sistema.configuracion WHERE clave = 'papelera_citas_dias' AND valor ~ '^[0-9]+(\.[0-9]+)?$'), 30) ELSE 30 END
FROM unnest(ARRAY['agenda', 'pacs', 'evaluacion', 'consultorio', 'historia', 'documentos', 'medico_legales', 'empresas',
  'certificados', 'pacientes', 'notas', 'items', 'inventario', 'seguros', 'usuarios', 'contactos']) AS p
ON CONFLICT (pestana) DO NOTHING;

-- Lo archivado (P2): lo protegido que pasó su plazo de papelera sale de la lista pero sigue en la base
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.hc_consultas ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.historias_clinicas ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.hc_alergias ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.hc_vacunas ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.hc_antecedentes_personales ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.hc_antecedentes_familiares ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.hc_adendas ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE documentos.indicaciones ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE documentos.medico_legales ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE ocupacional.empresas ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.pacientes ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE inventario.articulos ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE finanzas.ars ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE seguridad.usuarios ADD COLUMN IF NOT EXISTS archivado_en timestamptz;
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS archivado_en timestamptz;

-- Índices parciales: la papelera lee solo lo borrado y lo ordena por fecha (las listas normales no los tocan)
CREATE INDEX IF NOT EXISTS papelera_citas_idx ON agenda.citas (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_pacs_idx ON pacs.estudios (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_evaluaciones_idx ON clinico.evaluaciones (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_consultas_idx ON clinico.hc_consultas (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_historias_idx ON clinico.historias_clinicas (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_alergias_idx ON clinico.hc_alergias (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_vacunas_idx ON clinico.hc_vacunas (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_antper_idx ON clinico.hc_antecedentes_personales (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_antfam_idx ON clinico.hc_antecedentes_familiares (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_adendas_idx ON clinico.hc_adendas (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_indicaciones_idx ON documentos.indicaciones (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_medlegales_idx ON documentos.medico_legales (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_empresas_idx ON ocupacional.empresas (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_certificados_idx ON documentos.certificados (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_pacientes_idx ON clinico.pacientes (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_notas_idx ON clinico.notas_evolucion (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_items_idx ON finanzas.items (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_articulos_idx ON inventario.articulos (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_ars_idx ON finanzas.ars (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_usuarios_idx ON seguridad.usuarios (deleted_at DESC) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS papelera_contactos_idx ON finanzas.contactos (deleted_at DESC) WHERE deleted_at IS NOT NULL;
