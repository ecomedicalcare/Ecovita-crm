# Estándar · Tipografía y jerarquía (TIP)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `tipografia-jerarquia.md §N`.

1. Una sola escala: título de página, título de sección, cuerpo, apoyo (`--ck-muted`) y micro. Los tamaños salen de `--font-*` o de las clases del kit, con `clamp()` en `10-responsive.css`. Un `font-size` en px suelto en un módulo es hallazgo.
2. Cada página tiene un solo `h1`. Los niveles no saltan (de h1 a h3 sin h2).
3. Interlineado de cuerpo de 1.4 a 1.6 y largo de línea de 45 a 90 caracteres en textos largos.
4. Las cifras de dinero y las tablas usan números tabulares (`font-variant-numeric: tabular-nums`) y van alineadas a la derecha.
5. Pesos: máximo 3 por pantalla. El negrito marca jerarquía, no decoración.
