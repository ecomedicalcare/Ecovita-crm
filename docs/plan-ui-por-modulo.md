# Plan unificado: cada módulo por fases (Carlos, 9-dic-2026)

> «Unifica todo para que cada vez que pasemos por cada módulo se haga por fases.»

Este plan **manda en el orden y en el «cuándo»**. Junta los planes de interfaz que estaban separados; cada uno sigue
siendo la referencia del «cómo» de su tema:

| Tema | Plan de detalle | Entra en |
|---|---|---|
| Línea gráfica (tokens, piezas, gráficas, liquid rail) | `docs/plan-linea-grafica.md` y la página «Ecognia · Línea gráfica» (https://claude.ai/artifact/87NNpMtTbA98qLDnWydLjN) | Parte A y fases M1–M3 |
| Migración a Tailwind (sin CSS viejo) | `docs/plan-css-propio.md` (§6 R1–R14, §11 fases A–D) | Fase M1 |
| Rendimiento | `docs/plan-rendimiento.md` (fases 0–4) | Parte A (marco) y fase M4 |
| Homogeneidad (una pieza por papel, anatomía de un módulo) | `docs/criterios-homogeneidad.md` | Fases M1 y M7 |
| Textos (español, términos, botones con verbo, es-DO) | agente `auditor-textos` y la marca §7 | Fase M5 |
| Marca | `docs/marca-ecognia.md` §10 | Todas |
| Revisión Impecable | `docs/revision-impecable.md` | Fase M7 |
| **Ecognia limpio** (sin datos ni conexión con el CRM viejo, formulario de citas propio) | `docs/plan-ecognia-limpio.md` | Rondas lim-* en la Parte A y fase M0 |
| **Auditoría de arquitectura** (rendimiento, datos y tipos; Carlos aprueba cada fase) | `docs/plan-auditoria-arquitectura.md` | Rondas arq-* en la Parte A y fases M2, M4 y M7 |
| Migración de módulos (paridad, seguridad, cierre) | `docs/flujo-migracion.md` §0, §7b y §8 | Fase M7 |

## Decisiones vigentes de Carlos (9-dic-2026)

1. **Al final quedan solo Tailwind (aspecto) y un juego de piezas Ecognia.** shadcn deja de ser una capa aparte: sus
   archivos ya son Tailwind y se vuelven piezas de Ecognia. **Nada a mano:** lo que necesita teclado, foco y posición
   (modal, menú, selector, fecha, pestañas, avisos) usa **Radix** por dentro. El CSS viejo `ck-*` desaparece.
2. **Gráficas con Chart.js** (34 pantallas, 2D·3D y burbuja de estado, PDF). Recharts se quita.
3. **Sin pull to refresh:** «Actualizado hace…» con botón para refrescar, igual en todos los módulos.
4. **Liquid rail** en el menú lateral.
5. Radios 8/10/14/20, botón principal con el degradado, altas largas como asistente por pasos.
6. **Ecognia limpio:** sin datos de pacientes, imágenes ni reportes del CRM viejo y sin ninguna conexión con él; el
   formulario de citas de la página web se hace de nuevo en Ecognia (`docs/plan-ecognia-limpio.md`).
7. Sigue vigente: **no se pasa al módulo siguiente hasta que el actual esté completo** (`CLAUDE.md`).

## Parte A · Base común (una sola vez, antes de los módulos)

| Ronda | Qué | Estado |
|---|---|---|
| ui-1 | Tokens: radios, elevación, bordes, tiempos y estilos de texto (`estilos/tokens-linea.css`), pestaña «Base» en `/kit` | ✅ PR #359 |
| lim-0 | Ecognia limpio: inventario de cada conexión y dato del CRM viejo (`docs/modulos/limpio.md`); decisiones de Carlos respondidas; **corte el 30-dic-2026** | ✅ |
| lim-1a | Migraciones del esquema en `/base-datos` (módulo `basedatos`); `/migracion` queda solo con la copia final de pacientes (sin foto ni empresa); fuera «Vaciar», «Archivos del CRM» y los demás mapas | ✅ |
| lim-1b | Sin `CRM_PUBLICO_URL` ni imágenes pedidas al CRM, sin avisos «sigue en el CRM», `crm-pendiente.ts` borrado, «CRM» → nombre correcto (D7), regla en el CI | ✅ |
| arq-3a | Datos: tiempos límite en el servidor (migración 096) | ✅ |
| arq-3 | Datos: N+1, trigram/keyset e índices `CONCURRENTLY` (`plan-auditoria-arquitectura.md` §4, migración 098) | ✅ |
| lim-2 | Arranque limpio: respaldo, vaciado con lista blanca (D1) y archivos clínicos borrados; en producción solo con la confirmación de Carlos | 🟡 10-dic: `tools/limpiar-datos.mjs` listo y probado, permiso PHP fuera (097); se ejecuta el 30-dic (`limpio.md` §4c) |
| ui-2 | Boton, Campo, Seleccion, Fecha y Opciones (Radix por dentro); `ck-btn`, `ck-input`, `ck-select` se ven igual que las nuevas | ✅ 10-dic: plan aprobado (D1–D4, abajo). **Fase 2 hecha:** las clases viejas se ven igual que las piezas (`puente-kit-4.css`, CSS viejo del botón borrado). **Fase 1 hecha:** una pieza por papel: `Campo` (une `Texto`/`Entrada`, revisa correo y teléfono al salir), `CampoArea` (une `Area`/`AreaTexto`, con contador), `Seleccion` (era `Lista`), `Fecha`/`Hora` (eran `CampoFecha`/`CampoHora`); `kit/campos.tsx` borrado; `className` va a la envoltura y `claseEntrada` al campo. Opciones (`Casilla`, `Opcion`, `GrupoOpciones`, `Interruptor`) ya eran una por papel. **Fase 3 hecha (11-dic):** pestaña «Controles» en `/kit` (`modulos/kit/controles/`, cada pieza con sus estados), `auditar-kit --estricto` sin ✗ (Legal pasó a `Filas`), `ck-btn--primary` con el mismo degradado que `<Boton>` (fuera las reglas viejas de `paleta-aurora.css` y `personalizar.css`) y tope `max-h-9` en `ck-input`/`ck-select` (el select de 140 px en celular). ✅ |
| res-1…4 | Reserva en línea renovada (`docs/plan-reservar.md`): escritorio y tablet con la maqueta A, celular estilo app, servicios visibles en la web (migración 099), logo arreglado y pie con el logo Ecognia | ✅ 11-dic (`docs/plan-reservar.md` §res-1…4) |
| ui-3 | Tabla, Insignia, Cifra, Vacio y «Actualizado hace…» | ✅ 11-dic: D1–D5 aprobados. **ui-3a hecha:** `Insignia` (era `Estado`; letra del tono, punto solo en vivo; fuera `ui/badge`), `Vacio` (tres casos; el del kit la usa por dentro), `Actualizado` + `useConsulta().en` y refresco al volver a la pestaña; puente de `.ck-tag` y `.ck-empty`; muestra en `/kit` › Piezas comunes. **ui-3b hecha (11-dic):** `Tabla` en `kit/Tabla.tsx` (era `Filas`; `num` en cabecera y `Celda`, `paginacion` dentro, fila de 40 px y 48 en táctil; 11 pantallas pasadas), `TarjetaCifra`/`TarjetasCifra` en `components/ecognia` (unen `KpiChispa` y `Kpi` de Reportes; Inicio y Reportes las usan; fuera el CSS `.ck-kpic`/`.rp-kpi`), `Cifras` sigue como la pastilla; mínimo táctil de 48 px en todo el CRM (botones, pestañas `PestanasGoo`, `Alternar`); muestra «Tabla» y «Cifras» en `/kit` › Piezas comunes. `TarjetaTono` no es de cifras (citas con franja) y queda; `FranjaResumen` solo junta las dos piezas. ✅ |
| ui-4 | Modal/Formulario, Pasos, Aviso y Menu | ✅ 11-dic: hecho lo que Carlos aprobó tras ui-3b: `.ck-lista` con radio de 16 px (filas-tarjeta a 8) y cabecera de tabla con el tamaño de etiqueta, sin mayúsculas; las filas rayadas quedan en Personalizar, a gusto del usuario. Carlos aprobó D1–D6. **ui-4a hecha:** Modal, Panel y `confirmar()` sobre Radix Dialog (misma API; alertdialog; foco al campo marcado y vuelta al botón) y `abrirMenu()` sobre Radix DropdownMenu (hacia el centro, dentro del diálogo, 48 px en táctil, la peligrosa al final). **ui-4b hecha:** `toast()` sobre Sonner (misma firma, pila, acción, 48 px táctil, tocable dentro de un Modal; CSS viejo de `.ck-toast` borrado) y `Aviso` de 4 tonos con espaciado 8/16. **ui-4c parte 1 hecha:** un solo `Pasos` (nota, estado, acción, vertical y progreso; PACS y Certificación lo usan, muestra en `/kit`) y `BarraMovil`/`BotonFijo` en el kit con `scroll-padding`. **Ajustes aprobados (11-dic):** relleno de modales 1.5rem/16 px con 8 entre botones, pie de la hoja con zona segura, burbuja dentro del modal, cita cancelada en rojo y errores con `role=alert`. **ui-4c parte 2 hecha (D2):** pieza `Formulario` (`components/ecognia/Formulario.tsx`: `SeccionFormulario`, `AccionesFormulario` fija en el celular sobre la barra de navegación, `useSalirSinGuardar`); `Campo`/`CampoArea` marcan el obligatorio al salir si ya se escribió o al guardar; muestras en `/kit`. Falta pasar los formularios de cada módulo a la pieza (en la fase M de cada módulo, mostrándoselo a Carlos). **ui-4d (11-dic, Carlos «aprobado»):** router de datos (`createBrowserRouter`) para que `useSalirSinGuardar` pregunte también al navegar dentro del CRM; margen del contenido 16 px en celular y 24 desde tablet; login cargado aparte por el presupuesto de peso. Sigue ui-5 |
| lim-3 | Formulario de citas propio (`/reservar`) que reemplaza `procesar-cita.php` | ✅ 10-dic (script `reservar.js` + `/reservar`; D3b en lim-3b: `/mi-cita`) |
| lim-5 | Subir y quitar foto, firma y sello (Mi perfil, Usuarios, Médicos) y la foto del paciente, con recorte y tamaño máximo | ✅ 10-dic (D5: adelantada por el corte) |
| arq-1 | Fase 1 de la auditoría: una sola pieza de gráfica (las 17 que usan Chart.js directo), `update()` en vez de recrear y error por gráfica (`kit/graficas/Lienzo`) | ✅ |
| ui-5 | Gráficas: solo Chart.js con los tokens, área apilada nueva, se quita Recharts (arq-2) | ✅ 11-dic: Recharts fuera (`components/ui/chart*`, la muestra de `/kit` › Comparar y la dependencia); ejes, cuadrícula, globo y series 4 a 7 de Chart.js salen de los tokens `--graf-*` (`estilos/tokens-graficas.css`, mismos valores: nada cambia a la vista); pieza nueva `AreaApilada` (`kit/graficas/AreaApilada`, ruta propia para no cargar Chart.js al inicio; tabla oculta para el lector de pantalla; prueba vitest) con muestra en `/kit` › Gráficas; fuera `'use client'` de 7 piezas de `components/ui` y el `as never` del tema. Los colores fijos que quedan en las configuraciones de cada módulo se pasan a los tokens en su fase M2. Sigue ui-6 |
| ui-6 | Marco: menú con liquid rail + rendimiento fase 3 (red en un worker, vidrio sin recálculo) y fase 4 (pestañas, título y márgenes) | ✅ 12-dic: **ui-6a hecha** (la red neuronal se dibuja en un worker con OffscreenCanvas; se pausa con una ventana abierta, pestaña oculta o movimiento apagado; se aligera sola en equipos lentos; sin worker, como antes; nada cambia a la vista). **ui-6b hecha** (aprobada en la página de comparación): vidrio sin recálculo, liquid rail en el menú (dos gotas bajo un filtro líquido; el ítem activo deja que el rail pinte su fondo), título de 24 px con ícono de 36, pestañas de 40 px en escritorio, tarjetas de cifras más bajas y logo Ecognia del menú un 15 % más pequeño (se queda: Ecognia se venderá como CRM). ui-6 ✅ |
| lim-4 | Prueba de corte: todas las rutas con el dominio del CRM bloqueado, cero peticiones | ✅ 12-dic (`e2e/flujos/11-corte.spec.ts`, corre en el CI) |

**Cierre de la Parte A (23-dic-2026, Carlos eligió «Terminar la base común»).** Revisado contra `main`: ui-1 a ui-6,
res-1…4, lim-0, 1a, 1b, 3, 4 y 5 y arq-1, 3a y 3 están hechos. La última pieza repetida era el nombre `Contador`, que
eran tres cosas distintas: el número animado del kit (`kit/piezas.tsx`, se queda `Contador`), la pastilla con un número
de `components/ecognia/Insignias.tsx` (pasa a `Conteo`) y la del menú lateral (pasa a `ConteoMenu`). `Vacio` del kit no es
otra pieza: usa por dentro la de `components/ecognia`. Solo queda **lim-2**, que se ejecuta el 30-dic con el respaldo y la
confirmación escrita de Carlos (antes hay que clasificar en `tools/limpiar/tablas.mjs` las 48 tablas creadas después de
la prueba del 10-dic). Lo que `auditar-kit` marca con ✗ es de cada módulo (hoy: pestañas propias en `tareas/Bandeja.tsx`) y se
arregla en su fase M1. **Sigue la Parte B**, empezando por Nómina (piloto).

**Decisiones de Carlos para ui-2 (10-dic-2026, «aprobado el plan»):**
- **D1.** Los campos tienen fondo de tarjeta, letra media y el mismo alto que el botón (31,5 px), en las piezas y en
  `ck-input`/`ck-select`.
- **D2.** Los botones escritos a mano (`ck-btn`, 139 usos) toman el aspecto de `<Boton>`: radio de 10 px y degradado de
  la paleta.
- **D3.** El interruptor queda con la casilla del navegador por dentro, dibujado solo con Tailwind (ya lo estaba).
- **D4.** La fecha del navegador (99 usos) se iguala en aspecto. Pasa al calendario propio en la fase M1 de cada módulo
  (hoy muestra mes/día).

**Decisiones de Carlos para ui-3 (11-dic-2026, «Aprobado sigue ui-3»).** Inventario: 76 pantallas con la tabla vieja
`ck-lista`/`ck-filas` y 17 con `Filas` del kit; 536 usos de `ck-tag` más `Estado` (8) y `Badge` (3); seis piezas de cifras
(`Cifras`, `TarjetasCifra`, `FranjaResumen`, `KpiChispa`, `Kpi` de Reportes, `TarjetaTono`); 71 pantallas con `ck-empty`
y 83 con `Vacio`; «Actualizado hace…» solo en Inicio. Se hace como ui-2: **fase 1** las piezas en Tailwind
(`components/ecognia`), **fase 2** puente para que lo viejo se vea igual sin tocar los módulos (cada módulo lo cambia de
verdad en su M1), **fase 3** pestaña «Datos» en `/kit` con todos los estados y `auditar-kit` sin ✗.
- **D1 · Tabla.** Una sola pieza `Tabla` (reemplaza a `Filas`, misma forma de uso): filas separadas por una línea fina,
  sin cebra; cabecera fija al bajar; fila de 40 px (48 en táctil); cifras a la derecha con números tabulares; columna
  «Acciones» al final; paginación dentro; en celular cada fila pasa a tarjeta, como hoy.
- **D2 · Insignia.** Una sola pieza `Insignia` (hoy `Estado`): pastilla redonda, fondo del tono al 10 % y texto del
  tono; tonos fijos ok · aviso · error · info · neutro, más el color propio de los estados de cita; el punto solo si el
  estado es en vivo. `ck-tag` y `Badge` se ven igual por el puente.
- **D3 · Cifras.** Quedan dos: `Cifra` (la pastilla de la Agenda, en las páginas) y `TarjetaCifra` (paneles de Inicio y
  Reportes, con su mini gráfica y el cambio frente al periodo anterior). Las otras cuatro se funden en ellas.
- **D4 · Vacío.** Una pieza con tres casos: «sin datos» (con la acción de crear), «sin resultados» (con «Limpiar
  filtros») y «error» (con «Reintentar»). El ícono va en un círculo quieto: se quita la mancha que se mueve (`ckMorph`).
- **D5 · Actualizado hace…** Pieza `Actualizado`: texto gris pequeño y botón de refrescar (ícono, 48 px en táctil) a la
  derecha de la cabecera de cada módulo; el texto cambia cada 15 s, sale de la hora de la última consulta
  (`useConsulta`) y los datos se refrescan solos al volver a la pestaña. Sin «tirar para refrescar».

Al cerrar la Parte A, `/kit` tiene todas las piezas y **ninguna pieza existe dos veces** (se borran `Texto`/`Area`/`Lista`,
`Contador` y `TarjetaFlotante` duplicados).

## Parte B · Pasada por módulo: fases M0 a M7

Cada módulo pasa por las ocho fases, en orden. Va en **un PR por módulo**, con un commit por fase. Un módulo grande se
parte por sección (por ejemplo Configuración: una sección por PR), pero cada sección pasa todas las fases.

| Fase | Qué se hace | Cómo se comprueba |
|---|---|---|
| **M0 · Medir** | Capturas de antes (1440 y 390 px, claro y oscuro), `/auditar <módulo>`, `tools/rendimiento/medir.cjs` de su ruta y el CSS viejo que usa; nada del CRM viejo (`plan-ecognia-limpio.md` §6) | Línea base en la ficha `docs/modulos/<clave>.md` |
| **M1 · Estructura y piezas** | Anatomía de `criterios-homogeneidad.md` §6: cabecera, cifras, pestañas (`PestanasGoo`), filtros y Tabla. Todo con piezas de la Parte A y clases Tailwind; su hoja vieja se borra | `npm run css-tope` baja; cero `ck-*` en el módulo |
| **M2 · Gráficas** | Cada dato con la gráfica de la tabla de abajo, Chart.js con tokens; barras y calor con 2D·3D y burbuja | `auditor-graficas` sin Críticos |
| **M3 · Formularios** | Campos con etiqueta, ayuda y error al salir; altas largas como asistente con vista previa | `auditor-formularios-validacion` |
| **M4 · Rendimiento** | Carga perezosa, esqueleto con la forma final, sin saltos, datos al instante y «Actualizado hace…» | `medir.cjs` igual o mejor que M0; `tools/qa-saltos.cjs` < 0,02 |
| **M5 · Textos** | Español claro, el mismo término para lo mismo, botones con verbo, errores con salida, fechas y moneda es-DO | `auditor-textos` sin Críticos |
| **M6 · Responsive, oscuro y accesibilidad** | 240 a 1440 px sin cortes; claro, oscuro y cada paleta; teclado, foco, contraste AA | `tools/qa-responsive.cjs` y axe limpios |
| **M7 · Cierre** | Impecable (`critique` + `audit` + `polish`; lo ya migrado se le muestra primero a Carlos), `antislop-ui` y `unslop-ui --surface`, `npm run auditar-kit` sin ✗, `npm run verificar`, ficha y `docs/modulos/README.md` al día | Carlos aprueba las capturas de antes y después |

## Orden de los módulos

Primero **Nómina** como piloto (es nuevo y chico: prueba el proceso entero), luego los de más uso diario y después de
mayor a menor CSS viejo. Medido el 9-dic (usos de clases `ck-*` en el TSX · líneas de CSS propio del módulo):

| # | Módulo | `ck-*` | CSS | Nota |
|---|---|---|---|---|
| 1 | Nómina | 153 | 0 | ✅ Completo M0–M7 (24-dic-2026, PR #530–#548). Piloto; «Nuevo empleado» como asistente |
| 2 | Inicio (Dashboard) | 72 | 0 | Sparklines y cifras |
| 3 | Agenda (y Tareas) | 104 / 41 | 0 / 351 | Ya en Tailwind en gran parte (C-ag1…6) |
| 4 | Pacientes | 146 | 1053 | La hoja más grande de `kit/estilos/modulos` |
| 5 | Historia clínica | 459 | 509 | |
| 6 | Ventas, POS y Caja | 396 / 69 | 149 / 169 | ✅ Completo M0–M7 (25-dic-2026, hilo «Pasar Ventas, POS y Caja por las 8 fases») |
| 7 | Contabilidad, Tesorería, Compras y Gasto Express | 388 / 364 / 160 / 86 | 153 / 90 / 37 / 90 | ✅ Completo M0–M7 (25-dic-2026, hilo «Pasar Contabilidad y Compras por las 8 fases») |
| 8 | Inventario e Ítems | 358 / 273 | 237 / 241 | ✅ Completo M0–M7 (25-dic-2026, hilo «Pasar Inventario e Ítems por las 8 fases») |
| 9 | Documentos clínicos: Recetas y Órdenes, Certificados, Notas, Médico-legales, Plantillas, Vademécum | 46 … 227 | hasta 2355 | Médico-legales tiene la hoja más grande |
| 10 | Evaluaciones, Reporte de salud y Empresas | 434 / 209 / 320 | 771 / 163 / 0 | ✅ Completo M0–M7 (26-dic-2026, hilo «Pasar Evaluaciones, Reporte de salud y Empresas por las 8 fases»; Evaluación médica el 25-dic) |
| 11 | PACS | 652 | 970 | ✅ M0–M7 salvo el visor (26-dic-2026, hilo «Pasar PACS por las 8 fases»); el visor espera a Carlos |
| 12 | Configuración | 700 | 970 | ✅ Completo M0–M7 (26-dic-2026, hilo «Pasar Configuración por las 8 fases»; PACS solo en su aspecto) |
| 13 | Médicos, Usuarios, Perfil, Contactos, Seguros, Reportes, Ayuda, Certificación y Migración | ≤ 176 | ≤ 199 | ✅ Completo M0–M7 (26-dic-2026, hilo «Pasar Usuarios, Contactos, Seguros, Reportes y otros chicos por las 8 fases»; Médicos antes) |

Al terminar todos: `tw-fin` de `plan-css-propio.md` (se borra el CSS viejo que quede, el diccionario de íconos y
`tools/copiar-css.mjs`).

## Qué gráfica usa cada módulo (fase M2)

| Dato | Gráfica | Módulos |
|---|---|---|
| Evolución en el tiempo (ingresos, citas, cobros) | Línea | Ventas, Caja, Finanzas, Inicio, Reportes |
| Comparar categorías (por servicio, médico, artículo) | Barras 2D·3D | Ventas, Inventario, Reportes, Médicos |
| Parte de un todo (origen, ARS, forma de pago), hasta 5 partes | Dona | Pacientes, Seguros, Caja |
| Total con sus partes en el tiempo (salario + aportes, citas por canal) | Área apilada | Nómina, Agenda, Reportes |
| Cifra de tarjeta con su tendencia | Mini gráfica (sparkline) | Las cifras de cada módulo e Inicio |
| Día × hora (horas pico, ocupación) | Mapa de calor 2D·3D | Agenda, PACS, POS |

## Cómo empezar el chat nuevo

Mensaje para pegar:

> Lee `docs/traspaso.md` y haz su arranque (§4). Trabajamos `docs/plan-ui-por-modulo.md`: sigue la ronda marcada como
> siguiente en la Parte A, y cuando la Parte A esté completa, el módulo siguiente de la Parte B por las fases M0 a M7.
> Usa la skill `ecognia-arquitectura`. Un PR por ronda con capturas de antes y después.
