-- ═══════════════════════════════════════════════════════════════
-- ECOMEDICC · Plataforma JS · 001 · Sesiones JWT (refresh tokens)
-- Tabla NUEVA; no toca ninguna tabla del CRM PHP. Se puede ejecutar varias veces.
-- Ejecutar en phpMyAdmin sobre la misma base del CRM antes de usar la API.
-- ═══════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS jwt_sesiones (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_user_id INT             NOT NULL,
  jti_hash      CHAR(64)        NOT NULL COMMENT 'SHA-256 del jti del refresh token (nunca el token)',
  familia       CHAR(36)        NOT NULL COMMENT 'Cadena de rotación; se revoca completa si se reutiliza un token',
  expira_en     DATETIME        NOT NULL,
  revocado_en   DATETIME        NULL,
  ip            VARCHAR(45)     NULL,
  user_agent    VARCHAR(255)    NULL,
  creado_en     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_jwt_sesiones_jti (jti_hash),
  KEY ix_jwt_sesiones_familia (familia),
  KEY ix_jwt_sesiones_usuario (admin_user_id),
  KEY ix_jwt_sesiones_expira (expira_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Limpieza sugerida (cron): DELETE FROM jwt_sesiones WHERE expira_en < NOW() - INTERVAL 7 DAY;
