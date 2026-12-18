# hon-4c2b · Revisión final de espaciado de Nómina (guardian-espaciado, 18-dic-2026)

Alcance: `apps/web/src/modulos/nomina/**` y `apps/web/src/modulos/ponchar/**` contra `docs/reglas-espaciado.md`, después de
aplicar los arreglos aprobados de `hon-4c2-espaciado.md` (ESP-hon4c2-001…007).

Método:
- Lectura del TSX tocado en la rama `modulo/hon-4c2b`.
- Búsqueda en todo el alcance de clases fuera de la escala: `gap/p/m/space` con 0.5, 1.5, 2.5, 3, 3.5, 5, 7 o `[...]`.
  Resultado: **0**.
- Búsqueda de radios sueltos (solo los puntos del PIN, `rounded-full`, que son un dibujo), de tarjetas con `px-`/`py-`
  distintos (0) y de pantallas con más de un `primary` (todas son excluyentes o están en modales).
- Medición con Playwright (build servido = código de la rama) en 390 y 768 (`pointer: coarse` emulado) y en 1280 (mouse),
  en claro y oscuro, con el usuario `e2e` y datos ficticios. Pantallas: las 9 pestañas de Nómina, las 5 vistas de
  Honorarios, Configuraciones › Reglas de ley, Banco y declaraciones, Honorarios y Ponche: reglas, `/ponchar` y
  `/kiosco-ponche`. Scripts y capturas en el scratchpad, fuera del repo. Raíz de 16 px en 390 y 768, y de 14 px en 1280
  (densidad: `p-6` = 21 y `h-12` = 42).

Resultado general:
- Ninguna vista ensancha la página: desborde ≤ 0 en todas las medidas y temas.
- Todas las tarjetas tienen el mismo relleno en los 4 lados: 16 en 390, 24 en 768 y 21 en 1280.
- No hay botones táctiles de menos de 44 px con `pointer: coarse` (las excepciones están abajo).

## Hallazgos de hon-4c2

| ID | Estado | Dónde | Evidencia |
|---|---|---|---|
| ESP-hon4c2-001 | Resuelto | `nomina/honorarios/Honorarios.tsx:37` | `PestanasGoo` «Vistas de honorarios» en lugar de `Alternar`. En 390 cada pestaña mide lo mismo que su texto (Acuerdos 85/85, Liquidaciones 110/110, Quién factura 108/108) y pasa a fila deslizable con flechas. Nada cortado ni pegado en claro ni en oscuro. |
| ESP-hon4c2-002 | Resuelto | `nomina/clases.ts:6`; `banco/BancoNomina.tsx:31`; `declaraciones/FormatosDecl.tsx:35`; `honorarios/CfgHonorarios.tsx:23`; `honorarios/ReportesHonorarios.tsx:30`; `reportes/TablaCosto.tsx:27`; `ausencias/ModalAusencia.tsx:90` | `BLOQUE` y las tarjetas de Configuración van con `p-6 max-sm:p-4`. Medido: Reglas de ley, Banco y declaraciones, Honorarios, Ponche: reglas y el kiosco dan 16/16/16/16 en 390, 24/24/24/24 en 768 y 21/21/21/21 en 1280, igual que Producción, Liquidaciones y Simulador. `ModalAusencia` usa `cn(BLOQUE, 'p-4')`; `cn` usa tailwind-merge, así que queda en 16 px dentro del modal. |
| ESP-hon4c2-003 | Resuelto (código) | `ponchar/kiosco/PaginaKiosco.tsx:92` | `variante={foto && t === estado.permitidas[0] ? 'primary' : 'soft'}`, igual que `PaginaPonchar.tsx:95`. «Tomarme la foto» (`:89`) pasa a `ghost` cuando hay foto, así que queda un solo botón lleno por paso. No se puede medir: la base `e2e` no tiene una persona con PIN. |
| ESP-hon4c2-004 | Resuelto | `ponchar/kiosco/PaginaKiosco.tsx:13,71,77,89,92` | `ALTO = 'h-12'` en los botones grandes. Mide 48 en 390 y 768, y 42 en 1280 (3 rem con la raíz a 14 px, como manda R2), ya no 35. |
| ESP-hon4c2-005 | Resuelto | `nomina/Empleados.tsx:56` | El botón del `Vacio` es `soft` `sm`. Con la lista vacía se ve un solo `ck-btn--primary` («Nuevo empleado» de la cabecera) en 390, 768 y 1280. |
| ESP-hon4c2-006 | Resuelto (código) | `nomina/ficha/Familia.tsx:36-37` | `abrirDep` cierra el formulario de formación y `abrirFor` cierra el de dependientes. «Editar» también pasa por ellas (`:38-39`), así que nunca hay dos «Guardar» llenos a la vez. |
| ESP-hon4c2-007 | Resuelto | `nomina/Pulso.tsx:67,69`; `nomina/ModalImportar.tsx:43,46` | `gap-2` en las listas y `gap-x-4` en la fila del vencimiento. No queda ningún `gap-1.5` ni `gap-x-3` en el alcance. |

