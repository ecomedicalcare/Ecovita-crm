# Agenda · estilo, alineación y oscuro (auditoría 1-dic-2026, pedido de Carlos)

> Carlos (30-nov), con capturas en oscuro: «hay letras pintadas con el color que se selecciona en colores, textos y
> contenedores desalineados y sin contraste». Se revisó con los auditores nuevos sobre datos ficticios (18 citas). Primero
> se le muestra a Carlos (regla Impecable): **nada aplicado todavía**.

## Por qué pasa (causa raíz)
- La Agenda tiene **16 hojas `kit/estilos/ecovita/agenda*.css` que se pisan**. Por ejemplo, `.ag-herr` se define en
  `agenda-5`, `-10`, `-11` y `-12`.
- Usa contenedores propios en lugar de `ck-card`.
- Lleva colores fijos que no tienen versión oscura.
- Con `style={{ padding: 0 }}` anula la densidad de Personalizar.

Es justo lo que ataca `docs/plan-css-propio.md` (tw-4: la Agenda es el piloto).

## Hallazgos de `auditor-layout-espaciado` (LAY) y modo oscuro (OSC)
| ID | Sev. | Qué pasa | Dónde | Corrección | Esf. |
|---|---|---|---|---|---|
| LAY-001 | Importante | Separación desigual entre bloques (23, 11 y 15 px) y sin `ck-apilado` | `PaginaAgenda.tsx:150`, `agenda-5.css:2,6` | `ck-apilado` y quitar los `margin` propios | S |
| LAY-002 | Importante | El contenido de KPIs, barra y calendario no empieza ni termina en la misma columna (104/127/119 px; 1336/1313/1321 px) | `agenda-11.css:5,7`, `agenda.css:32` | El mismo relleno del kit en las tres franjas | S |
| LAY-003 | Importante | Cuatro alturas de botón en una barra (31, 34, 37 y 41 px): «unos con borde y otros no» | `Cabecera.tsx:50`, `ResumenVista.tsx:47`, `PaginaAgenda.tsx:165-183` | `tamano="sm"` en todos y una altura `sm` del kit para el ícono y el buscador | M |
| LAY-004 | Importante | `style={{ padding: 0 }}` anula la densidad: Personalizar → Densidad no hace nada en la Agenda | `PaginaAgenda.tsx:150` | Quitar el estilo en línea; usar las variables del kit | M |
| LAY-005 | Importante | A 1920 px (fluido) el encabezado se parte: KPIs a un lado y «Nueva cita» a más de 900 px | `PaginaAgenda.tsx:150` | Ancho máximo legible para el encabezado y las barras | S |
| LAY-006 | Importante | Barra, calendario y KPIs son cajas propias (radios 18, 20 y 14; sombras propias), no `ck-card` | `agenda-11.css:5-6,30`, `agenda.css:31` | `ck-card` y quitar fondo, borde, radio y sombra propios | M |
| LAY-007 | Importante | «Tareas del período»: caja dentro de la caja del calendario | `PaginaAgenda.tsx:140`, `agenda-15.css:46` | Sacarla al `ck-apilado` o dejarla sin borde | S |
| OSC-001 | Importante | KPIs con `#fff` y bordes `rgba` fijos: en oscuro casi sin borde frente a la barra | `agenda-15.css:62-69` | `var(--ck-soft)` y `var(--ck-line)` (o `ck-card`) | S |
| OSC-002 | Importante | Festivo y «Con retraso» en `#b45309` y `#7c3aed` fijos: unos 2,5:1 y 2,1:1 en oscuro | `agenda.css:52,61`, `agenda-8.css:28` | `var(--ck-warn)` o un `color-mix` con `--ck-text` | S |
| LAY-008 | Mejora | La etiqueta «7 a. m.» queda 8 px bajo su línea (las demás, centradas) | `agenda-2.css:15` | Relleno superior en `.ag-rej__cuerpo` | S |
| LAY-009 | Mejora | A 375 px las cifras de los KPIs no comparten línea base | `agenda-11.css:36` | Misma estructura en los cuatro, o `KpiChispa` | S |
| LAY-010 | Mejora | Espacios fuera de escala y 16 hojas que se pisan | `agenda*.css` | Variables del kit y una sola hoja por pieza (o Tailwind, tw-4) | L |
| OSC-003 | Mejora | Sombras con azul pizarra fijo en los dos temas | `agenda-11.css:6,19`, `agenda-5.css:13,15`, `agenda.css:27` | `var(--ck-sh)` (sale solo con `ck-card`) | S |
| OSC-004 | Mejora | Cabecera del popover con texto `#fff` fijo sobre el color del estado; WhatsApp `#16a34a` fijo | `agenda-5.css:17-27,41` | Texto de contraste del kit; `var(--ck-ok)` | S |

**Lo que está bien:**
- Los bordes exteriores de las cuatro franjas coinciden.
- Nada se sale del ancho en las 18 capturas.
- No hay errores de consola.

