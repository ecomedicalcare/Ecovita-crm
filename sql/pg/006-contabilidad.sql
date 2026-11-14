-- 006 · Contabilidad: catálogo de cuentas, asientos, bancos, caja chica, gastos y períodos. Generado por tools/pg/generar.py desde la estructura del CRM: no editar a mano.

-- sistema.tocar: durante la copia del CRM (SET LOCAL sistema.copiando = 'si') respeta la fecha que trae el MySQL.
CREATE OR REPLACE FUNCTION sistema.tocar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF coalesce(current_setting('sistema.copiando', true), '') = 'si' THEN RETURN NEW; END IF;
  NEW.actualizado_en := now();
  RETURN NEW;
END $$;

CREATE TABLE IF NOT EXISTS contabilidad.cuentas (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo             text,
  nombre             text,
  tipo               text,
  naturaleza         text,
  cuenta_padre_id    bigint,
  nivel              integer,
  permite_movimiento boolean,
  saldo_inicial      numeric(14,2),
  estatus            text,
  numero_secuencial  integer,
  deleted_at         timestamptz,
  creado_por         bigint,
  creado_en          timestamptz,
  actualizado_en     timestamptz,
  deleted_by         bigint,
  motivo_borrado     text,
  legacy_refs        jsonb,
  legacy_id          bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS cuentas_cuenta_padre_id_idx ON contabilidad.cuentas (cuenta_padre_id);
CREATE INDEX IF NOT EXISTS cuentas_creado_por_idx ON contabilidad.cuentas (creado_por);
DROP TRIGGER IF EXISTS cuentas_tocar ON contabilidad.cuentas;
CREATE TRIGGER cuentas_tocar BEFORE UPDATE ON contabilidad.cuentas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS contabilidad.centros_costo (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo            text,
  nombre            text,
  estatus           text,
  numero_secuencial integer,
  deleted_at        timestamptz,
  creado_en         timestamptz,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_id         bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS contabilidad.conceptos (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo            text,
  nombre            text,
  tipo              text,
  estatus           text,
  numero_secuencial integer,
  deleted_at        timestamptz,
  creado_en         timestamptz,
  cuenta_id         bigint,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_refs       jsonb,
  legacy_id         bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS conceptos_cuenta_id_idx ON contabilidad.conceptos (cuenta_id);

CREATE TABLE IF NOT EXISTS contabilidad.diarios (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo            text,
  nombre            text,
  tipo              text,
  estatus           text,
  numero_secuencial integer,
  deleted_at        timestamptz,
  creado_en         timestamptz,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_id         bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS contabilidad.tipos_pago (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre              text,
  requiere_referencia boolean,
  estatus             text,
  numero_secuencial   integer,
  deleted_at          timestamptz,
  creado_en           timestamptz,
  restringe_cuenta    text,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_id           bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS contabilidad.periodos_fiscales (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre              text,
  fecha_inicio        date,
  fecha_fin           date,
  estado              text,
  estatus             text,
  numero_secuencial   integer,
  deleted_at          timestamptz,
  creado_en           timestamptz,
  ejercicio           integer,
  creado_por          bigint,
  actualizado_en      timestamptz,
  closed_at           timestamptz,
  closed_by           integer,
  motivo_cierre       text,
  cierre_asiento_id   bigint,
  apertura_asiento_id bigint,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS periodos_fiscales_creado_por_idx ON contabilidad.periodos_fiscales (creado_por);
CREATE INDEX IF NOT EXISTS periodos_fiscales_cierre_asiento_id_idx ON contabilidad.periodos_fiscales (cierre_asiento_id);
CREATE INDEX IF NOT EXISTS periodos_fiscales_apertura_asiento_id_idx ON contabilidad.periodos_fiscales (apertura_asiento_id);
DROP TRIGGER IF EXISTS periodos_fiscales_tocar ON contabilidad.periodos_fiscales;
CREATE TRIGGER periodos_fiscales_tocar BEFORE UPDATE ON contabilidad.periodos_fiscales FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS contabilidad.periodos_contables (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  periodo_fiscal_id bigint,
  nombre            text,
  fecha_inicio      date,
  fecha_fin         date,
  estado            text,
  estatus           text,
  numero_secuencial integer,
  deleted_at        timestamptz,
  creado_en         timestamptz,
  tipo              text,
  numero            integer,
  creado_por        bigint,
  actualizado_en    timestamptz,
  closed_at         timestamptz,
  closed_by         integer,
  motivo_cierre     text,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_refs       jsonb,
  legacy_id         bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS periodos_contables_periodo_fiscal_id_idx ON contabilidad.periodos_contables (periodo_fiscal_id);
CREATE INDEX IF NOT EXISTS periodos_contables_creado_por_idx ON contabilidad.periodos_contables (creado_por);
DROP TRIGGER IF EXISTS periodos_contables_tocar ON contabilidad.periodos_contables;
CREATE TRIGGER periodos_contables_tocar BEFORE UPDATE ON contabilidad.periodos_contables FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS contabilidad.periodos_historial (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo           text,
  periodo_id     bigint,
  accion         text,
  motivo         text,
  detalle        text,
  usuario_id     bigint,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS periodos_historial_usuario_id_idx ON contabilidad.periodos_historial (usuario_id);
COMMENT ON COLUMN contabilidad.periodos_historial.periodo_id IS 'id del CRM sin traducir (referencia variable); se resuelve al migrar el módulo';

CREATE TABLE IF NOT EXISTS contabilidad.asientos (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero              text,
  diario_id           bigint,
  fecha               date,
  concepto_id         bigint,
  centro_costo_id     bigint,
  periodo_contable_id bigint,
  referencia          text,
  descripcion         text,
  total_debe          numeric(14,2),
  total_haber         numeric(14,2),
  estado              text,
  creado_por          bigint,
  creado_en           timestamptz,
  actualizado_en      timestamptz,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS asientos_diario_id_idx ON contabilidad.asientos (diario_id);
CREATE INDEX IF NOT EXISTS asientos_concepto_id_idx ON contabilidad.asientos (concepto_id);
CREATE INDEX IF NOT EXISTS asientos_centro_costo_id_idx ON contabilidad.asientos (centro_costo_id);
CREATE INDEX IF NOT EXISTS asientos_periodo_contable_id_idx ON contabilidad.asientos (periodo_contable_id);
CREATE INDEX IF NOT EXISTS asientos_creado_por_idx ON contabilidad.asientos (creado_por);
DROP TRIGGER IF EXISTS asientos_tocar ON contabilidad.asientos;
CREATE TRIGGER asientos_tocar BEFORE UPDATE ON contabilidad.asientos FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS contabilidad.asientos_detalle (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  asiento_id      bigint,
  cuenta_id       bigint,
  centro_costo_id bigint,
  descripcion     text,
  debe            numeric(14,2),
  haber           numeric(14,2),
  orden           integer,
  deleted_at      timestamptz,
  deleted_by      bigint,
  motivo_borrado  text,
  legacy_refs     jsonb,
  legacy_id       bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS asientos_detalle_asiento_id_idx ON contabilidad.asientos_detalle (asiento_id);
CREATE INDEX IF NOT EXISTS asientos_detalle_cuenta_id_idx ON contabilidad.asientos_detalle (cuenta_id);
CREATE INDEX IF NOT EXISTS asientos_detalle_centro_costo_id_idx ON contabilidad.asientos_detalle (centro_costo_id);

CREATE TABLE IF NOT EXISTS contabilidad.bancos (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre_banco       text,
  numero_cuenta      text,
  tipo_cuenta        text,
  moneda             text,
  saldo_actual       numeric(14,2),
  cuenta_contable_id bigint,
  estatus            text,
  numero_secuencial  integer,
  deleted_at         timestamptz,
  creado_en          timestamptz,
  deleted_by         bigint,
  motivo_borrado     text,
  legacy_refs        jsonb,
  legacy_id          bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS bancos_cuenta_contable_id_idx ON contabilidad.bancos (cuenta_contable_id);

CREATE TABLE IF NOT EXISTS contabilidad.banco_movimientos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  banco_id       bigint,
  tipo           text,
  fecha          date,
  monto          numeric(14,2),
  descripcion    text,
  referencia     text,
  conciliado     boolean,
  creado_por     bigint,
  creado_en      timestamptz,
  asiento_id     bigint,
  origen         text,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS banco_movimientos_banco_id_idx ON contabilidad.banco_movimientos (banco_id);
CREATE INDEX IF NOT EXISTS banco_movimientos_creado_por_idx ON contabilidad.banco_movimientos (creado_por);
CREATE INDEX IF NOT EXISTS banco_movimientos_asiento_id_idx ON contabilidad.banco_movimientos (asiento_id);

CREATE TABLE IF NOT EXISTS contabilidad.caja_chica (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre             text,
  responsable_id     bigint,
  monto_fondo        numeric(14,2),
  cuenta_contable_id bigint,
  saldo_actual       numeric(14,2),
  estatus            text,
  numero_secuencial  integer,
  deleted_at         timestamptz,
  creado_en          timestamptz,
  deleted_by         bigint,
  motivo_borrado     text,
  legacy_refs        jsonb,
  legacy_id          bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS caja_chica_responsable_id_idx ON contabilidad.caja_chica (responsable_id);
CREATE INDEX IF NOT EXISTS caja_chica_cuenta_contable_id_idx ON contabilidad.caja_chica (cuenta_contable_id);

CREATE TABLE IF NOT EXISTS contabilidad.caja_chica_movimientos (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  caja_chica_id    bigint,
  tipo             text,
  concepto_id      bigint,
  monto            numeric(14,2),
  fecha            date,
  descripcion      text,
  comprobante_path text,
  creado_por       bigint,
  creado_en        timestamptz,
  asiento_id       bigint,
  origen           text,
  deleted_at       timestamptz,
  deleted_by       bigint,
  motivo_borrado   text,
  legacy_refs      jsonb,
  legacy_id        bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS caja_chica_movimientos_caja_chica_id_idx ON contabilidad.caja_chica_movimientos (caja_chica_id);
CREATE INDEX IF NOT EXISTS caja_chica_movimientos_concepto_id_idx ON contabilidad.caja_chica_movimientos (concepto_id);
CREATE INDEX IF NOT EXISTS caja_chica_movimientos_creado_por_idx ON contabilidad.caja_chica_movimientos (creado_por);
CREATE INDEX IF NOT EXISTS caja_chica_movimientos_asiento_id_idx ON contabilidad.caja_chica_movimientos (asiento_id);

CREATE TABLE IF NOT EXISTS contabilidad.gasto_reglas (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  palabra         text,
  concepto_id     bigint,
  cuenta_id       bigint,
  centro_costo_id bigint,
  veces           integer,
  creado_por      bigint,
  creado_en       timestamptz,
  deleted_at      timestamptz,
  deleted_by      bigint,
  motivo_borrado  text,
  legacy_refs     jsonb,
  legacy_id       bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS gasto_reglas_concepto_id_idx ON contabilidad.gasto_reglas (concepto_id);
CREATE INDEX IF NOT EXISTS gasto_reglas_cuenta_id_idx ON contabilidad.gasto_reglas (cuenta_id);
CREATE INDEX IF NOT EXISTS gasto_reglas_centro_costo_id_idx ON contabilidad.gasto_reglas (centro_costo_id);
CREATE INDEX IF NOT EXISTS gasto_reglas_creado_por_idx ON contabilidad.gasto_reglas (creado_por);

CREATE TABLE IF NOT EXISTS contabilidad.gastos (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero            text,
  fecha             date,
  concepto_id       bigint,
  centro_costo_id   bigint,
  proveedor         text,
  monto             numeric(14,2),
  itbis_monto       numeric(14,2),
  total             numeric(14,2),
  tipo_pago_id      bigint,
  cuenta_id         bigint,
  estado            text,
  comprobante_path  text,
  numero_secuencial integer,
  creado_por        bigint,
  estatus           text,
  deleted_at        timestamptz,
  creado_en         timestamptz,
  ncf               text,
  rnc               text,
  descripcion       text,
  pago_origen_tipo  text,
  pago_origen_id    bigint,
  asiento_id        bigint,
  comprobante       text,
  origen_captura    text,
  fecha_vencimiento date,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_refs       jsonb,
  legacy_id         bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS gastos_concepto_id_idx ON contabilidad.gastos (concepto_id);
CREATE INDEX IF NOT EXISTS gastos_centro_costo_id_idx ON contabilidad.gastos (centro_costo_id);
CREATE INDEX IF NOT EXISTS gastos_tipo_pago_id_idx ON contabilidad.gastos (tipo_pago_id);
CREATE INDEX IF NOT EXISTS gastos_cuenta_id_idx ON contabilidad.gastos (cuenta_id);
CREATE INDEX IF NOT EXISTS gastos_creado_por_idx ON contabilidad.gastos (creado_por);
CREATE INDEX IF NOT EXISTS gastos_asiento_id_idx ON contabilidad.gastos (asiento_id);
COMMENT ON COLUMN contabilidad.gastos.pago_origen_id IS 'id del CRM sin traducir (referencia variable); se resuelve al migrar el módulo';

CREATE TABLE IF NOT EXISTS contabilidad.activos_fijos (
  id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo                 text,
  nombre                 text,
  categoria              text,
  fecha_adquisicion      date,
  costo_adquisicion      numeric(14,2),
  vida_util_meses        integer,
  valor_residual         numeric(14,2),
  depreciacion_acumulada numeric(14,2),
  cuenta_activo_id       bigint,
  cuenta_depreciacion_id bigint,
  ubicacion              text,
  responsable            text,
  estatus                text,
  numero_secuencial      integer,
  deleted_at             timestamptz,
  creado_en              timestamptz,
  deleted_by             bigint,
  motivo_borrado         text,
  legacy_refs            jsonb,
  legacy_id              bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS activos_fijos_cuenta_activo_id_idx ON contabilidad.activos_fijos (cuenta_activo_id);
CREATE INDEX IF NOT EXISTS activos_fijos_cuenta_depreciacion_id_idx ON contabilidad.activos_fijos (cuenta_depreciacion_id);

CREATE TABLE IF NOT EXISTS contabilidad.alertas (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo           text,
  severidad      text,
  mensaje        text,
  entidad        text,
  entidad_id     bigint,
  leida          boolean,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_id      bigint UNIQUE
);
COMMENT ON COLUMN contabilidad.alertas.entidad_id IS 'id del CRM sin traducir (referencia variable); se resuelve al migrar el módulo';

-- Llaves foráneas (también las de tablas anteriores que apuntan a las de este archivo)

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cuentas_cuenta_padre_id_fk') THEN
  ALTER TABLE contabilidad.cuentas ADD CONSTRAINT cuentas_cuenta_padre_id_fk FOREIGN KEY (cuenta_padre_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cuentas_creado_por_fk') THEN
  ALTER TABLE contabilidad.cuentas ADD CONSTRAINT cuentas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'conceptos_cuenta_id_fk') THEN
  ALTER TABLE contabilidad.conceptos ADD CONSTRAINT conceptos_cuenta_id_fk FOREIGN KEY (cuenta_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodos_fiscales_creado_por_fk') THEN
  ALTER TABLE contabilidad.periodos_fiscales ADD CONSTRAINT periodos_fiscales_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodos_fiscales_cierre_asiento_id_fk') THEN
  ALTER TABLE contabilidad.periodos_fiscales ADD CONSTRAINT periodos_fiscales_cierre_asiento_id_fk FOREIGN KEY (cierre_asiento_id) REFERENCES contabilidad.asientos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodos_fiscales_apertura_asiento_id_fk') THEN
  ALTER TABLE contabilidad.periodos_fiscales ADD CONSTRAINT periodos_fiscales_apertura_asiento_id_fk FOREIGN KEY (apertura_asiento_id) REFERENCES contabilidad.asientos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodos_contables_periodo_fiscal_id_fk') THEN
  ALTER TABLE contabilidad.periodos_contables ADD CONSTRAINT periodos_contables_periodo_fiscal_id_fk FOREIGN KEY (periodo_fiscal_id) REFERENCES contabilidad.periodos_fiscales(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodos_contables_creado_por_fk') THEN
  ALTER TABLE contabilidad.periodos_contables ADD CONSTRAINT periodos_contables_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodos_historial_usuario_id_fk') THEN
  ALTER TABLE contabilidad.periodos_historial ADD CONSTRAINT periodos_historial_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asientos_diario_id_fk') THEN
  ALTER TABLE contabilidad.asientos ADD CONSTRAINT asientos_diario_id_fk FOREIGN KEY (diario_id) REFERENCES contabilidad.diarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asientos_concepto_id_fk') THEN
  ALTER TABLE contabilidad.asientos ADD CONSTRAINT asientos_concepto_id_fk FOREIGN KEY (concepto_id) REFERENCES contabilidad.conceptos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asientos_centro_costo_id_fk') THEN
  ALTER TABLE contabilidad.asientos ADD CONSTRAINT asientos_centro_costo_id_fk FOREIGN KEY (centro_costo_id) REFERENCES contabilidad.centros_costo(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asientos_periodo_contable_id_fk') THEN
  ALTER TABLE contabilidad.asientos ADD CONSTRAINT asientos_periodo_contable_id_fk FOREIGN KEY (periodo_contable_id) REFERENCES contabilidad.periodos_contables(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asientos_creado_por_fk') THEN
  ALTER TABLE contabilidad.asientos ADD CONSTRAINT asientos_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asientos_detalle_asiento_id_fk') THEN
  ALTER TABLE contabilidad.asientos_detalle ADD CONSTRAINT asientos_detalle_asiento_id_fk FOREIGN KEY (asiento_id) REFERENCES contabilidad.asientos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asientos_detalle_cuenta_id_fk') THEN
  ALTER TABLE contabilidad.asientos_detalle ADD CONSTRAINT asientos_detalle_cuenta_id_fk FOREIGN KEY (cuenta_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asientos_detalle_centro_costo_id_fk') THEN
  ALTER TABLE contabilidad.asientos_detalle ADD CONSTRAINT asientos_detalle_centro_costo_id_fk FOREIGN KEY (centro_costo_id) REFERENCES contabilidad.centros_costo(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bancos_cuenta_contable_id_fk') THEN
  ALTER TABLE contabilidad.bancos ADD CONSTRAINT bancos_cuenta_contable_id_fk FOREIGN KEY (cuenta_contable_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'banco_movimientos_banco_id_fk') THEN
  ALTER TABLE contabilidad.banco_movimientos ADD CONSTRAINT banco_movimientos_banco_id_fk FOREIGN KEY (banco_id) REFERENCES contabilidad.bancos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'banco_movimientos_creado_por_fk') THEN
  ALTER TABLE contabilidad.banco_movimientos ADD CONSTRAINT banco_movimientos_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'banco_movimientos_asiento_id_fk') THEN
  ALTER TABLE contabilidad.banco_movimientos ADD CONSTRAINT banco_movimientos_asiento_id_fk FOREIGN KEY (asiento_id) REFERENCES contabilidad.asientos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'caja_chica_responsable_id_fk') THEN
  ALTER TABLE contabilidad.caja_chica ADD CONSTRAINT caja_chica_responsable_id_fk FOREIGN KEY (responsable_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'caja_chica_cuenta_contable_id_fk') THEN
  ALTER TABLE contabilidad.caja_chica ADD CONSTRAINT caja_chica_cuenta_contable_id_fk FOREIGN KEY (cuenta_contable_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'caja_chica_movimientos_caja_chica_id_fk') THEN
  ALTER TABLE contabilidad.caja_chica_movimientos ADD CONSTRAINT caja_chica_movimientos_caja_chica_id_fk FOREIGN KEY (caja_chica_id) REFERENCES contabilidad.caja_chica(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'caja_chica_movimientos_concepto_id_fk') THEN
  ALTER TABLE contabilidad.caja_chica_movimientos ADD CONSTRAINT caja_chica_movimientos_concepto_id_fk FOREIGN KEY (concepto_id) REFERENCES contabilidad.conceptos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'caja_chica_movimientos_creado_por_fk') THEN
  ALTER TABLE contabilidad.caja_chica_movimientos ADD CONSTRAINT caja_chica_movimientos_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'caja_chica_movimientos_asiento_id_fk') THEN
  ALTER TABLE contabilidad.caja_chica_movimientos ADD CONSTRAINT caja_chica_movimientos_asiento_id_fk FOREIGN KEY (asiento_id) REFERENCES contabilidad.asientos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gasto_reglas_concepto_id_fk') THEN
  ALTER TABLE contabilidad.gasto_reglas ADD CONSTRAINT gasto_reglas_concepto_id_fk FOREIGN KEY (concepto_id) REFERENCES contabilidad.conceptos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gasto_reglas_cuenta_id_fk') THEN
  ALTER TABLE contabilidad.gasto_reglas ADD CONSTRAINT gasto_reglas_cuenta_id_fk FOREIGN KEY (cuenta_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gasto_reglas_centro_costo_id_fk') THEN
  ALTER TABLE contabilidad.gasto_reglas ADD CONSTRAINT gasto_reglas_centro_costo_id_fk FOREIGN KEY (centro_costo_id) REFERENCES contabilidad.centros_costo(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gasto_reglas_creado_por_fk') THEN
  ALTER TABLE contabilidad.gasto_reglas ADD CONSTRAINT gasto_reglas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gastos_concepto_id_fk') THEN
  ALTER TABLE contabilidad.gastos ADD CONSTRAINT gastos_concepto_id_fk FOREIGN KEY (concepto_id) REFERENCES contabilidad.conceptos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gastos_centro_costo_id_fk') THEN
  ALTER TABLE contabilidad.gastos ADD CONSTRAINT gastos_centro_costo_id_fk FOREIGN KEY (centro_costo_id) REFERENCES contabilidad.centros_costo(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gastos_tipo_pago_id_fk') THEN
  ALTER TABLE contabilidad.gastos ADD CONSTRAINT gastos_tipo_pago_id_fk FOREIGN KEY (tipo_pago_id) REFERENCES contabilidad.tipos_pago(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gastos_cuenta_id_fk') THEN
  ALTER TABLE contabilidad.gastos ADD CONSTRAINT gastos_cuenta_id_fk FOREIGN KEY (cuenta_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gastos_creado_por_fk') THEN
  ALTER TABLE contabilidad.gastos ADD CONSTRAINT gastos_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gastos_asiento_id_fk') THEN
  ALTER TABLE contabilidad.gastos ADD CONSTRAINT gastos_asiento_id_fk FOREIGN KEY (asiento_id) REFERENCES contabilidad.asientos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'activos_fijos_cuenta_activo_id_fk') THEN
  ALTER TABLE contabilidad.activos_fijos ADD CONSTRAINT activos_fijos_cuenta_activo_id_fk FOREIGN KEY (cuenta_activo_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'activos_fijos_cuenta_depreciacion_id_fk') THEN
  ALTER TABLE contabilidad.activos_fijos ADD CONSTRAINT activos_fijos_cuenta_depreciacion_id_fk FOREIGN KEY (cuenta_depreciacion_id) REFERENCES contabilidad.cuentas(id) ON DELETE SET NULL;
END IF; END $$;
