# Estándar · Accesibilidad (A11)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `accesibilidad.md §N`.

1. WCAG 2.2 AA. Ver `auditor-accesibilidad`. Se suma `@axe-core/playwright` (`AXE=1` en `tools/auditoria/capturas.cjs`): cada violación `critical` o `serious` es hallazgo.
2. Todo se usa con el teclado y el foco se ve; los modales atrapan el foco y lo devuelven al cerrar.
3. Roles y nombres: botones de solo ícono con `aria-label`, listas y pestañas con sus roles completos.
4. Se respeta `prefers-reduced-motion` y el zoom al 200 %.
