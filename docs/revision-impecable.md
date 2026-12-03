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
| Kit y shell (menú, encabezado, Personalizar) | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Mi perfil | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Usuarios | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Pacientes | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Médicos | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Historia clínica | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Agenda | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Tareas | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Certificados | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Recetas y Órdenes | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Vademécum | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Médico-legales | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Plantillas | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |
| Evaluación médica (lista) | ✅ 18-nov | ✅ 18-nov | ✅ 1–8 | ✅ 1–8 |

## Ronda 1 · revisión general de lo migrado (18-nov-2026) — aprobada (1–8) y aplicada
Método: 16 pantallas × celular 390 y escritorio 1280, claro y oscuro (desbordes, nombre accesible de cada control, tamaño
táctil, contraste medido con los colores reales) + revisión del CSS. Sin cambios aplicados.

**Bien:** ninguna pantalla se desborda; todos los controles tienen nombre accesible; el modo oscuro no tiene fallas de
contraste; los componentes del kit muestran el foco con el teclado.

| # | Prioridad | Qué se ve hoy | Qué cambiaría | Por qué | Dónde · alcance |
|---|---|---|---|---|---|
| 1 | P1 | Etiquetas de color propio (categorías del Vademécum, tipos de Certificados…) con el texto en el tono medio sobre su fondo tintado: ≈3.5:1 | En modo claro el texto de la etiqueta se oscurece un poco (su color mezclado con el color de texto); el fondo y el punto no cambian | Texto de 11 px necesita 4.5:1 (WCAG AA); hoy cuesta leerlas | `kit/estilos/04-ck-pestanas-tabla.css` · kit → todos |
| 2 | P1 | En celular: flechas de pestañas 26 px, chips de filtros 31 px, Alternar/segmentos 23–28 px, flechas de orden en Plantillas | Solo en pantallas táctiles (`pointer: coarse`): mínimo 40 px de alto; en escritorio no cambia nada | Con el dedo se falla el toque (Apple/Google piden 44–48 px) | kit (chips, Alternar, segmentado, flechas) · todos |
| 3 | P2 | 91 reglas `:hover` de módulos fuera de `@media (hover: hover)` (Certificados, Médico-legales, Login, Plantillas…): en celular la tarjeta queda «levantada» después de tocarla | Envolverlas en `@media (hover: hover)`; en escritorio se ve igual | Tu regla: nada que dependa del mouse en táctil | CSS de cada módulo |
| 4 | P2 | 11 hojas con animaciones sin alternativa para «reducir movimiento» (pantalla TV, login, firma de Médico-legales, emitir/enviar recetas, Vademécum, Plantillas) | Con «reducir movimiento» activado: aparecen sin desplazarse ni rebotar | Accesibilidad (mareo, epilepsia); el kit ya lo respeta | esas 11 hojas |
| 5 | P2 | Médico-legales y Certificados usan grises y bordes fijos (`#e2e8f0`, `#64748b`, `#cbd5e1`…) | Cambiarlos por los tokens del kit (`--ck-line`, `--ck-muted`…); los colores de tipo se quedan | Así siguen a Personalizar (paleta, vidrio, densidad) igual que los demás módulos | CSS de esos dos módulos |
| 6 | P3 | La selección de texto y el cursor de escritura usan el azul del navegador | Selección con el acento del módulo suave y cursor del color de acento | Detalle que hace que todo se vea del mismo sistema; sigue a Personalizar | kit · todos |
| 7 | P3 | Las cifras de fechas y conteos en tablas usan números proporcionales (las columnas «bailan») | Números tabulares en celdas de tabla y fechas | Lectura más rápida de columnas | kit · todos |
| 8 | P3 | Panel lateral de Evaluación médica: la evaluación elegida es una tarjeta con recuadros dentro | Vigencia, médico y empresa como filas sin borde dentro de la tarjeta | Tu regla: sin cajas dentro de cajas | `evaluaciones/historia/historia.css` |

**No propuesto (y por qué):** la skill pide quitar la línea pequeña sobre los títulos («MÓDULOS CLÍNICOS» sobre el nombre)
y los bordes de color a la izquierda de las tarjetas de cifras; son parte de la línea gráfica del CRM y la skill misma dice
que «el brief manda». Se quedan salvo que Carlos diga lo contrario.

