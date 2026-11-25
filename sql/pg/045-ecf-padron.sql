-- fin-5a (Carlos, 24-nov-2026): la clínica factura solo con e-CF (serie E). Venció la prórroga de la DGII para
-- pequeños, micro y no clasificados (15-nov-2026, Ley 32-23): los NCF de papel (serie B) ya no se emiten; quedan para
-- consultar lo histórico. Y el padrón de RNC de la DGII (DGII_RNC) en una tabla propia para buscar al instante.

-- 1) Comprobantes: E31 / E32 / E34 / E33 / E45 / E44 activos para emitir; la serie B deja de emitirse.
UPDATE finanzas.ncf_tipos SET activo = true WHERE upper(codigo) IN ('E31', 'E32', 'E33', 'E34', 'E44', 'E45') AND deleted_at IS NULL;
UPDATE finanzas.ncf_tipos SET activo = false WHERE upper(codigo) LIKE 'B%' AND deleted_at IS NULL;
UPDATE finanzas.ncf_secuencias s SET activo = false FROM finanzas.ncf_tipos t WHERE t.id = s.ncf_tipo_id AND upper(t.codigo) LIKE 'B%' AND s.activo;
UPDATE sistema.configuracion SET valor = CASE upper(valor) WHEN 'B01' THEN 'E31' WHEN 'B02' THEN 'E32' WHEN 'B15' THEN 'E45' WHEN 'B14' THEN 'E44' ELSE valor END
  WHERE clave IN ('ncf_tipo_consumidor', 'ncf_tipo_contribuyente', 'ncf_tipo_gobierno') AND upper(valor) LIKE 'B%';
UPDATE finanzas.contactos SET tipo_ncf = CASE upper(tipo_ncf) WHEN 'B01' THEN 'E31' WHEN 'B02' THEN 'E32' WHEN 'B15' THEN 'E45' WHEN 'B14' THEN 'E44' WHEN 'B16' THEN 'E46' ELSE tipo_ncf END
  WHERE upper(tipo_ncf) LIKE 'B%';

-- 2) Padrón de contribuyentes de la DGII (archivo público DGII_RNC). Se reemplaza completo en cada importación.
CREATE TABLE IF NOT EXISTS finanzas.padron_rnc (
  rnc              text PRIMARY KEY,          -- solo dígitos: 9 (RNC) u 11 (cédula)
  nombre           text NOT NULL,
  nombre_comercial text,
  actividad        text,
  fecha_inicio     text,
  estado           text,                      -- ACTIVO, SUSPENDIDO, DADO DE BAJA…
  regimen          text,                      -- NORMAL, RST…
  nombre_busca     text NOT NULL DEFAULT ''   -- nombre sin tildes en minúsculas para buscar
);
CREATE INDEX IF NOT EXISTS padron_rnc_nombre_trgm ON finanzas.padron_rnc USING gin (nombre_busca gin_trgm_ops);
CREATE TABLE IF NOT EXISTS finanzas.padron_importaciones (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  origen      text NOT NULL,                  -- descarga | archivo
  filas       integer NOT NULL DEFAULT 0,
  ok          boolean NOT NULL,
  detalle     text,
  creado_por  bigint,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
