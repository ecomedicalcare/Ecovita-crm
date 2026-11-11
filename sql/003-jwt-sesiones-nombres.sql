-- ═══════════════════════════════════════════════════════════════
-- Ecognia · 003 · Nombres de las sesiones de Ecognia («Celular de recepción», «PC del consultorio»…)
-- = sesiones_activas.nombre_personalizado del CRM, para las sesiones de Ecognia (jwt_sesiones, por familia).
-- Tabla NUEVA; no toca ninguna tabla del CRM. Se puede ejecutar varias veces (la API también la crea sola).
-- ═══════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS jwt_sesiones_nombres (
  familia        CHAR(36)    NOT NULL,
  admin_user_id  INT         NOT NULL,
  nombre         VARCHAR(80) NOT NULL,
  actualizado_en DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (familia),
  KEY ix_jwt_sesiones_nombres_usuario (admin_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
