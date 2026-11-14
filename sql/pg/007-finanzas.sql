-- 007 · Finanzas: catálogo de estudios y servicios, NCF, caja y facturas. Generado por tools/pg/generar.py desde la estructura del CRM: no editar a mano.

CREATE TABLE IF NOT EXISTS finanzas.item_unidades (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre           text,
  abreviatura      text,
  es_inventariable boolean,
  activo           boolean,
  deleted_at       timestamptz,
  deleted_by       bigint,
  motivo_borrado   text,
  legacy_id        bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS finanzas.item_categorias (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre         text,
  tipo_item      text,
  orden          integer,
  activo         boolean,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_id      bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS finanzas.item_subcategorias (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  categoria_id   bigint,
  nombre         text,
  pacs_modalidad text,
  activo         boolean,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS item_subcategorias_categoria_id_idx ON finanzas.item_subcategorias (categoria_id);

CREATE TABLE IF NOT EXISTS finanzas.items (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo            text,
  nombre            text,
  tipo_item         text,
  descripcion       text,
  categoria_id      bigint,
  subcategoria_id   bigint,
  unidad_id         bigint,
  marca             text,
  codigo_barra      text,
  referencia        text,
  sku               text,
  numero_secuencial integer,
  imagen_path       text,
  stock_actual      numeric(12,2),
  stock_minimo      numeric(12,2),
  costo_promedio    numeric(12,2),
  cuenta_compra_id  bigint,
  cuenta_venta_id   bigint,
  cuenta_costo_id   bigint,
  estatus           text,
  deleted_at        timestamptz,
  creado_por        bigint,
  actualizado_por   bigint,
  actualizado_en    timestamptz,
  duracion_minutos  integer,
  precio            numeric(10,2),
  itbis_pct         numeric(5,2),
  activo            boolean,
  fecha_creacion    timestamptz,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_refs       jsonb,
  legacy_id         bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS items_categoria_id_idx ON finanzas.items (categoria_id);
CREATE INDEX IF NOT EXISTS items_subcategoria_id_idx ON finanzas.items (subcategoria_id);
CREATE INDEX IF NOT EXISTS items_unidad_id_idx ON finanzas.items (unidad_id);
CREATE INDEX IF NOT EXISTS items_cuenta_compra_id_idx ON finanzas.items (cuenta_compra_id);
CREATE INDEX IF NOT EXISTS items_cuenta_venta_id_idx ON finanzas.items (cuenta_venta_id);
CREATE INDEX IF NOT EXISTS items_cuenta_costo_id_idx ON finanzas.items (cuenta_costo_id);
CREATE INDEX IF NOT EXISTS items_creado_por_idx ON finanzas.items (creado_por);
CREATE INDEX IF NOT EXISTS items_actualizado_por_idx ON finanzas.items (actualizado_por);
DROP TRIGGER IF EXISTS items_tocar ON finanzas.items;
CREATE TRIGGER items_tocar BEFORE UPDATE ON finanzas.items FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS finanzas.ncf_tipos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo         text,
  nombre         text,
  descripcion    text,
  aplica_itbis   boolean,
  activo         boolean,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_id      bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS finanzas.ncf_secuencias (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ncf_tipo_id    bigint,
  serie          text,
  desde          bigint,
  hasta          bigint,
  actual         bigint,
  vence_el       date,
  activo         boolean,
  alerta_agot    integer,
  creado_por     bigint,
  creado_en      timestamptz,
  actualizado_en timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS ncf_secuencias_ncf_tipo_id_idx ON finanzas.ncf_secuencias (ncf_tipo_id);
CREATE INDEX IF NOT EXISTS ncf_secuencias_creado_por_idx ON finanzas.ncf_secuencias (creado_por);
DROP TRIGGER IF EXISTS ncf_secuencias_tocar ON finanzas.ncf_secuencias;
CREATE TRIGGER ncf_secuencias_tocar BEFORE UPDATE ON finanzas.ncf_secuencias FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS finanzas.caja_sesiones (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id     bigint,
  fecha_apertura timestamptz,
  fecha_cierre   timestamptz,
  monto_apertura numeric(12,2),
  monto_cierre   numeric(12,2),
  total_efectivo numeric(12,2),
  total_tarjeta  numeric(12,2),
  total_transfer numeric(12,2),
  total_general  numeric(12,2),
  diferencia     numeric(12,2),
  estado         text,
  notas_apertura text,
  notas_cierre   text,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS caja_sesiones_usuario_id_idx ON finanzas.caja_sesiones (usuario_id);

CREATE TABLE IF NOT EXISTS finanzas.facturas (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero              text,
  ncf                 text,
  ncf_tipo_id         bigint,
  ncf_secuencia_id    bigint,
  paciente_id         bigint,
  medico_id           bigint,
  cita_id             bigint,
  emisor_nombre       text,
  emisor_rnc          text,
  emisor_direccion    text,
  receptor_nombre     text,
  receptor_rnc_cedula text,
  receptor_direccion  text,
  receptor_email      text,
  subtotal            numeric(12,2),
  descuento_monto     numeric(12,2),
  itbis_monto         numeric(12,2),
  total               numeric(12,2),
  monto_pagado        numeric(12,2),
  saldo               numeric(12,2),
  moneda              text,
  tasa_cambio         numeric(10,4),
  estado              text,
  motivo_anulacion    text,
  anulada_por         bigint,
  anulada_at          timestamptz,
  notas               text,
  periodo_fiscal      text,
  es_credito          boolean,
  dias_credito        integer,
  vence_credito       date,
  creado_por          bigint,
  actualizado_por     bigint,
  fecha_emision       date,
  creado_en           timestamptz,
  actualizado_en      timestamptz,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS facturas_ncf_tipo_id_idx ON finanzas.facturas (ncf_tipo_id);
CREATE INDEX IF NOT EXISTS facturas_ncf_secuencia_id_idx ON finanzas.facturas (ncf_secuencia_id);
CREATE INDEX IF NOT EXISTS facturas_paciente_id_idx ON finanzas.facturas (paciente_id);
CREATE INDEX IF NOT EXISTS facturas_medico_id_idx ON finanzas.facturas (medico_id);
CREATE INDEX IF NOT EXISTS facturas_cita_id_idx ON finanzas.facturas (cita_id);
CREATE INDEX IF NOT EXISTS facturas_anulada_por_idx ON finanzas.facturas (anulada_por);
CREATE INDEX IF NOT EXISTS facturas_creado_por_idx ON finanzas.facturas (creado_por);
CREATE INDEX IF NOT EXISTS facturas_actualizado_por_idx ON finanzas.facturas (actualizado_por);
DROP TRIGGER IF EXISTS facturas_tocar ON finanzas.facturas;
CREATE TRIGGER facturas_tocar BEFORE UPDATE ON finanzas.facturas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS finanzas.factura_items (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  factura_id      bigint,
  descripcion     text,
  tipo_item       text,
  referencia_id   bigint,
  cantidad        numeric(8,2),
  precio_unitario numeric(12,2),
  descuento_pct   numeric(5,2),
  itbis_pct       numeric(5,2),
  subtotal        numeric(12,2),
  descuento_monto numeric(12,2),
  itbis_monto     numeric(12,2),
  total           numeric(12,2),
  orden           integer,
  deleted_at      timestamptz,
  deleted_by      bigint,
  motivo_borrado  text,
  legacy_refs     jsonb,
  legacy_id       bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS factura_items_factura_id_idx ON finanzas.factura_items (factura_id);
COMMENT ON COLUMN finanzas.factura_items.referencia_id IS 'id del CRM sin traducir (referencia variable); se resuelve al migrar el módulo';

CREATE TABLE IF NOT EXISTS finanzas.factura_pagos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  factura_id     bigint,
  metodo         text,
  monto          numeric(12,2),
  referencia     text,
  banco          text,
  notas          text,
  fecha_pago     date,
  registrado_por bigint,
  caja_sesion_id bigint,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS factura_pagos_factura_id_idx ON finanzas.factura_pagos (factura_id);
CREATE INDEX IF NOT EXISTS factura_pagos_registrado_por_idx ON finanzas.factura_pagos (registrado_por);
CREATE INDEX IF NOT EXISTS factura_pagos_caja_sesion_id_idx ON finanzas.factura_pagos (caja_sesion_id);

CREATE TABLE IF NOT EXISTS finanzas.facturacion_pendiente (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  origen_modulo  text,
  origen_id      bigint,
  paciente_id    bigint,
  concepto       text,
  precio         numeric(10,2),
  estado         text,
  factura_id     bigint,
  procesado_en   timestamptz,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS facturacion_pendiente_paciente_id_idx ON finanzas.facturacion_pendiente (paciente_id);
CREATE INDEX IF NOT EXISTS facturacion_pendiente_factura_id_idx ON finanzas.facturacion_pendiente (factura_id);
COMMENT ON COLUMN finanzas.facturacion_pendiente.origen_id IS 'id del CRM sin traducir (referencia variable); se resuelve al migrar el módulo';

-- Llaves foráneas (también las de tablas anteriores que apuntan a las de este archivo)

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'item_subcategorias_categoria_id_fk') THEN
  ALTER TABLE finanzas.item_subcategorias ADD CONSTRAINT item_subcategorias_categoria_id_fk FOREIGN KEY (categoria_id) REFERENCES finanzas.item_categorias(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_categoria_id_fk') THEN
  ALTER TABLE finanzas.items ADD CONSTRAINT items_categoria_id_fk FOREIGN KEY (categoria_id) REFERENCES finanzas.item_categorias(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_subcategoria_id_fk') THEN
  ALTER TABLE finanzas.items ADD CONSTRAINT items_subcategoria_id_fk FOREIGN KEY (subcategoria_id) REFERENCES finanzas.item_subcategorias(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_unidad_id_fk') THEN
  ALTER TABLE finanzas.items ADD CONSTRAINT items_unidad_id_fk FOREIGN KEY (unidad_id) REFERENCES finanzas.item_unidades(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_cuenta_compra_id_fk') THEN
  ALTER TABLE finanzas.items ADD CONSTRAINT items_cuenta_compra_id_fk FOREIGN KEY (cuenta_compra_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_cuenta_venta_id_fk') THEN
  ALTER TABLE finanzas.items ADD CONSTRAINT items_cuenta_venta_id_fk FOREIGN KEY (cuenta_venta_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_cuenta_costo_id_fk') THEN
  ALTER TABLE finanzas.items ADD CONSTRAINT items_cuenta_costo_id_fk FOREIGN KEY (cuenta_costo_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_creado_por_fk') THEN
  ALTER TABLE finanzas.items ADD CONSTRAINT items_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_actualizado_por_fk') THEN
  ALTER TABLE finanzas.items ADD CONSTRAINT items_actualizado_por_fk FOREIGN KEY (actualizado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ncf_secuencias_ncf_tipo_id_fk') THEN
  ALTER TABLE finanzas.ncf_secuencias ADD CONSTRAINT ncf_secuencias_ncf_tipo_id_fk FOREIGN KEY (ncf_tipo_id) REFERENCES finanzas.ncf_tipos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ncf_secuencias_creado_por_fk') THEN
  ALTER TABLE finanzas.ncf_secuencias ADD CONSTRAINT ncf_secuencias_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'caja_sesiones_usuario_id_fk') THEN
  ALTER TABLE finanzas.caja_sesiones ADD CONSTRAINT caja_sesiones_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturas_ncf_tipo_id_fk') THEN
  ALTER TABLE finanzas.facturas ADD CONSTRAINT facturas_ncf_tipo_id_fk FOREIGN KEY (ncf_tipo_id) REFERENCES finanzas.ncf_tipos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturas_ncf_secuencia_id_fk') THEN
  ALTER TABLE finanzas.facturas ADD CONSTRAINT facturas_ncf_secuencia_id_fk FOREIGN KEY (ncf_secuencia_id) REFERENCES finanzas.ncf_secuencias(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturas_paciente_id_fk') THEN
  ALTER TABLE finanzas.facturas ADD CONSTRAINT facturas_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturas_medico_id_fk') THEN
  ALTER TABLE finanzas.facturas ADD CONSTRAINT facturas_medico_id_fk FOREIGN KEY (medico_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturas_anulada_por_fk') THEN
  ALTER TABLE finanzas.facturas ADD CONSTRAINT facturas_anulada_por_fk FOREIGN KEY (anulada_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturas_creado_por_fk') THEN
  ALTER TABLE finanzas.facturas ADD CONSTRAINT facturas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturas_actualizado_por_fk') THEN
  ALTER TABLE finanzas.facturas ADD CONSTRAINT facturas_actualizado_por_fk FOREIGN KEY (actualizado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'factura_items_factura_id_fk') THEN
  ALTER TABLE finanzas.factura_items ADD CONSTRAINT factura_items_factura_id_fk FOREIGN KEY (factura_id) REFERENCES finanzas.facturas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'factura_pagos_factura_id_fk') THEN
  ALTER TABLE finanzas.factura_pagos ADD CONSTRAINT factura_pagos_factura_id_fk FOREIGN KEY (factura_id) REFERENCES finanzas.facturas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'factura_pagos_registrado_por_fk') THEN
  ALTER TABLE finanzas.factura_pagos ADD CONSTRAINT factura_pagos_registrado_por_fk FOREIGN KEY (registrado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'factura_pagos_caja_sesion_id_fk') THEN
  ALTER TABLE finanzas.factura_pagos ADD CONSTRAINT factura_pagos_caja_sesion_id_fk FOREIGN KEY (caja_sesion_id) REFERENCES finanzas.caja_sesiones(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturacion_pendiente_paciente_id_fk') THEN
  ALTER TABLE finanzas.facturacion_pendiente ADD CONSTRAINT facturacion_pendiente_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturacion_pendiente_factura_id_fk') THEN
  ALTER TABLE finanzas.facturacion_pendiente ADD CONSTRAINT facturacion_pendiente_factura_id_fk FOREIGN KEY (factura_id) REFERENCES finanzas.facturas(id) ON DELETE SET NULL;
END IF; END $$;
