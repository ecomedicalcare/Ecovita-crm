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

## Color del acento en textos (TOK)
Se completa con el informe de `auditor-tokens-paleta` (texto pintado con `--ck-acc` y contraste por paleta).

## Siguiente
Carlos elige:
- **(a)** arreglos rápidos ahora en las hojas de la Agenda: los S de esta tabla;
- **(b)** esperar a tw-4 y rehacer la Agenda con Tailwind y las primitivas (`docs/plan-css-propio.md`).

Recomendación: **(a)** solo para OSC-002 y LAY-001/002/003, que se ven ya, y lo demás en tw-4.
