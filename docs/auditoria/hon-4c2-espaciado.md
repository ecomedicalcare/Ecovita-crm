# hon-4c2 · Espaciado y tarjetas de Nómina (guardian-espaciado, 18-dic-2026)

Alcance: `/nomina` (Empleados, ficha, Quincenas, Declaraciones, Novedades, Ausencias, Préstamos, Reportes, Ponche con Hoy ·
Marcas · Cierre · Horarios, Honorarios con Acuerdos · Producción · Liquidaciones · Simulador · Quién factura),
`/mis-honorarios`, `/ponchar`, `/kiosco-ponche` y Configuraciones › Nómina y personal (Reglas de ley, Conceptos, Estructura,
Banco y declaraciones, Honorarios, Ponche: turnos y sedes, Ponche: reglas, Relojes). Modales medidos: ficha nueva,
novedad, préstamo, ausencia y regla de honorarios.

Método: lectura del TSX (`modulos/nomina`, `modulos/mis-honorarios`, `modulos/ponchar`) contra `docs/reglas-espaciado.md`
y medición con Playwright a 390 (táctil), 768 (táctil) y 1440 px (mouse), en claro y oscuro, base `e2e` ficticia. Raíz
medida: 16 px en 390 y 768, 14 px en 1440 (densidad de Personalizar; la escala está en rem, así que `p-4` = 14 y `p-6` = 21
en escritorio). Capturas y scripts en el scratchpad, fuera del repo.

Límites: el usuario `e2e` no está vinculado a un médico ni a un empleado, así que `/mis-honorarios` y `/ponchar` solo se
midieron en su estado vacío. Su TSX no tiene clases fuera de la escala. No se tocó la base.

Resultado general: ninguna vista ensancha la página (desborde 0 en las 3 medidas y los 2 temas). No hay botones táctiles
de menos de 44 px en 390 ni en 768, salvo la `Casilla` del kit. Los modales tienen relleno igual en los 4 lados (16 en
celular, 21 en escritorio). Títulos, pestañas, filtros y contenido arrancan en la misma línea, con 1 px de diferencia en
390. La excepción es la barra de `PestanasGoo`, que ya está pendiente.

## Hallazgos del módulo (se arreglan en `modulos/nomina` y `modulos/ponchar`)

### ESP-hon4c2-001 · Honorarios: el Alternar de 5 vistas no cabe en el celular
- Pantalla: Nómina › Honorarios, 390 px, claro y oscuro. Regla: E1/E5 y «nada cortado» de `CLAUDE.md` (Alternar es para
  2 o 3 opciones; 3 o más secciones van con `PestanasGoo`).
- Medida: el grupo mide 332 px y su contenido 351 px. El texto de cada opción pasa su borde: Acuerdos 69/57, Producción
  79/62, Liquidaciones 94/71, Simulador 72/58 y Quién factura 92/70 (scrollWidth/clientWidth). «Acuerdos» se ve cortado, y
  «Liquidaciones», «Simulador» y «Quién factura» quedan pegados sin separación. En 768 y 1440 cabe.
- Archivo: `apps/web/src/modulos/nomina/honorarios/Honorarios.tsx:36` (`VISTAS`, línea 14).
- Arreglo: usar `PestanasGoo` anidada (la pieza del kit para 3 o más secciones; en el celular hace 3 columnas o «Más»)
  en vez de `Alternar`, con los mismos `VISTAS` y `?vista=`. Si Carlos prefiere conservar el `Alternar`, envolverlo en
  `Deslizable` del kit como fila deslizable, con `max-sm:` y sin anchos sueltos.
- Gravedad: **Importante**.
- Ponche › Hoy · Marcas · Cierre · Horarios (`ponche/Ponche.tsx:16`) usa 4 opciones, pero cabe en 390 (sin desborde) y
  sigue la decisión P2 de app-7 (vistas con `Alternar`). No se cuenta.

### ESP-hon4c2-002 · Tarjetas con `p-4` fijo en tablet y escritorio (misma decisión que ESP-1 de hon-4c1)
- Pantallas: Configuraciones › Banco y declaraciones, › Honorarios, › Ponche: reglas y › Reglas de ley (tarjeta «Tamaño de
  la empresa»); `/kiosco-ponche` y `/ponchar` (tarjetas de marcar). Medidas 768 y 1440, claro y oscuro. Regla: T2/E4.