### Cómo se aplicó (18-nov-2026)
- 1, 2, 6, 7: `kit/estilos/08-impecable.css`. El kit va en `@layer crm` y las hojas de módulo le ganan, así que las
  etiquetas con color propio (`.vd-cat`, `.cx-tipo`) mezclan su color con el del texto en su propia regla.
  Verificado: «Antibióticos» de ≈3.5:1 a ≈5.5:1; en celular táctil los controles miden 40 px.
- 3: 82 reglas `:hover` de módulos y 24 del kit dentro de `@media (hover: hover)` (las que mezclaban `:hover` con
  `:focus-visible` se separaron para no perder el foco del teclado).
- 4: bloques `prefers-reduced-motion` en las 11 hojas (los giros de carga siguen, más lentos).
- 5: grises y bordes fijos → tokens del kit en Médico-legales y Certificados; **no** se tocó el «papel» (hoja, trazo,
  sello, PDF, variables `--p-*`) ni las páginas públicas de validación.
- 8: el panel de Evaluación médica muestra vigencia, médico y empresa como filas con divisor, sin recuadros.

**Rechazado por Carlos (no volver a proponer):** quitar la línea pequeña sobre el título y los bordes de color de las
tarjetas de cifras: son parte de la línea gráfica.

**Nuevo hallazgo para la próxima ronda (sin aplicar):** en celular, la línea pequeña del encabezado («DOCUMENTOS
MÉDICOS») pasa por debajo de los botones de la barra; propuesta: recortarla con «…» en su espacio (no se quita).

## Contenedores unificados, PACS y Personalizar (pedido de Carlos, 21-nov-2026) — aprobado por Carlos
- **Tabla de todo el CRM** (`kit/estilos/12-contenedores.css`): `.ck-lista` + `.ck-filas` con el aspecto de la tabla del
  CRM anterior (`.ck-tablecard`): barra de herramientas arriba, encabezado en banda, filas a todo el ancho con línea
  divisoria y paginación abajo, en una sola tarjeta. En pantallas angostas sigue pasando a tarjetas.
- **Efecto hondo** (`--ck-hondo-bg`, `--ck-hondo-sh`, `--ck-hondo-bd`): selectores tipo «Por paciente | Por estudio»
  (`Alternar`), `Segmentado`, pestañas (`PestanasGoo`), contenedores de filtros (`.ck-card[role=search]`, `.ck-filters`) y
  la paginación. Los campos de adentro quedan encima (fondo de tarjeta).
- **PACS:** «Urgentes» sale de «Más filtros» y va antes del botón de filtro, con el estilo del CRM (`.px-switch`); el botón
  «Más filtros» queda solo con el ícono de filtro y el número de filtros puestos.
- **Personalizar:** el panel ya no se desplaza entero (`overflow: clip`): se veían ocultos la cabecera y Claro/Oscuro y
  sobraba espacio bajo «Restablecer». Opciones de la misma altura e insignia «Predeterminada» dentro de la tarjeta.
- **Corriente de fondo:** una regla vieja de `index.css` (`html, body { background }`, fuera de las capas) tapaba la
  corriente y la aurora del marco; ahora solo aplica sin el marco nuevo.
- **Header:** punto con halo y destello suave antes del título del área (el de `.header-page-breadcrumb` del CRM).
- **Ajustes de Carlos al aprobar:** el punto del título con margen respecto al botón del menú; la burbuja de la cuenta
  despegada del borde inferior del sidebar (10 px) y del borde derecho del header (8 px); la corriente de fondo en modo
  claro más tenue (en oscuro queda igual). Colores de la corriente (paleta «Cielo»): azul cielo rgba(125,185,250),
  aguamarina rgba(0,170,180), azul lavanda rgba(170,200,255) y una banda diagonal azul rgba(90,160,255).

### Certificados · modal, idiomas y firma/sello (22-nov-2026, pedido directo de Carlos)
- Modal de emisión compactado (dos columnas donde cabe), idioma con bandera SVG, país de destino con autocompletar y bandera,
  miniatura de apostilla solo al marcarla, contraste del hover de vigencia en oscuro, opciones con interruptores del kit.
- Plantillas: pestañas de idioma más pequeñas, con bandera y separadas; «Agregar idioma» con traducción completa del PDF.
- Detalle: firma y sello del médico se apagan o encienden por certificado sin editarlo.

### Lector de cédula y pasaporte · calibración y modal compacto (22-nov-2026, pedido de Carlos)
- Calibrado con las muestras de Carlos (solo en local, nunca en el repo): pasaporte dominicano fotografiado al revés,
  torcido y en baja resolución; pasaporte colombiano; cédula escaneada en hoja carta con frente y reverso.
