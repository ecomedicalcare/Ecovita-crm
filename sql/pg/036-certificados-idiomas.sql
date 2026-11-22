-- 036 · Certificados: idiomas creados por el usuario y firma/sello por certificado (pedido de Carlos, 22-nov-2026).
-- 1) documentos.certificado_idiomas: además de Español e Inglés (fijos), los idiomas que se agreguen desde Plantillas
--    (francés, portugués…). «textos» guarda TODO lo que el PDF necesita en ese idioma: etiquetas, frases del encabezado y
--    del pie, plantilla de incapacidad y los diccionarios de nacionalidades y especialidades. «bandera» = código ISO del país.
-- 2) documentos.certificados.pdf_firma / pdf_sello: mostrar u ocultar la firma y el sello del médico en ESE certificado sin
--    editarlo (null = lo que diga Configuraciones). El PDF se arma al abrirlo, así que el cambio se ve al instante.
-- Idempotente; no borra ni cambia datos del CRM.
CREATE TABLE IF NOT EXISTS documentos.certificado_idiomas (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo         text NOT NULL UNIQUE CHECK (codigo ~ '^[a-z]{2,3}(-[a-z]{2})?$' AND codigo NOT IN ('es', 'en')),
  nombre         text NOT NULL,
  nombre_es      text NOT NULL,
  bandera        text NOT NULL DEFAULT '' CHECK (bandera ~ '^([A-Z]{2})?$'),
  textos         jsonb NOT NULL DEFAULT '{}'::jsonb,
  activo         boolean NOT NULL DEFAULT true,
  creado_por     bigint,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);
DROP TRIGGER IF EXISTS certificado_idiomas_tocar ON documentos.certificado_idiomas;
CREATE TRIGGER certificado_idiomas_tocar BEFORE UPDATE ON documentos.certificado_idiomas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS pdf_firma boolean;
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS pdf_sello boolean;
