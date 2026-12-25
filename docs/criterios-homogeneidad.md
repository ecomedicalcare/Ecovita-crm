# Criterios de homogeneidad del CRM (Tailwind + shadcn)

> **Orden y fases (9-dic-2026):** este plan se trabaja dentro de `docs/plan-ui-por-modulo.md`, que manda en el orden.
> Aquí queda el detalle de cada criterio; la anatomía de un módulo (§6) es la fase M1 y el cierre (§7) es la fase M7.

**Pedido de Carlos (2-dic-2026):** todo el CRM debe verse y comportarse igual en cada módulo, como los CRM modernos
(Linear, Attio, HubSpot, Twenty, Atomic CRM). Salen de la auditoría de la Agenda con tres agentes:
`auditor-tokens-paleta` (TOK), `auditor-patrones-crm` (CRM) y `auditor-componentes` (CMP). Las piezas de la §4 se ven en `/kit` › «Piezas comunes». Mandan CLAUDE.md y
`docs/plan-css-propio.md` (R1–R10); este documento los concreta. Cada módulo que se migre los cumple antes de cerrarse.

## 1. Principio

El módulo solo **acomoda** (grid, orden y espacio). El **aspecto** lo dan las piezas del kit (`components/ecognia`,
`components/ui`, `kit/`) y los tokens (`estilos/tokens.css`). Si un módulo necesita una pieza que no existe, se crea en el
kit, se muestra en `/kit` con todos sus estados y luego se usa (R4, R10). Si una receta se copia dos veces, se sube al kit.

## 2. Color

1. **Neutro por defecto.** Todo contenedor neutro (tarjeta, sección, caja de ícono, resumen, fila de datos, tareas) usa
   `bg-card`, `bg-muted` o `bg-pista`. **Nunca** `bg-primary/N` ni `bg-acento/N`.
2. **El acento solo en:** relleno sólido de la acción primaria o lo elegido (`bg-primary bg-degradado` +
   `text-primary-foreground`), raya o subrayado indicador, barra de progreso o gráfica, anillo de foco y casilla marcada.
   Nunca en texto ni íconos (R7), ni en fondos de hover.
3. **Hover, abierto y presionado son neutros:** `hover:bg-muted` y `Boton presionado` (gris cóncavo). El estado
   «seleccionado» tiene una sola receta, la de la pieza `Opcion` o `Chip`.
4. **Semánticos** (ok, aviso, peligro, info) solo para estados: como punto, ícono o tinte suave con texto neutro. Si un
   semántico se usa como texto, va con su token `*-texto` (`ok-texto`, `aviso-texto`, `destructive-texto`,
   `info-texto`), con valor propio en claro y en oscuro.
5. **Sin letra blanca sobre un color variable** (estado de la cita `--k`, médico, serie): ese relleno pasa por un token
   `*-relleno` con la luminosidad limitada a 0.5 (como `primary`) y lleva `text-primary-foreground`.
6. **Contraste:** todo texto legible da 4.5:1 (3:1 si es grande) en claro y oscuro, con 2 o más paletas y con el vidrio
   encendido y apagado. Se mide antes de cerrar.
7. **Sin hex en `modulos/`** ni en `tokens-*.css` fuera de los impresos. Cada color nuevo entra en `@theme` con su valor
   oscuro. Los colores de series o de médicos salen de `usePaleta().series` o de una lista de tokens.

## 3. Letra, radios, bordes y sombras

| Parámetro | Regla |
|---|---|
| Tamaños | `2xs` metadato mínimo · `xs` metadatos y etiquetas · `sm` cuerpo · `base` dato destacado · `lg` título de sección · `2xl` título o cifra grande. Excepciones solo `micro` (burbujas). El mismo dato usa el mismo tamaño en todas las vistas |
| Pesos | 400 lectura · 500 etiquetas · 600 títulos y cifras · 700 solo cifras grandes. `extrabold` no se usa |
| Cifras | `tabular-nums` |
| Antetítulo (versalitas) | Una sola receta: `text-xs font-semibold tracking-wider uppercase text-muted-foreground` |
| Radios | tarjeta o panel `rounded-2xl` · control o caja interna `rounded-xl` · fila o celda compacta `rounded-lg` · chip, pastilla y avatar `rounded-full`. Sin px fijos |
| Bordes | 1 px `border-border`. Solo la rejilla del calendario usa `border-rejilla`. Separadores con `Separator`, no `before:` a mano |
| Sombras | Solo de `@theme`: `shadow-xs`, `shadow-card`, `shadow-card-hover` y `shadow-lg` para lo flotante. No se crean sombras en los módulos |
| Íconos | Solo `<Icono n>` (Lucide). 16 px en controles, 14 en metadatos. Color tenue. Ningún `<svg>` suelto |
| Foco | Solo el anillo del kit (`focus-visible`), que traen las primitivas. Prohibido copiar una constante de foco en el módulo |
| `!important` | Cero modificadores `!` en los módulos (R5). Si hay que deshacer una pieza del kit, la pieza gana una variante |

