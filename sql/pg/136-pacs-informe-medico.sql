-- 136 · Carlos, 22-dic-2026: «Que diga informe médico». El módulo abarca toda imagen médica, así que el correo del informe
-- deja de decir «informe radiológico». Solo cambia el asunto y el cuerpo guardados si siguen siendo los de fábrica; un
-- texto que la clínica ya personalizó no se toca. Idempotente.
UPDATE sistema.configuracion SET valor = 'Informe médico — {numero_estudio} — {nombre}'
  WHERE clave = 'pacs_informe_email_subject' AND valor = 'Informe radiológico — {numero_estudio} — {nombre}';
UPDATE sistema.configuracion SET valor = replace(valor, 'su informe radiológico del estudio', 'su informe médico del estudio')
  WHERE clave = 'pacs_informe_email_template'
    AND valor = E'Estimado/a {nombre},\n\nAdjunto encontrará su informe radiológico del estudio {numero_estudio} ({tipo_estudio} — {modalidad}).\n\nSi tiene alguna pregunta, no dude en contactarnos.\n\nAtentamente,\n{centro}';
