# Estándar · Responsive (RES)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `responsive.md §N`.

1. Ver `auditor-responsive` y `CLAUDE.md`: de 240 a 1920 px nada se sale ni se corta, y la página nunca es más ancha que la pantalla.
2. Capturas de los auditores: 360, 768, 1024, 1366 y 1920 px. La revisión fina la hace `tools/qa-responsive.cjs` (240–1440 px).
3. Los objetivos táctiles miden por lo menos 24 × 24 px (WCAG 2.5.8), y 44 px en las acciones principales del celular.
4. Los hallazgos usan el formato único con el prefijo RES.
