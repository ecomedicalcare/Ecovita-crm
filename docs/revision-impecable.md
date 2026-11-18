# Revisión «impecable» del diseño (regla de Carlos)

Skill: **Impeccable** (`ecovita-diseno@ecovita-skills`, carpeta `plugins/diseno/skills/impeccable/` de ecovita-skills).
Se consulta **siempre** al migrar un módulo y se usa para revisar los ya migrados. Mandan las reglas del repo
(`CLAUDE.md`, `docs/flujo-migracion.md` §1b–1f) y el kit: la skill ayuda a encontrar fallas, no cambia la línea gráfica.

## Cómo se usa
- **Modo Operate** (CRM: tablas, formularios, paneles): precisión, consistencia y lectura rápida.
- Antes de tocar estilos se lee `reference/craft-floor.md` de la skill (piso de calidad y prohibiciones).
- Se mira el resultado **renderizado**: celular (390), tablet (820), escritorio (1280 y 1440) con el menú lateral abierto y
  cerrado, claro y oscuro, y con dos paletas de Personalizar.
- Toda corrección se hace con piezas del kit (`apps/web/src/kit/`). Si el arreglo es del kit, se arregla en el kit y mejora
  todos los módulos a la vez.

## Al migrar un módulo (antes de cerrarlo)
1. `critique`: jerarquía, orden de las acciones, estados vacíos, errores y textos.
2. `audit`: accesibilidad (foco visible, etiquetas, contraste, tamaño táctil ≥ 40 px), responsive, rendimiento.
3. `polish`: espaciado, alineación, iconos, estados hover/activo/foco, animaciones con `prefers-reduced-motion`.
4. Lo encontrado y lo corregido se anota en la ficha `docs/modulos/<clave>.md`, sección «Revisión impecable».

## Módulos ya migrados: primero se le muestra a Carlos
1. Se revisa el módulo como arriba **sin cambiar nada**.
2. Se le presenta a Carlos una tabla por módulo, con capturas: **qué se ve hoy · qué cambiaría · por qué · archivo · ¿toca el kit?**
3. Solo se aplica lo que Carlos apruebe; lo rechazado se anota para no volver a proponerlo.

## Avance
| Módulo | Revisión | Propuesta enviada | Aprobado | Aplicado |
|---|---|---|---|---|
| Kit y shell (menú, encabezado, Personalizar) | ⬜ | | | |
| Mi perfil | ⬜ | | | |
| Usuarios | ⬜ | | | |
| Pacientes | ⬜ | | | |
| Médicos | ⬜ | | | |
| Historia clínica | ⬜ | | | |
| Agenda | ⬜ | | | |
| Tareas | ⬜ | | | |
| Certificados | ⬜ | | | |
| Recetas y Órdenes | ⬜ | | | |
| Vademécum | ⬜ | | | |
| Médico-legales | ⬜ | | | |
| Plantillas | ⬜ | | | |
| Evaluación médica (lista) | ⬜ | | | |
