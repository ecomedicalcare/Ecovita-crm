-- fin-5b (Carlos, 25-nov-2026): la serie B vuelve a emitirse. La clínica factura con NCF de papel hasta que ella misma
-- configure y verifique la facturación electrónica (Configuraciones › Finanzas › Facturación electrónica); al activarla,
-- cada tipo pasa a su electrónico (B01→E31, B02→E32, B14→E44, B15→E45, B16→E46). Revierte lo de la 045 sobre la serie B.
UPDATE finanzas.ncf_tipos SET activo = true WHERE upper(codigo) IN ('B01', 'B02', 'B04', 'B14', 'B15') AND deleted_at IS NULL;
UPDATE finanzas.ncf_secuencias s SET activo = true FROM finanzas.ncf_tipos t
  WHERE t.id = s.ncf_tipo_id AND upper(t.codigo) LIKE 'B%' AND s.deleted_at IS NULL AND NOT coalesce(s.activo, false)
    AND (s.vence_el IS NULL OR s.vence_el >= (now() AT TIME ZONE 'America/Santo_Domingo')::date) AND coalesce(s.actual, 0) < s.hasta;
UPDATE sistema.configuracion SET valor = CASE upper(valor) WHEN 'E31' THEN 'B01' WHEN 'E32' THEN 'B02' WHEN 'E45' THEN 'B15' WHEN 'E44' THEN 'B14' ELSE valor END
  WHERE clave IN ('ncf_tipo_consumidor', 'ncf_tipo_contribuyente', 'ncf_tipo_gobierno') AND upper(valor) LIKE 'E%';
UPDATE finanzas.contactos SET tipo_ncf = CASE upper(tipo_ncf) WHEN 'E31' THEN 'B01' WHEN 'E32' THEN 'B02' WHEN 'E45' THEN 'B15' WHEN 'E44' THEN 'B14' WHEN 'E46' THEN 'B16' ELSE tipo_ncf END
  WHERE upper(tipo_ncf) LIKE 'E%';

-- Facturación electrónica: certificado y claves cifrados (AES-256-GCM, nunca públicos) y el historial de verificaciones.
CREATE TABLE IF NOT EXISTS finanzas.ecf_secretos (
  clave        text PRIMARY KEY,               -- certificado | clave_certificado | proveedor_api_key
  valor        bytea NOT NULL,                 -- cifrado: iv (12) + tag (16) + datos
  actualizado_por bigint,
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS finanzas.ecf_verificaciones (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conector    text NOT NULL,
  ambiente    text NOT NULL,
  ok          boolean NOT NULL,
  pasos       jsonb NOT NULL,                  -- [{clave, titulo, ok, detalle, ms}]
  huella      text NOT NULL,                   -- huella de la configuración verificada (si cambia, hay que volver a verificar)
  creado_por  bigint,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