- Medida: 16/16/16/16 en 768 y 14/14/14/14 en 1440. En el mismo módulo, Producción, Liquidaciones, Simulador y el
  calendario de Ausencias miden 24 en 768 y 21 en 1440 (`p-6 max-sm:p-4`). Una misma pantalla de Nómina tiene dos
  rellenos de tarjeta.
- Archivos:
  - `apps/web/src/modulos/nomina/clases.ts:5` (`BLOQUE = 'ck-card … p-4'`; lo usan `Categoria.tsx:26`,
    `ponche/ReglasPonche.tsx:49`, `ponchar/kiosco/PaginaKiosco.tsx:65,71,78` y `ponchar/PaginaPonchar.tsx:85,106`);
  - `apps/web/src/modulos/nomina/banco/BancoNomina.tsx:31`;
  - `apps/web/src/modulos/nomina/declaraciones/FormatosDecl.tsx:35`;
  - `apps/web/src/modulos/nomina/honorarios/CfgHonorarios.tsx:23`.
- Arreglo:
  - `BLOQUE = 'ck-card flex min-w-0 flex-col gap-2 p-6 max-sm:p-4'`;
  - en las otras tres, `ck-card ck-apilado p-6 max-sm:p-4`;
  - `ausencias/ModalAusencia.tsx:89` usa `BLOQUE` dentro del modal: ahí se deja `p-4` explícito, porque es un recuadro
    de resumen dentro del modal y no una tarjeta.

  Va en el mismo paquete que ESP-1 de hon-4c1 (`ReportesHonorarios.tsx` y `TablaCosto.tsx`), que Carlos aún no decide.
  Se aprueban o se rechazan juntos.
- Gravedad: **Importante**.

### ESP-hon4c2-003 · Kiosco: varios botones principales a la vez
- Pantalla: `/kiosco-ponche`, después de tomar la foto, en todas las medidas. Regla: T5.
- Hoy: cada «Marcar …» permitido cambia a `primary` cuando hay foto. Con entrada y salida permitidas quedan 2 o más
  botones llenos en la misma tarjeta. `/ponchar` ya lo resuelve: solo el primero es principal.
- Archivo: `apps/web/src/modulos/ponchar/kiosco/PaginaKiosco.tsx:89`.
- Arreglo: `variante={foto && t === estado.permitidas[0] ? 'primary' : 'soft'}`, igual que `ponchar/PaginaPonchar.tsx:94`.
- Gravedad: **Importante** (pantalla táctil compartida).
- Medido solo en el código: con la base `e2e` no hay una persona con PIN para llegar a ese paso.

### ESP-hon4c2-004 · Kiosco: botones de 35 px cuando el equipo informa mouse
- Pantalla: `/kiosco-ponche`, 1440 px (pointer fine). Regla: E5 (páginas públicas y de pulgar: botón principal `h-12`).
- Medida: 35 px de alto (`tamano="lg"`). En 390 y 768 táctil mide 48. Muchos monitores táctiles de kiosco informan
  `pointer: fine`, y entonces se queda en 35.
- Archivo: `apps/web/src/modulos/ponchar/kiosco/PaginaKiosco.tsx:68,74,86,89`.
- Arreglo: `className="h-12"` en esos `Boton tamano="lg"` (separación `gap-2`, que ya tienen), o una medida `xl` en la
  pieza `Boton` si Carlos prefiere resolverlo en el kit.
- Gravedad: **Mejora**.

### ESP-hon4c2-005 · Empleados: dos «Nuevo empleado» principales con la lista vacía
- Pantalla: Nómina › Empleados sin empleados, en 768 y 1440, claro y oscuro. En 390 el de la cabecera va en «⋯» y se
  ve uno solo. Regla: T5.
- Medida: 2 botones `ck-btn--primary` visibles en la misma pantalla.
- Archivo: `apps/web/src/modulos/nomina/Empleados.tsx:49` (cabecera) y `:56` (el `extra` del `Vacio`).
- Arreglo: en `:56`, `variante="soft"` (o quitar el `extra` y dejar solo el de la cabecera).
- Gravedad: **Mejora**.

### ESP-hon4c2-006 · Ficha › Familia y formación: dos «Guardar» principales a la vez
- Pantalla: modal de la ficha, sección Familia y formación, con «Agregar dependiente» y «Agregar» abiertos a la vez.
  Regla: T5.