## 4. Piezas: una sola por papel

| Papel | Pieza | Estado hoy |
|---|---|---|
| Acción | `Boton` (primario, secundario, fantasma), con `presionado` y `ocupado` (con `Spinner`) | `presionado` (gris hundido) y `ocupado` (con `Spinner`) aprobados por Carlos (2-dic-2026). Falta: `ghost` sale con borde (CRM-011) |
| Pastilla de estado, origen, etiqueta | `<Estado tono color? punto? icono?>` | Aprobada por Carlos (2-dic-2026) (`components/ecognia/Insignias.tsx`) |
| Filtro o leyenda que se enciende, ficha que se quita | `<Chip seleccionado? contador? color? onQuitar?>` | Aprobada por Carlos (2-dic-2026) (`components/ecognia/Chips.tsx`) |
| Opción elegible en rejilla (horarios, métodos de pago, columnas) | `<Opcion>` dentro de `<GrupoOpciones>` | Aprobada por Carlos (2-dic-2026) (`Chips.tsx`) |
| 2 o 3 opciones | `Alternar` | Existe. Hay 3 segmentados hechos a mano que deben pasar |
| 3 o más secciones | `PestanasGoo` | Existe y se usa bien |
| Indicador o cifra | `<Dato>` | Aprobada por Carlos (2-dic-2026) (`components/ecognia/Bloques.tsx`) |
| Sección de panel, drawer o modal | `<SeccionPanel titulo icono? extra?>` | Aprobada por Carlos (2-dic-2026) (`Bloques.tsx`) |
| Aviso en pantalla y nota bajo un campo | `<Aviso tono>` y `<NotaCampo tono>` | Aprobadas por Carlos (2-dic-2026) (`Bloques.tsx`) |
| Lista de pares clave-valor | `<Pares>` | Aprobada por Carlos (2-dic-2026) (`Bloques.tsx`) |
| Tarjeta con franja de color (cita) | `<TarjetaTono densidad="chip,fila,tarjeta,bloque">` | Aprobada por Carlos (2-dic-2026) (`components/ecognia/TarjetaTono.tsx`, `claseTono`). Se levanta al pasar el mouse. **Agenda ya la usa** en el bloque (Día, Semana, Médicos), el chip del Mes, la fila de la Lista y las tarjetas del día y de las columnas |
| «+N» | `<BotonMas>` | Aprobada por Carlos (2-dic-2026) (`Insignias.tsx`) |
| Contador | `<Contador tono>` | Hecha, en revisión (`Insignias.tsx`) |
| Caja de ícono | `<CajaIcono tamano tono>` | Hecha, en revisión (`Insignias.tsx`) |
| Casilla | `Casilla` (el `Checkbox` de shadcn con etiqueta y ayuda) | Hecha, en revisión (`Chips.tsx`) |
| Campos | `Texto`, `Lista`, `Area` | Existen; la Agenda aún usa 48 `ck-input` y 14 `ck-select` crudos |
| Flotante (vista rápida, filtros, resumen) | `TarjetaFlotante` (Popover de Radix; hoja en el celular) | Existe; la Agenda tiene 3 propios |
| Desplegable | `Acordeon` | Existe; la Agenda tiene 4 `<details>` |
| Carga, error, vacío | `EstadoCarga` (esqueleto, error con «Reintentar»), `FalloLinea`, `Vacio` | Existen; la Agenda usa `eco-esqueleto` y `hc-err` |
| Modal, panel lateral, menú, confirmar, aviso breve | `Modal`, `Panel`, `abrirMenu`, `confirmar`, `toast` | Existen y se usan bien |

Ningún módulo escribe `<button>`, `<select>`, `<input>`, `<textarea>` ni `<input type=checkbox>` crudos.

## 5. Estados (matriz de cada pieza)

