-- logo-2b (docs/propuesta-logo-clinica.md, Carlos 13-dic-2026): el logo de la pantalla de turnos ya no se sube aparte.
-- La TV usa el «logo para fondos oscuros» de Mi empresa › Identidad en documentos (una sola fuente, como el Brand Kit
-- de los CRM). Si una clínica tenía logo propio de la TV y no tenía logo oscuro, ese logo pasa a ser el oscuro; luego
-- la clave vieja queda vacía, así ningún logo queda en uso sin forma de quitarlo. Idempotente.
INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en)
SELECT 'clinic_logo_white_path', tv.valor, 'string', 'clinica', now()
  FROM sistema.configuracion tv
 WHERE tv.clave = 'tv_logo_path' AND btrim(coalesce(tv.valor, '')) <> ''
ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = now()
 WHERE btrim(coalesce(sistema.configuracion.valor, '')) = '';

UPDATE sistema.configuracion SET valor = '', actualizado_en = now()
 WHERE clave = 'tv_logo_path' AND btrim(coalesce(valor, '')) <> '';
