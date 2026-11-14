-- 009 · Agenda: citas (+ papelera), estudios, pagos, espera, recordatorios, tareas, turnos y calendario. Generado por tools/pg/generar.py desde la estructura del CRM: no editar a mano.

CREATE TABLE IF NOT EXISTS agenda.citas (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre               text,
  paciente_nombre      text,
  paciente_apellido    text,
  estudio              text,
  item_id              bigint,
  costo_original       numeric(10,2),
  descuento_tipo       text,
  descuento_valor      numeric(10,2),
  descuento_motivo     text,
  costo_final          numeric(10,2),
  metodo_pago_id       bigint,
  cuenta_destino_tipo  text,
  banco_destino_id     bigint,
  caja_destino_id      bigint,
  asiento_id           bigint,
  email                text,
  telefono             text,
  cedula_pasaporte     text,
  direccion            text,
  medico_id            bigint,
  paciente_id          bigint,
  fecha                timestamptz,
  estado               text,
  fecha_registro       timestamptz,
  ultimo_recordatorio  timestamptz,
  fecha_actualizacion  timestamptz,
  notas                text,
  ip_address           text,
  imagen_receta        text,
  mensaje_contacto     text,
  origen               text,
  hora_llegada         timestamptz,
  hora_inicio_atencion timestamptz,
  pagado_at            timestamptz,
  pagado_por           bigint,
  monto_pagado         numeric(12,2),
  fecha_nacimiento     date,
  sexo                 text,
  nacionalidad         text,
  duracion_manual      integer,
  urgente              boolean,
  deleted_at           timestamptz,
  deleted_by           bigint,
  motivo_borrado       text,
  legacy_refs          jsonb,
  papelera_datos       jsonb,
  legacy_id            bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS citas_item_id_idx ON agenda.citas (item_id);
CREATE INDEX IF NOT EXISTS citas_metodo_pago_id_idx ON agenda.citas (metodo_pago_id);
CREATE INDEX IF NOT EXISTS citas_banco_destino_id_idx ON agenda.citas (banco_destino_id);
CREATE INDEX IF NOT EXISTS citas_caja_destino_id_idx ON agenda.citas (caja_destino_id);
CREATE INDEX IF NOT EXISTS citas_asiento_id_idx ON agenda.citas (asiento_id);
CREATE INDEX IF NOT EXISTS citas_medico_id_idx ON agenda.citas (medico_id);
CREATE INDEX IF NOT EXISTS citas_paciente_id_idx ON agenda.citas (paciente_id);
CREATE INDEX IF NOT EXISTS citas_pagado_por_idx ON agenda.citas (pagado_por);

CREATE TABLE IF NOT EXISTS agenda.cita_estudios (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id             bigint,
  item_id             bigint,
  estudio             text,
  costo               numeric(10,2),
  medico_id           bigint,
  duracion_minutos    integer,
  metodo_pago_id      bigint,
  cuenta_destino_tipo text,
  banco_destino_id    bigint,
  caja_destino_id     bigint,
  orden               integer,
  creado_en           timestamptz,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  papelera_datos      jsonb,
  legacy_tabla        text,
  legacy_id           bigint,
  UNIQUE (legacy_tabla, legacy_id)
);
CREATE INDEX IF NOT EXISTS cita_estudios_cita_id_idx ON agenda.cita_estudios (cita_id);
CREATE INDEX IF NOT EXISTS cita_estudios_item_id_idx ON agenda.cita_estudios (item_id);
CREATE INDEX IF NOT EXISTS cita_estudios_medico_id_idx ON agenda.cita_estudios (medico_id);
CREATE INDEX IF NOT EXISTS cita_estudios_metodo_pago_id_idx ON agenda.cita_estudios (metodo_pago_id);
CREATE INDEX IF NOT EXISTS cita_estudios_banco_destino_id_idx ON agenda.cita_estudios (banco_destino_id);
CREATE INDEX IF NOT EXISTS cita_estudios_caja_destino_id_idx ON agenda.cita_estudios (caja_destino_id);

CREATE TABLE IF NOT EXISTS agenda.cita_pagos (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id             bigint,
  metodo_pago_id      bigint,
  cuenta_destino_tipo text,
  banco_destino_id    bigint,
  caja_destino_id     bigint,
  monto               numeric(12,2),
  creado_en           timestamptz,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_refs         jsonb,
  legacy_id           bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS cita_pagos_cita_id_idx ON agenda.cita_pagos (cita_id);
CREATE INDEX IF NOT EXISTS cita_pagos_metodo_pago_id_idx ON agenda.cita_pagos (metodo_pago_id);
CREATE INDEX IF NOT EXISTS cita_pagos_banco_destino_id_idx ON agenda.cita_pagos (banco_destino_id);
CREATE INDEX IF NOT EXISTS cita_pagos_caja_destino_id_idx ON agenda.cita_pagos (caja_destino_id);

CREATE TABLE IF NOT EXISTS agenda.lista_espera (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id        bigint,
  paciente_id    bigint,
  nombre         text,
  telefono       text,
  email          text,
  estudio        text,
  medico_id      bigint,
  preferencia    text,
  notas          text,
  estado         text,
  creado_por     bigint,
  creado_en      timestamptz,
  actualizado_en timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS lista_espera_cita_id_idx ON agenda.lista_espera (cita_id);
CREATE INDEX IF NOT EXISTS lista_espera_paciente_id_idx ON agenda.lista_espera (paciente_id);
CREATE INDEX IF NOT EXISTS lista_espera_medico_id_idx ON agenda.lista_espera (medico_id);
CREATE INDEX IF NOT EXISTS lista_espera_creado_por_idx ON agenda.lista_espera (creado_por);
DROP TRIGGER IF EXISTS lista_espera_tocar ON agenda.lista_espera;
CREATE TRIGGER lista_espera_tocar BEFORE UPDATE ON agenda.lista_espera FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS agenda.cita_recordatorios (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id        bigint,
  disparo_clave  text,
  canal          text,
  fecha_envio    timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS cita_recordatorios_cita_id_idx ON agenda.cita_recordatorios (cita_id);

CREATE TABLE IF NOT EXISTS agenda.recordatorios_enviados (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id        bigint,
  enviado_por    bigint,
  fecha_envio    timestamptz,
  tipo_envio     text,
  destinatario   text,
  estado         text,
  error_mensaje  text,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS recordatorios_enviados_cita_id_idx ON agenda.recordatorios_enviados (cita_id);
CREATE INDEX IF NOT EXISTS recordatorios_enviados_enviado_por_idx ON agenda.recordatorios_enviados (enviado_por);

CREATE TABLE IF NOT EXISTS agenda.historial_citas (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id         bigint,
  usuario_id      bigint,
  accion          text,
  estado_anterior text,
  estado_nuevo    text,
  comentario      text,
  fecha_cambio    timestamptz,
  deleted_at      timestamptz,
  deleted_by      bigint,
  motivo_borrado  text,
  legacy_refs     jsonb,
  legacy_id       bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS historial_citas_cita_id_idx ON agenda.historial_citas (cita_id);
CREATE INDEX IF NOT EXISTS historial_citas_usuario_id_idx ON agenda.historial_citas (usuario_id);

CREATE TABLE IF NOT EXISTS agenda.tareas (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  titulo         text,
  descripcion    text,
  fecha          date,
  hora           time,
  duracion       integer,
  prioridad      text,
  categoria      text,
  repetir        text,
  compartida     boolean,
  completada     boolean,
  completada_en  timestamptz,
  completada_por bigint,
  paciente_id    bigint,
  cita_id        bigint,
  asignado_a     bigint,
  creado_por     bigint,
  creado_en      timestamptz,
  actualizado_en timestamptz,
  deleted_at     timestamptz,
  deleted_by     integer,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS tareas_completada_por_idx ON agenda.tareas (completada_por);
CREATE INDEX IF NOT EXISTS tareas_paciente_id_idx ON agenda.tareas (paciente_id);
CREATE INDEX IF NOT EXISTS tareas_cita_id_idx ON agenda.tareas (cita_id);
CREATE INDEX IF NOT EXISTS tareas_asignado_a_idx ON agenda.tareas (asignado_a);
CREATE INDEX IF NOT EXISTS tareas_creado_por_idx ON agenda.tareas (creado_por);
DROP TRIGGER IF EXISTS tareas_tocar ON agenda.tareas;
CREATE TRIGGER tareas_tocar BEFORE UPDATE ON agenda.tareas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS agenda.turnos_pantalla (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id     bigint,
  creado_at      timestamptz,
  fuente         text,
  herramientas   text,
  accion         text,
  registro_id    bigint,
  tokens_in      integer,
  tokens_out     integer,
  costo_usd      numeric(10,6),
  ms             integer,
  ok             boolean,
  error          text,
  no_entendida   text,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS turnos_pantalla_usuario_id_idx ON agenda.turnos_pantalla (usuario_id);
COMMENT ON COLUMN agenda.turnos_pantalla.registro_id IS 'id del CRM sin traducir (referencia variable); se resuelve al migrar el módulo';

CREATE TABLE IF NOT EXISTS sistema.horarios_atencion (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dia_semana     integer,
  hora_inicio    time,
  hora_fin       time,
  activo         boolean,
  max_citas_dia  integer,
  pausa_inicio   time,
  pausa_fin      time,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_id      bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS sistema.dias_festivos (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre              text,
  fecha               date,
  tipo                text,
  fecha_original      date,
  activo              boolean,
  descripcion         text,
  fecha_creacion      timestamptz,
  fecha_actualizacion timestamptz,
  hora_cierre         time,
  deleted_at          timestamptz,
  deleted_by          bigint,
  motivo_borrado      text,
  legacy_id           bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS sistema.feriados (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fecha          date,
  descripcion    text,
  tipo           text,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_id      bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS sistema.notificaciones_log (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id         bigint,
  tipo            text,
  canal           text,
  telefono        text,
  mensaje_enviado text,
  estado          text,
  wa_message_id   text,
  error_detalle   text,
  fecha_envio     timestamptz,
  deleted_at      timestamptz,
  deleted_by      bigint,
  motivo_borrado  text,
  legacy_refs     jsonb,
  legacy_id       bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS notificaciones_log_cita_id_idx ON sistema.notificaciones_log (cita_id);

CREATE TABLE IF NOT EXISTS sistema.notificaciones_usuarios (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id     bigint,
  tipo           text,
  titulo         text,
  mensaje        text,
  leida          boolean,
  fecha_creacion timestamptz,
  fecha_lectura  timestamptz,
  accion_url     text,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS notificaciones_usuarios_usuario_id_idx ON sistema.notificaciones_usuarios (usuario_id);

CREATE TABLE IF NOT EXISTS sistema.eco_eventos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id     bigint,
  tipo           text,
  ref            text,
  modulo         text,
  texto          text,
  creado_en      timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS eco_eventos_usuario_id_idx ON sistema.eco_eventos (usuario_id);

CREATE TABLE IF NOT EXISTS sistema.eco_saludos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id     bigint,
  fecha          date,
  actualizado    timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text,
  legacy_refs    jsonb,
  legacy_id      bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS eco_saludos_usuario_id_idx ON sistema.eco_saludos (usuario_id);

-- Llaves foráneas (también las de tablas anteriores que apuntan a las de este archivo)

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facturas_cita_id_fk') THEN
  ALTER TABLE finanzas.facturas ADD CONSTRAINT facturas_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_item_id_fk') THEN
  ALTER TABLE agenda.citas ADD CONSTRAINT citas_item_id_fk FOREIGN KEY (item_id) REFERENCES finanzas.items(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_metodo_pago_id_fk') THEN
  ALTER TABLE agenda.citas ADD CONSTRAINT citas_metodo_pago_id_fk FOREIGN KEY (metodo_pago_id) REFERENCES contabilidad.tipos_pago(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_banco_destino_id_fk') THEN
  ALTER TABLE agenda.citas ADD CONSTRAINT citas_banco_destino_id_fk FOREIGN KEY (banco_destino_id) REFERENCES contabilidad.bancos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_caja_destino_id_fk') THEN
  ALTER TABLE agenda.citas ADD CONSTRAINT citas_caja_destino_id_fk FOREIGN KEY (caja_destino_id) REFERENCES contabilidad.caja_chica(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_asiento_id_fk') THEN
  ALTER TABLE agenda.citas ADD CONSTRAINT citas_asiento_id_fk FOREIGN KEY (asiento_id) REFERENCES contabilidad.asientos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_medico_id_fk') THEN
  ALTER TABLE agenda.citas ADD CONSTRAINT citas_medico_id_fk FOREIGN KEY (medico_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_paciente_id_fk') THEN
  ALTER TABLE agenda.citas ADD CONSTRAINT citas_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_pagado_por_fk') THEN
  ALTER TABLE agenda.citas ADD CONSTRAINT citas_pagado_por_fk FOREIGN KEY (pagado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_estudios_cita_id_fk') THEN
  ALTER TABLE agenda.cita_estudios ADD CONSTRAINT cita_estudios_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_estudios_item_id_fk') THEN
  ALTER TABLE agenda.cita_estudios ADD CONSTRAINT cita_estudios_item_id_fk FOREIGN KEY (item_id) REFERENCES finanzas.items(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_estudios_medico_id_fk') THEN
  ALTER TABLE agenda.cita_estudios ADD CONSTRAINT cita_estudios_medico_id_fk FOREIGN KEY (medico_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_estudios_metodo_pago_id_fk') THEN
  ALTER TABLE agenda.cita_estudios ADD CONSTRAINT cita_estudios_metodo_pago_id_fk FOREIGN KEY (metodo_pago_id) REFERENCES contabilidad.tipos_pago(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_estudios_banco_destino_id_fk') THEN
  ALTER TABLE agenda.cita_estudios ADD CONSTRAINT cita_estudios_banco_destino_id_fk FOREIGN KEY (banco_destino_id) REFERENCES contabilidad.bancos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_estudios_caja_destino_id_fk') THEN
  ALTER TABLE agenda.cita_estudios ADD CONSTRAINT cita_estudios_caja_destino_id_fk FOREIGN KEY (caja_destino_id) REFERENCES contabilidad.caja_chica(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_pagos_cita_id_fk') THEN
  ALTER TABLE agenda.cita_pagos ADD CONSTRAINT cita_pagos_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_pagos_metodo_pago_id_fk') THEN
  ALTER TABLE agenda.cita_pagos ADD CONSTRAINT cita_pagos_metodo_pago_id_fk FOREIGN KEY (metodo_pago_id) REFERENCES contabilidad.tipos_pago(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_pagos_banco_destino_id_fk') THEN
  ALTER TABLE agenda.cita_pagos ADD CONSTRAINT cita_pagos_banco_destino_id_fk FOREIGN KEY (banco_destino_id) REFERENCES contabilidad.bancos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_pagos_caja_destino_id_fk') THEN
  ALTER TABLE agenda.cita_pagos ADD CONSTRAINT cita_pagos_caja_destino_id_fk FOREIGN KEY (caja_destino_id) REFERENCES contabilidad.caja_chica(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lista_espera_cita_id_fk') THEN
  ALTER TABLE agenda.lista_espera ADD CONSTRAINT lista_espera_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lista_espera_paciente_id_fk') THEN
  ALTER TABLE agenda.lista_espera ADD CONSTRAINT lista_espera_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lista_espera_medico_id_fk') THEN
  ALTER TABLE agenda.lista_espera ADD CONSTRAINT lista_espera_medico_id_fk FOREIGN KEY (medico_id) REFERENCES clinico.medicos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lista_espera_creado_por_fk') THEN
  ALTER TABLE agenda.lista_espera ADD CONSTRAINT lista_espera_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cita_recordatorios_cita_id_fk') THEN
  ALTER TABLE agenda.cita_recordatorios ADD CONSTRAINT cita_recordatorios_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recordatorios_enviados_cita_id_fk') THEN
  ALTER TABLE agenda.recordatorios_enviados ADD CONSTRAINT recordatorios_enviados_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recordatorios_enviados_enviado_por_fk') THEN
  ALTER TABLE agenda.recordatorios_enviados ADD CONSTRAINT recordatorios_enviados_enviado_por_fk FOREIGN KEY (enviado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'historial_citas_cita_id_fk') THEN
  ALTER TABLE agenda.historial_citas ADD CONSTRAINT historial_citas_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'historial_citas_usuario_id_fk') THEN
  ALTER TABLE agenda.historial_citas ADD CONSTRAINT historial_citas_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tareas_completada_por_fk') THEN
  ALTER TABLE agenda.tareas ADD CONSTRAINT tareas_completada_por_fk FOREIGN KEY (completada_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tareas_paciente_id_fk') THEN
  ALTER TABLE agenda.tareas ADD CONSTRAINT tareas_paciente_id_fk FOREIGN KEY (paciente_id) REFERENCES clinico.pacientes(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tareas_cita_id_fk') THEN
  ALTER TABLE agenda.tareas ADD CONSTRAINT tareas_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tareas_asignado_a_fk') THEN
  ALTER TABLE agenda.tareas ADD CONSTRAINT tareas_asignado_a_fk FOREIGN KEY (asignado_a) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tareas_creado_por_fk') THEN
  ALTER TABLE agenda.tareas ADD CONSTRAINT tareas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'turnos_pantalla_usuario_id_fk') THEN
  ALTER TABLE agenda.turnos_pantalla ADD CONSTRAINT turnos_pantalla_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notificaciones_log_cita_id_fk') THEN
  ALTER TABLE sistema.notificaciones_log ADD CONSTRAINT notificaciones_log_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notificaciones_usuarios_usuario_id_fk') THEN
  ALTER TABLE sistema.notificaciones_usuarios ADD CONSTRAINT notificaciones_usuarios_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'eco_eventos_usuario_id_fk') THEN
  ALTER TABLE sistema.eco_eventos ADD CONSTRAINT eco_eventos_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'eco_saludos_usuario_id_fk') THEN
  ALTER TABLE sistema.eco_saludos ADD CONSTRAINT eco_saludos_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;