**Avisos para otros auditores:**
- `?vista=week` y `?vista=month` en la URL parecen abrir la vista Día, así que la vista elegida no va en la URL. Le toca a
  **NAV**.
- A 375 px, «Avisos y recordatorios» sale cortado. Le toca a **RES**.

## Color del acento y contraste (TOK), medido en 14 140 textos
Se midió en claro y oscuro, con las paletas aurora, cielo, crepúsculo y clínica, y con vidrio encendido y apagado: 2 695
textos no llegan a 4.5:1.

| ID | Sev. | Qué pasa | Dónde | Corrección | Esf. |
|---|---|---|---|---|---|
| TOK-001 | Importante | **Pestaña activa (`PestanasGoo`):** texto blanco fijo sobre el acento. En oscuro mide 1.65–3.3:1 con **todas** las paletas, y afecta a todos los módulos | `kit/estilos/06-ck-animaciones-goo.css:60,84` | Limitar la luminosidad del acento con `oklch(from var(--ck-acc) min(l,.52) c h)`, como ya hace `.ck-alt__ind` | M |
| TOK-002 | Importante | **Popover de la cita:** nombre 2.15:1, chip de estado 1.85:1 y «Admin» 1.05:1 (una píldora dentro de otra) | `agenda-5.css:17-25`, `agenda-11.css:48` | `.ag-tar__chips > span`; cabecera más oscura o tintada con `--ck-text` | S |
| TOK-003 | Importante | **Textos pintados con el acento:** «Lun 30», el título del día, «Lista de espera», el total del cierre… cambian con la paleta. En claro con clínica miden 3.49:1 y el total 2.87:1 | Unas 20 reglas `color: var(--ck-acc)` en `agenda*.css` | Texto con `--ck-text` o `--ck-muted`; el acento solo como punto o fondo de «hoy» | M |
| TOK-004 | Importante | Los atajos de la barra repintan el botón `ghost` del kit con el acento | `agenda-5.css:4` | Quitar la regla | S |
| TOK-005 | Importante | El número de hoy en Mes: blanco sobre el acento, 1.79–2.13:1 en oscuro | `agenda.css:50` | El mismo límite con `oklch` | S |
| TOK-006 | Importante | **Botón principal del kit** en claro con clínica: 2.51:1 | `kit/estilos/03-ck-base.css:73` | El mismo límite con `oklch` | M |
| TOK-007 | Importante | La hora, el nombre y el estado de la cita se mezclan con el color del estado: 2.99–3.74:1 en ámbar | `agenda-2.css:32`, `agenda-8.css:17`, `agenda.css:35-36,57` | Texto con `--ck-text`; el estado solo en el borde y el punto | S |
| TOK-008 | Importante | Unos 90 colores fijos («Por cobrar» 2.7:1, WhatsApp 3.07:1) | `agenda*.css`, `modulos/agenda.css` | `--ck-ok`, `--ck-warn`, `--ck-danger` y un token `--ck-festivo` | M |
| TOK-009 | Importante | Los contadores en cero se atenúan con `opacity`: 2.52:1 | `agenda-12.css:34`, `agenda-8.css:51` | Sin `opacity`; atenuar solo el punto | S |
| TOK-010 | Importante | Las gráficas del cierre usan colores fijos y no `usePaleta()` | `cierre/Resumen.tsx:14`, `TotalesDia.tsx:18`, `Pie.tsx:38` | `usePaleta().series` y tokens | S |
| TOK-011 | Mejora | `.ck-btn--soft`: 3.07:1 | `03-ck-base.css:77` | Mezcla con `--ck-text` | M |
| TOK-012 | Mejora | `--ck-ok`, `--ck-warn`, `--ck-danger` e `--ck-info` no tienen valor oscuro | `03-ck-base.css:22` | Declararlos en `[data-theme=dark]` | M |
| TOK-013…015 | Mejora | `muted` sobre tinte (4.1–4.5:1), colores de médicos fijos, `confirmButtonColor` en hex | `agenda-9.css:20`, `Bloque.tsx:13`, `acciones.ts` | Tokens | S |

**Lo que había programado y no se aplicó en la Agenda:** la regla de `ecovita/paleta-fija.css` (24-nov): «el texto no
cambia con la paleta». El kit ya tiene la técnica para el contraste sobre el acento (`.ck-alt__ind` con `oklch`), pero no
se usó en `PestanasGoo` ni en `.ck-btn--primary`. TOK-001 y TOK-006 se arreglan **en el kit** y mejoran todos los módulos a
la vez.

## Siguiente
Carlos elige:
- **(a)** arreglos rápidos ahora en las hojas de la Agenda: los S de esta tabla;
- **(b)** esperar a tw-4 y rehacer la Agenda con Tailwind y las primitivas (`docs/plan-css-propio.md`).

Recomendación: **(a)** ya para lo que se ve (TOK-001, TOK-006 en el kit; TOK-002…005, TOK-007, TOK-009, OSC-002, LAY-001…003 en la Agenda) y lo demás en tw-4.