- Archivo: `apps/web/src/modulos/nomina/ficha/Familia.tsx:50` y `:74`.
- Arreglo: abrir un formulario a la vez (`setForm(null)` al abrir el de dependientes, y al revés). Así queda un solo
  `primary`.
- Gravedad: **Mejora**.
- Medido solo en el código: con la ficha nueva la sección no se ofrece.

### ESP-hon4c2-007 · Separaciones de 6 y 12 px
- Pantallas: Pulso de Nómina (vencimientos de habilitación) y el resultado del modal Importar. Regla: E1.
- Archivos y medidas:
  - `apps/web/src/modulos/nomina/Pulso.tsx:67`: `gap-1.5`, 6 px;
  - `apps/web/src/modulos/nomina/Pulso.tsx:69`: `gap-x-3`, 12 px;
  - `apps/web/src/modulos/nomina/ModalImportar.tsx:43` y `:46`: `gap-1.5`, 6 px.
- Arreglo: `gap-2` en las tres listas y `gap-x-4` (o `gap-x-2`) en la fila del vencimiento.
- Gravedad: **Mejora**.

## Ya pendientes con Carlos (no se cuentan)
- **ESP-1 de hon-4c1:** `p-6 max-sm:p-4` en `honorarios/ReportesHonorarios.tsx` y `reportes/TablaCosto.tsx`. Hoy siguen
  con `p-4` (Nómina › Reportes). ESP-hon4c2-002 es el mismo criterio en otros archivos.
- **Barra de `PestanasGoo` corrida del margen:** el primer tab arranca a 6,3 px del título en 1440 y a **9 px en 768**
  (124 → 133). En 390 está alineada (0 px). El dato de 768 pasa del rango de 5–7 px que se anotó.
- **`gap` global de `.ck-apilado`** y **espaciado del kit K-1…K-4.**
- **Radio del modal (T4):** los modales miden 16 px, igual que la tarjeta, y no 24. Ya está como pregunta abierta desde ui-5.

## Del kit compartido (no se arreglan en `modulos/nomina`; para Carlos)
- `Alternar` (`kit/Alternar.tsx`) no pasa a fila deslizable cuando no cabe: el texto se monta (lo destapa
  ESP-hon4c2-001). Una consulta de contenedor que lo envuelva en `Deslizable` lo resolvería en todo el CRM.
- `Casilla` (`components/ecognia/Chips.tsx:165`): la casilla mide 16 px y su fila usa `gap-2.5`. En táctil el área de
  toque es la etiqueta, por debajo de 44 px de alto. Está dentro del kit, así que E1 no aplica, pero E5 sí.
- En 1440, con la raíz a 14 px, `gap-2` = 7 px entre botones y `p-6` = 21 px. Es lo esperado por la regla R2 (la escala en
  rem crece y baja con la densidad), así que no es un hallazgo, pero queda por debajo de los «8 px» literales de E5.

## Cumplimiento por regla
| Regla | Estado | Nota |
|---|---|---|
| E1 Escala 8/16/24 | ⚠ | Solo 3 clases sueltas (007); lo demás está en la escala |
| E2 Agrupar 8/24 | ✓ | Modales y tarjetas con `gap-2`/`gap-6`; el `ck-apilado` global ya está pendiente |
| E3 Un solo margen | ✓ | Título, filtros y contenido alineados (≤ 1 px); la barra de pestañas del kit ya está pendiente |
| E4 Relleno igual en 4 lados | ✓ | Todas las tarjetas y los modales miden igual en los 4 lados |
| E5 Pulgar 48 / 8 | ⚠ | 48 px en 390 y 768; kiosco con mouse a 35 px (004); `Casilla` del kit |
| T1 Rejilla 8 pt | ✓ | Sin alturas ni anchos sueltos en el módulo |
| T2 Relleno 24 (16 celular) | ✗ | Tarjetas con `p-4` fijo (002) y las de ESP-1 pendiente |
| T3 Jerarquía | ✓ | Un título por tarjeta (`TITULO_SECCION`) y detalles en `text-muted-foreground` |
| T4 Radios | ⚠ | Botón 8 y tarjeta 16 correctos; el modal a 16 ya está pendiente (ui-5) |
| T5 Una acción principal | ✗ | Kiosco (003), Empleados vacío (005), Familia (006) |
