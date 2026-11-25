# Plan · Revisión UI/UX clínica (HealthTech)

**Cuándo:** al terminar la migración completa (todos los módulos, Finanzas incluido) y **antes** de Eco IA
(`docs/plan-asistente-ia.md`). Pedido de Carlos del 25-nov-2026. Después de esta revisión va la prueba de ataque con
Strix (`docs/pendientes-produccion.md` §5).

**Cómo:** igual que la revisión Impecable (`docs/revision-impecable.md`): por módulo, **primero se le muestra a Carlos**
qué se ve hoy, qué cambiaría y por qué (capturas antes/después en claro y oscuro, celular y escritorio) y solo se aplica
lo que apruebe. Todo cambio va al kit (`apps/web/src/kit/`), no a estilos sueltos, y se adapta a Personalizar.

## 1 · Las reglas de Carlos (el encargo)

Diseñador UI/UX senior de software clínico. Optimizar cada componente con estas reglas:

**Paleta (enfoque clínico, baja fatiga visual)**
- Fondo principal gris muy claro o blanco hueso (`#F8FAFC` / `#F9FAFB`), nunca blanco puro de fondo.
- Superficies y tarjetas blanco `#FFFFFF` con borde sutil `#E2E8F0`.
- Primario sereno: azul médico `#0284C7` o verde azulado `#0D9488`.
- Semánticos de uso estricto: crítico / alergias / urgencia rojo `#EF4444` sobre `#FEF2F2`; advertencia / pendiente ámbar
  `#F59E0B` sobre `#FFFBEB`; normal / completado / estable esmeralda `#10B981` sobre `#ECFDF5`.
- Texto `#0F172A` para títulos y datos del paciente, `#475569` para etiquetas; nunca negro puro.

**Formas y espaciado**
- Radios moderados: 6–8 px en tarjetas y botones, 4 px en campos. Nada infantil.
- Densidad alta pero respirable: múltiplos de 4/8 px, relleno interno de 12–16 px.
- Sombras mínimas o nulas: bordes de 1 px antes que sombras pesadas.

**Tipografía y jerarquía**
- Sans-serif muy legible (Inter, Plus Jakarta Sans o Roboto).
- `tabular-nums` en signos vitales, dosis, fechas, horas y montos.
- Nombre, edad, sexo y alertas (alergias) del paciente con el mayor contraste y siempre visibles arriba.

**Por componente**
- Tablas de pacientes/citas: hover sutil, filas de 44–48 px, acciones rápidas a la derecha.
- Formularios clínicos: etiqueta siempre visible arriba del campo (nunca solo placeholder).
- Botones: un solo primario sólido por vista; secundarios con contorno o fantasma.

**Modal Personalizar:** cada paleta base del CRM tiene que cumplir todo lo anterior; las que no, se optimizan paso a paso.

**Salida por componente:** refactor aplicando las reglas (CSS del kit) + breve explicación de las mejoras de usabilidad
clínica aplicadas.

## 2 · Choques con las reglas actuales: decide Carlos antes de empezar

| Regla nueva | Regla actual (CLAUDE.md / kit) | Opciones |
|---|---|---|
| Radios 6–8 px, 4 px en campos | Pestañas «liquid» (`PestanasGoo`) y botones `ck-btn` redondeados | Mantener las pastillas solo en pestañas y bajar el radio del resto, o aplicar 8 px en todo |
| Sombras mínimas, borde de 1 px | Efecto hondo, vidrio (`.ck-vidrio`) y profundidad en tarjetas | Opción «Clínica» en Personalizar (plana) como predeterminada, sin quitar las otras |
| Fondo `#F8FAFC`, tarjetas blancas | Paletas, vidrio y fondo con corriente de Personalizar | Paleta base «Clínica» que cumpla todo; las demás se ajustan al contraste mínimo |
| Un solo botón primario por vista | Cabeceras con varias acciones (p. ej. Ventas: Caja · Cotización · Nueva factura) | Dejar un primario y pasar los demás a fantasma |

## 3 · Herramientas (todas activas en la sesión de revisión)

- **Impeccable** (`ecovita-diseno`): `critique` → `audit` → `polish` por módulo.
- **gstack** (`ecovita-seguridad`): `plan-design-review` para el plan, `design-review` para la auditoría visual en vivo.
- **ui-ux-behaves**: `review` y `audit` (estados vacíos, carga, error; tablas, formularios, diálogos, pestañas, fechas).
- **ui-design-review**: `review` → `polish` con capturas renderizadas; `compare` contra productos reales (UXKIN).
- **dashboard-design**: pulsos, KPIs, Reportes y el Panel financiero.
- **vectorlab-ux-skills**: spacing, typography, colour-palette, forms, labels, empty-states, icon-buttons, motion,
  reduced-motion, viewports.
- **design:accessibility-review**: contraste WCAG 2.1 AA (y APCA) de cada paleta de Personalizar, foco y teclado.
- **ecovita-uiux** (UI UX Pro Max) y **ecovita-frontend** (Frontend Stack): criterio de componentes.
- Verificación: `npm run auditar-kit`, `tools/qa-responsive.cjs` (240–1440 px; desde el 25-nov también avisa de pestañas,
  botones, chips y etiquetas cuyo texto pasa de su borde o queda tapado por su contenedor), Playwright en claro y oscuro.
- Herramientas que se suman para la auditoría final (gratis, se corren en local con datos ficticios):
  - **axe-core** (`@axe-core/playwright`): accesibilidad automática WCAG 2.1 AA en cada pantalla y modal.
  - **Lighthouse CI**: rendimiento, accesibilidad y buenas prácticas por ruta, con puntaje mínimo.
  - **pa11y-ci**: segunda opinión de accesibilidad sobre la lista de rutas.
  - **Capturas comparadas** (`toHaveScreenshot` de Playwright): antes/después de cada cambio de diseño para que nada se
    mueva sin querer.
  - Skills ya instaladas: `gstack design-review` / `plan-design-review`, `ui-ux-behaves`, `ui-design-review`,
    `dashboard-design`, `vectorlab-ux-skills`, `design:accessibility-review`, Impeccable, UI UX Pro Max y
    `code-review-skill`. Si aparece otra skill o repo útil se agrega a `ecovita-skills` antes de empezar.
- Regla de esta revisión (y de todo el CRM): **nada cortado ni ensanchado** (CLAUDE.md, 25-nov-2026).

## 4 · Orden de trabajo

1. **Tokens del kit** (`01-variables.css`, `02-variables-tema.css`): paleta base «Clínica», semánticos estrictos,
   radios, sombras, tipografía y `tabular-nums` global en números.
2. **Personalizar:** medir el contraste de cada paleta base (texto, etiquetas, semánticos, botones en claro y oscuro) y
   proponer los ajustes paso a paso.
3. **Piezas del kit en `/kit`:** tabla (`.ck-lista` + `.ck-filas`, 44–48 px), campos con etiqueta arriba, botones
   (un primario), modales, pestañas, pulsos, avisos.
4. **Cabecera del paciente** en Historia clínica, Agenda, PACS, Recetas y Evaluaciones: nombre, edad, sexo y alergias
   siempre visibles y con el mayor contraste.
5. **Módulo por módulo** en el orden del menú, con capturas antes/después para Carlos.
6. **Informe final**: lo cambiado, lo que quedó igual por decisión de Carlos y el contraste medido de cada paleta.