- `ubicar.ts`: encuentra los documentos en la imagen (color o detalle, no el papel ni las barras de una captura); el marco del
  recorte arranca sobre el documento y el reverso de la misma hoja también se lee.
- `mrz.ts`: busca la zona MRZ en franjas, al derecho, de cabeza y de lado, con enderezado automático (proyección de filas,
  sin OCR). La línea 2 del pasaporte se lee por su forma (dígitos de control) si el OCR la corrió.
- Pasaporte dominicano: la cédula del «número personal» de la MRZ pasa al formulario (validada con el dígito de la JCE).
- Modal: recorte más bajo (46 vh) y botones en una fila (antes `ck-apilado` los ponía en columna).

### Kit · piezas elegidas por Carlos en la galería (22-nov-2026)
- Nuevas en el kit: `BordeVivo` (borde en movimiento), `KpiChispa` (KPI con mini gráfica), `LineaTiempo`, `Acordeon`,
  `Dock`, `PadFirma` (el pad de firma pasó de Médico-legales al kit: `usePad`), `useColumnas` + `SelectorColumnas`
  (columnas a elegir, se recuerdan en el equipo). `Alternar` ya tenía el indicador que se desliza con rebote.
- Avisos apilados (estilo Sonner) en todo el CRM: se agrupan detrás del más nuevo, se abren al pasar el puntero o tocar y
  no se cierran solos mientras están abiertos.
- Demo en `/kit` → «Piezas nuevas». Pendiente: mostrar a Carlos dónde aplicarlas en cada módulo antes de ponerlas.

### Kit · segunda tanda de la galería (22-nov-2026, pedido de Carlos)
- `piezas-accion.tsx`: `BotonAvance` (Guardando… → Listo ✓, sin doble clic), `BotonMantener` (mantener 1 s para lo
  peligroso; también con Espacio/Enter sostenido), `SelloValidado` (rectangular y pequeño como el del recibo de cierre, con
  efecto de sellado), `BarraViva`, `FlujoPaciente`, `CampoValidado` + `validar` (cédula con dígito JCE, correo, teléfono,
  RNC), `FuerzaClave`, `InsigniaVerificado`, `IndicadorVivo`.
- En todo el CRM: íconos de botones con micro-movimiento al pasar o enfocar; en el celular los modales son una hoja que
  sube desde abajo, con asa, y se cierran deslizándolos (estilo Vaul).
- Demo en `/kit` → «Acción y validación». Ponerlas en cada módulo: después de mostrárselo a Carlos.

## Agenda · revisión final de la fase C (2-dic-2026) — aprobada (1–6) y aplicada
Método: 7 vistas + 8 ventanas × celular (iPhone 13), tablet 820 y escritorio 1280/1440/1600, claro y oscuro. Sin
desbordes, sin errores de consola, todos los controles con nombre accesible.

| # | Qué se veía | Qué cambió | Dónde |
|---|---|---|---|
| 1 | Barra de herramientas con la mitad izquierda vacía en escritorio | El buscador va primero: su propia fila en pantallas medianas, una sola fila en las grandes; herramientas a la izquierda y Resumen a la derecha | `PaginaAgenda.tsx`, `Cabecera.tsx` |
| 2 | Semana: el nombre se cortaba sin «…» | El nombre termina en «…». Se mantiene la franja libre a la derecha de cada cita (decisión de Carlos del 20-nov: tocar ahí agenda otra a la misma hora) | `vistas/Bloque.tsx` |
| 3 | Celular: tarjetas de arriba de distinta altura | Misma altura en cada fila | `Cabecera.tsx` |
| 4 | Celular: texto de ayuda del buscador cortado | «Buscar paciente…» donde no cabe el largo; el lector de pantalla dice la descripción completa. Pieza nueva del kit: `useMedia` / `useAngosto` | `kit/useMedia.ts`, `Cabecera.tsx`, `cita/Paciente.tsx` |
| 5 | Botones pequeños para el dedo («Sexo, nacionalidad y dirección» 16 px, «Hoy» del cierre 22 px) | 40 px en pantallas táctiles; en escritorio igual | `cita/Paciente.tsx`, `cierre/clases.ts` |
| 6 | Cierre en celular: «Mejor día» sola en su fila | Cobros, Pacientes y Mejor día en una fila | `cierre/clases.ts` (se borra la utilidad `grid-cols-kpis`) |

Visto de paso, sin tocar: en la vista Día del celular, el botón flotante de la papelera tapa el final del título de la fecha.