## Nuevos
Ninguno. Lo cambiado en la rama (`Familia`, `Salarios`, `DetalleLiq`, `Marcas`, `ElegirEmpleado`, `PaginaPonchar`) usa
clases de la escala. Las acciones de fila nuevas son `BotonIcono`, con 2 como máximo por fila, y no agregan ningún botón
principal.

## Observaciones (no se cuentan)
- **Quincenas, título de la fila (`quincenas/Quincenas.tsx:63`):** el título es `ck-link` y mide 20 px de alto con
  `pointer: coarse`. Es anterior a esta ronda y es el patrón de lista del kit. La misma fila tiene «Abrir la …»
  (`BotonIcono`, 48 px), así que el pulgar tiene su área de 48. Es para Carlos si quiere que el título también llegue a 44.
- **Configuraciones, 390 px:** la pestaña «Banco y declaraciones» de la barra del área se corta (scrollWidth >
  clientWidth). Esa barra es de `modulos/configuracion` y del kit, no de Nómina.
- **Ponche: reglas:** hay un control de 16 px (la `Casilla` o el interruptor del kit). Ya está anotado en «Del kit» de
  hon-4c2.
- **Ya pendientes con Carlos, sin cambios:**
  - barra de `PestanasGoo` corrida 7 px en 768 (124 → 131) y 5 px en 1280 (98 → 103), alineada en 390;
  - `gap` global de `.ck-apilado`;
  - K-1…K-4;
  - radio del modal (T4).

## Cumplimiento por regla
| Regla | Estado | Nota |
|---|---|---|
| E1 Escala 8/16/24 | ✓ | 0 clases fuera de la escala en `nomina/**` y `ponchar/**` |
| E2 Agrupar 8/24 | ✓ | `gap-2` dentro y `gap-6`/`ck-apilado` entre grupos; el `gap` global de `.ck-apilado` sigue pendiente con Carlos |
| E3 Un solo margen | ⚠ | Título, filtros y contenido alineados; la barra de `PestanasGoo` (kit) sigue corrida 5–7 px, pendiente |
| E4 Relleno igual en 4 lados | ✓ | Todas las tarjetas medidas, iguales en los 4 lados |
| E5 Pulgar 48 / 8 | ✓ | Kiosco con 48 px en táctil; solo quedan el título `ck-link` de Quincenas y la `Casilla` del kit (observaciones) |
| T1 Rejilla 8 pt | ✓ | Sin alturas ni anchos sueltos |
| T2 Relleno 24 (16 celular) | ✓ | `p-6 max-sm:p-4` en todas las tarjetas de Nómina, Configuración y el kiosco |
| T3 Jerarquía | ✓ | Un título por tarjeta y detalles en `text-muted-foreground` |
| T4 Radios | ⚠ | Botón 8 y tarjeta 16; el radio del modal sigue pendiente (ui-5) |
| T5 Una acción principal | ✓ | Kiosco, Empleados vacío y Familia con un solo `primary`; el resto es excluyente o va en modales |
