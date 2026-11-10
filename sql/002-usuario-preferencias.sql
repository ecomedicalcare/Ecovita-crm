-- Preferencias de aspecto por usuario («Personalizar»). Es la MISMA tabla que crea el CRM PHP
-- (includes/crm-prefs.php › crmPrefsTabla, Ronda 61): idempotente, no cambia nada si ya existe.
CREATE TABLE IF NOT EXISTS usuario_preferencias (
    usuario_id INT UNSIGNED NOT NULL PRIMARY KEY,
    prefs      TEXT NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