Toda pieza del kit muestra en `/kit` estos estados, en claro y oscuro: **normal · hover · foco · activo o presionado ·
seleccionado · deshabilitado · cargando · error**. Reglas comunes:
- **Deshabilitado:** opacidad 50 % y cursor bloqueado, igual en todas.
- **Cargando:** `Spinner` del kit, o esqueleto con la forma final.
- **Error:** `aria-invalid` con el estilo de error común y el mensaje en `<NotaCampo tono="peligro">`.
- **Hover:** cambia apenas el fondo (`bg-muted`) o sube 1 px. Nunca 2 px en una vista y 1 en otra.

## 6. Anatomía de un módulo

1. **Encabezado:** ícono, título y meta corta; a la derecha, una acción primaria y «⋯».
2. **Indicadores** (opcional): `<Dato>` en fila.
3. **Avisos del módulo** (opcional): `<Aviso>`.
4. **Barra de herramientas** (`ck-card`):
   - a la izquierda: búsqueda, «Filtros (n)» en `TarjetaFlotante` con `Lista`, y las fichas `<Chip quitable>` de lo filtrado;
   - a la derecha: vista guardada, columnas, exportar o imprimir, y «⋯».
5. **Pestañas de vista:** `PestanasGoo` (3 o más) o `Alternar` (2 o 3).
6. **Contenido dentro de `EstadoCarga`:** `.ck-lista` + `.ck-filas` con la columna «Acciones» y la `Paginacion` dentro, o
   la vista propia (calendario, kanban).
7. **Barra de lote** al seleccionar.
8. **Capas:** `Panel` para el detalle, `Modal` para crear o editar, `TarjetaFlotante` para la vista rápida, `confirmar` y
   `toast`.

## 7. Al cerrar cada módulo (además de `docs/flujo-migracion.md`)

- [ ] Cero `bg-primary/N` en contenedores neutros y cero `text-primary`.
- [ ] Cero hex, cero `!`, cero `<button>`/`<select>`/`<input>` crudos en `modulos/<clave>`.
- [ ] Solo los tamaños, pesos, radios y sombras de la §3.
- [ ] Cada pieza sale de la §4. Lo nuevo entró antes en `/kit`.
- [ ] Contraste medido en claro y oscuro con dos paletas.
- [ ] Tokens o sombras nuevos declarados en `lib/utils.ts` (`extendTailwindMerge`), o `cn()` los borra.
- [ ] Antes y después comparados con capturas (y con estilos calculados si la pieza es compleja).

## 8. Pendientes de la Agenda (de la auditoría)

**Hecho (paso 1, 2-dic, aprobado por Carlos)**
- TOK-01 y TOK-02: el turno, la cabecera de la tarjeta y la burbuja del médico usan `bg-k-relleno` y `bg-m-relleno`
  (luminosidad limitada a 0.48) con `text-primary-foreground`.
- Los neutros con tinte de paleta pasan a `bg-muted`: cajas de ícono, «Promedio por cita», caras del Resumen, descuento,
  total cobrado, documentos, resumen de avisos, «Hoy» del cierre, fichas y chips de filtro, columnas de Exportar y fondos
  al pasar.
- La columna de hoy queda neutra (solo su raya) y el mes en curso también, con solo la raya de la paleta arriba.
- `--color-accent` (el hover de shadcn) es `var(--ck-soft)` en todo el CRM: gris, sin tinte.

**Importantes**
- `text-k-tinta` a 3.5–3.9:1.
- ~~Faltan los tokens `ok-texto`, `aviso-texto` e `info-texto`~~ (hechos en el paso 2).
- El festivo con dos valores y sin variante oscura.
- 3 segmentados hechos a mano.
- 5 variantes de la tarjeta de cita.
- 4 radios y sombras en los flotantes (`shadow-xl` no existe).
- Hex sueltos.
- 54 modificadores `!`.
- Campos crudos y 3 flotantes propios.
- `EstadoCarga` sin usar (la Agenda depende de `historia.css`).
- Pastillas y chips propios.

**Mejoras CRM**
- Ctrl+K que encuentre citas y pacientes.
- Acciones por fila y en lote en la Lista.
- Vistas guardadas por rol.
- Fichas de filtro visibles en la barra.
- `Vacio` en la Sala.

**Herramienta:** `auditar-kit` da «Botones ✓» con 33 `<button>` propios; hay que endurecerla.
