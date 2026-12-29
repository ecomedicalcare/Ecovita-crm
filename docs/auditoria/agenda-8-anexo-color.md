# Auditoría de color, tokens y kit · Agenda (COL-AG)

Auditor: `auditor-tokens-paleta` · 29-dic-2026 · solo lectura · alcance `apps/web/src/modulos/agenda/**` + `apps/web/src/estilos/tokens-agenda*.css`.

## Cómo se midió
- **Valores reales de los temas** (lo que se pinta de verdad):
  - claro: `kit/estilos/ecovita/tono-claro.css` sobrescribe `03-ck-base.css`. Tarjeta `#f5f7fa`, suave `#ebeff4`, texto `#0b1322`, tenue `#4a5568`;
  - oscuro: `03-ck-base.css`. Tarjeta `#1e293b`, suave `#0f172a`, texto `#e2e8f0`, tenue `#94a3b8`; también «marino» oscuro (`41-shell-v2.css:112`, tarjeta `#142844`);
  - semánticos (los mismos en los dos temas): ok `#059669`, aviso `#d97706`, peligro `#dc2626`, info `#2563eb`; `*-texto` de `tokens.css` (mezcla oklab con negro o con blanco).
- **Colores de estado:** `packages/shared/src/agenda.ts:12-15` (`ESTADOS_VISIBLES`), y la cita los recibe en `--k` (`util.ts:44 colorDe`).
- **Recetas que se recalcularon:** `bg-k-suave` = srgb 14 % k + tarjeta; `text-k-tinta` = 55 % k + texto; `bg-k/13`; `bg-k-relleno` = oklch L≤0.48; `gris-cita` = en oscuro, 70 % tenue + 30 % texto; `cabeza-estado`.
- **Script:** `/tmp/claude-0/-home-user/e450115b-be40-5f18-b6e1-7e999e972fc5/scratchpad/contraste.py`. Es WCAG 2.x, con la conversión OKLab escrita a mano.
- **Sin Playwright:** no se levantó el entorno. Las cifras salen de los tokens, no de capturas. `data-glass` no cambia `--ck-card` (solo vuelve translúcidos los contenedores `.ck-vidrio`, al 78 %), y las citas se mezclan con `--ck-card`, que es opaco: el vidrio no les cambia el contraste. `data-pal` solo cambia `--ck-acc`, y los estados no dependen del acento.
- **`npm run auditar-kit` no se corrió** porque reescribe `docs/auditoria-kit.md` y esta auditoría es de solo lectura. Se leyó la versión de hoy: agenda pasa «Colores» con ✓ (49 usos del acento · 14 colores fijos en TSX). Ese criterio no mide contraste.
- **Contadores:** `css-inventario` da «CSS sin subir» (hexEnTsxModulos 175 en todo el repo). Hojas de la Agenda (`css-viejo-medir`): 9 hojas `tokens-agenda*.css`, 152 utilidades y 99 declaraciones escritas a mano (cierre 38, tv 17+12, arrastre 15, año 9, agenda 7). La Agenda ya no usa ninguna hoja vieja `kit/estilos/ecovita/agenda*.css`: lo que queda está en `@utility`, con 61 colores fijos en `tokens-agenda*.css` (tv 18, agenda 11, cierre 10, tv-fila 7, arrastre 6, piezas 4, tareas 3, año 2).
- **Tailwind fijo** (`red-500`, `emerald-…`): **cero**. La paleta de Tailwind está apagada en `tokens.css` (`--color-*: initial`).

## Resumen (Crítico / Importante, máx. 10)

### COL-AG-001 · Importante · Rejilla (Día, Semana, Médicos, Mes)
- **Dónde:** `components/ecognia/TarjetaTono.tsx:22` (`border-l-3 border-l-k`) · `packages/shared/src/agenda.ts:13-14`.
- **Qué pasa:** la franja izquierda es lo único que dice el estado de la cita en la rejilla (el nombre va neutro). En claro, cuatro estados no llegan a 3:1 contra la tarjeta:
  - pendiente `#f59e0b`: **2.00** (contra su propio fondo teñido, 1.81);
  - en atención `#06b6d4`: **2.26**;
  - completada `#10b981`: **2.36**;
  - cancelada `#94a3b8`: **2.39**.

  En oscuro pasan (3.45 a 6.81).
- **Por qué importa:** WCAG 1.4.11 (objeto gráfico) y 1.4.1. En claro, pendiente, completada y cancelada se confunden con el borde de la tarjeta, sobre todo de lejos (recepción).
- **Corrección sugerida:** tokens de estado por tema (ver la tabla del final) con `--estado-<x>-borde`. En claro, k mezclado en oklab con 82 % de negro (pendiente `#bc7806` 3.35, en atención `#038ba2` 3.75, completada `#098d62` 3.90, cancelada `#707c8c` 3.94); en oscuro, k + 15 % de blanco.
- **Esfuerzo:** M.

### COL-AG-002 · Importante · Colores semánticos crudos usados como texto
- **Dónde y medición** (contraste del texto contra la tarjeta o contra su tinte):
  - `vistas/clases.ts:86`: `festivo` del Mes con `text-aviso`. Claro **2.97**.
  - `clasesResumen.ts:28` y `vistas/clasesAnio.ts:55`: `pendiente: 'text-aviso! [&_b]:text-aviso!'`. Claro **2.97**.
  - `cierre/clases.ts:33`: `porCobrar text-aviso`. Claro **2.97**.
  - `DiaCitas.tsx:71`: `text-ok` / `text-aviso` («Cobrada», «Por cobrar»). Claro **3.51** y **2.97**.
  - `cierre/clases.ts:31` (`sube`), `:70` (`estado`) y `clasesTarjeta.ts:21` (`whatsapp: 'text-ok!'`). Claro **3.51**.
  - `vistas/clasesAnio.ts:15`: `vivo` con `text-ok` sobre `bg-ok/12`. Claro **3.05**, oscuro **3.38**.
  - `cita/Repetir.tsx:146`: `bg-ok/10 text-ok` y `bg-aviso/12 text-aviso`. Claro **3.05** y **2.63**.
  - `clasesResumen.ts:36`: `ESTADO_RV.ok` con `[&_b]:text-ok`. Claro 3.05, oscuro 3.38.
  - `clasesResumen.ts:38`: `ns` con `[&_b]:text-destructive` sobre `bg-destructive/12`. Oscuro **2.86**.
  - `clasesPaneles.ts:32`: `contactado text-info`. Oscuro **2.83** (marino 2.87).
- **Por qué importa:** WCAG 1.4.3. `tokens.css` ya trae `text-ok-texto`, `text-aviso-texto`, `text-info-texto` y `text-destructive-texto`, que dan entre 5.4 y 7.6 en los dos temas. La misma Agenda los usa bien en `vistas/clasesCita.ts:45-46`.
- **Corrección sugerida:** cambiar cada `text-ok`, `text-aviso`, `text-info` o `text-destructive` usado como **texto** por su variante `-texto` (los íconos sueltos pueden quedarse en crudo si están a 3:1). Quitar los `!`.
- **Esfuerzo:** S.

### COL-AG-003 · Importante · Festivo: dos violetas y un ámbar
- **Dónde:**
  - `estilos/tokens-agenda.css:19`: `--color-festivo: #7c3aed`;
  - `:69` y `:165-171`: `#8b5cf6` a mano;
  - `estilos/tokens-agenda-piezas.css:20`: `c-festivo` con `--c: #8b5cf6`;
  - `vistas/clases.ts:18`: `text-festivo` en la cabecera de la rejilla;
  - `vistas/clases.ts:86`: `text-aviso` en el Mes;
  - `vistas/clasesAnio.ts:35`.
- **Qué pasa:** el festivo se pinta con tres colores (violeta `#7c3aed`, violeta `#8b5cf6` y ámbar), y `#8b5cf6` es también el color del estado «En sala». Como texto, `text-festivo` da **2.57** en oscuro (marino 2.60) y 4.33 en claro sobre `bg-festivo/14`.
- **Corrección sugerida:**
  - un solo `--color-festivo` y su `--color-festivo-texto` (claro: mezcla oklab con 80 % de negro; oscuro: con 55 % de blanco, como los semánticos);
  - las rayas y las muestras con `var(--color-festivo)`;
  - el Mes con `text-festivo-texto`;
  - que «En sala» deje de compartir el tono (ver la tabla).
- **Esfuerzo:** S.

### COL-AG-004 · Importante · Los estados viven como hex en `shared` y entran por `style={{'--k'}}`
- **Dónde:**
  - `packages/shared/src/agenda.ts:6-15` (dos mapas con los mismos hex: `ESTADOS_CITA[2]` y `ESTADOS_VISIBLES[1]`);
  - `util.ts:44`;
  - `style={{'--k'}}` en `Tarjeta.tsx:74`, `Detalle.tsx:49`, `vistas/Lista.tsx:39,79`, `vistas/Mes.tsx:44`, `vistas/Bloque.tsx:41` y `DiaCitas.tsx:60`;
  - `style={{'--c'}}` en `Pie.tsx:47,53`;
  - fondos fijos en `TotalesDia.tsx:33` y `vistas/ResumenAnio.tsx:27`.
- **Qué pasa:** el color se fija en JS y no puede cambiar con el tema. Por eso hay que compensar después: `gris-cita` y la tinta al 55 %. Ya existe `data-vis={vis(c)}` en las citas, y la leyenda (`tokens-agenda.css:150-160`) lo usa.
- **Corrección sugerida:**
  - tokens `--estado-pendiente … --estado-no_show` (más `-borde`, `-tinta` y `-fondo`) en `tokens-agenda.css`, con su bloque `[data-theme='dark']`;
  - una utilidad `estado-cita` que, con `[data-vis=x]`, ponga `--k: var(--estado-x)`;
  - `colorDe()` devuelve `var(--estado-x)` solo para Chart.js;
  - `shared` se queda con el nombre y el ícono, sin el color.

  Así se quitan 9 `style={{}}` y los 14 hex de TSX que cuenta `auditar-kit`.
- **Esfuerzo:** M.

### COL-AG-005 · Importante · Pastillas blancas de la tarjeta rápida
- **Dónde:** `clasesTarjeta.ts:12` (`[&>span]:bg-white/20! … text-xs! font-bold!`) sobre `cabeza-estado` (`tokens-agenda-cierre.css:177-178`).
- **Qué pasa:** el texto blanco de 12 px va sobre el relleno del estado aclarado un 20 %:
  - completada **3.73**;
  - en atención **3.79**;
  - cancelada **3.91**;
  - pendiente **4.18**;
  - confirmada **4.28**.

  Sin la pastilla, la cabecera pasa: de 5.2 a 8.0.
- **Corrección sugerida:** pastilla `bg-black/18` o `bg-primary-foreground/12` con `ring-1 ring-white/35`, o la pieza `Insignia` del kit en variante «sobre-color». Quitar los 7 `!`.
- **Esfuerzo:** S.

### COL-AG-006 · Importante · Colores de médico fijos que repiten los de estado
- **Dónde:** `vistas/Bloque.tsx:13`. `COLORES = ['#ec4899','#3b82f6','#8b5cf6','#f97316','#14b8a6','#eab308','#ef4444','#06b6d4','#84cc16','#a855f7']`.
- **Qué pasa:** cuatro de los diez son exactamente los de confirmada, en sala, no se presentó y en atención. Una burbuja roja de médico encima de una cita confirmada se lee como «no vino». No siguen Personalizar. El contraste es correcto: blanco sobre `bg-m-relleno`, entre 5.57 y 7.16.
- **Corrección sugerida:** `usePaleta().series` (como hace `cierre/Resumen.tsx:55`), o el color guardado del médico si existe; en las dos opciones, fuera de los tonos de estado.
- **Esfuerzo:** S.

### COL-AG-007 · Importante · Avatar del paciente: azul «Antes» y bajo contraste en oscuro
- **Dónde:** `estilos/tokens-agenda-piezas.css:7-15` (`avatar-pac`: `--k: #db2777` para F y `#2563eb` para M, y la letra `text-[color:var(--k)]` sobre un 13 % de k).
- **Qué pasa:** `#2563eb` está en la columna «Antes» de `docs/marca-ecognia.md` §9 (azules propios). Contraste de la inicial:
  - claro: F 3.54, M 4.04;
  - oscuro: **F 2.94, M 2.52**.
- **Corrección sugerida:** M con `--ck-info` y F con un `--color-rosa` del kit, si Carlos lo aprueba; la letra con `text-info-texto` o el equivalente rosa en `-texto`. O un avatar neutro (`bg-muted text-foreground`) con el sexo dicho en texto.
- **Esfuerzo:** S.

### COL-AG-008 · Importante · Tarea de prioridad alta, roja cruda en oscuro
- **Dónde:** `estilos/tokens-agenda-tareas.css:10-13` (`--tc` y `--tc-texto: #dc2626`) y `:56` (`#059669`).
- **Qué pasa:** la hora de la tarea alta da 3.75 en claro y **2.86** en oscuro. Además, `#dc2626` y `#059669` están copiados a mano en vez de usar `var(--ck-danger)` y `var(--ck-ok)`.
- **Corrección sugerida:** `--tc: var(--ck-danger); --tc-texto: var(--peligro-texto)`, y lo hecho con `var(--ck-ok)`.
- **Esfuerzo:** S.

### COL-AG-009 · Importante · Cita en oscuro: el tinte al 14 % queda apagado
- **Dónde:** `estilos/tokens-agenda.css:86-88` (`bg-k-suave`).
- **Qué pasa:** el fondo de la cita casi no se separa de la tarjeta: entre 1.12 y 1.28:1 en oscuro, entre 1.10 y 1.19 en claro. En oscuro los tintos salen como grises sucios: pendiente `#3c3934` (marrón gris), no se presentó `#3b2d3c`, cancelada `#2f3a4d` (igual que la tarjeta). Con varias citas juntas, la rejilla oscura se ve plana y depende solo de la franja. En claro no son chillones (los tintes son pastel suave): no hace falta tocarlos.
- **Corrección sugerida:** `--estado-*-fondo`, en claro con 14 % (sin cambio) y en oscuro con 20 %. Con eso, el texto principal queda entre 8.2 y 9.8 y la tinta entre 5.3 y 6.6. La utilidad `gris-cita` (`tokens-agenda-piezas.css:27`) deja de hacer falta si la tinta y el tenue salen de los tokens.
- **Esfuerzo:** S, si se hace junto con la 004.

### COL-AG-010 · Importante · Gráficas y leyendas hechas a mano que el kit ya tiene
- **Dónde:**
  - barra proporcional por tramos y leyenda: `Pie.tsx:6-22,46-54`, `cierre/Resumen.tsx:61-73`, `cierre/Produccion.tsx:23-34`, `cierre/clases.ts:43-44` (la clase `leyenda`, de 1 línea pero con unos 900 caracteres);
  - leyenda con punto de color: `vistas/ResumenAnio.tsx:27`, `vistas/clasesAnio.ts` (`RES.leyenda`), `TotalesDia.tsx:33`;
  - tarjetas de resumen: `RES.tarjeta` (`vistas/clasesAnio.ts:46`) y `clasesResumen.ts` (`cara`, `titulo`, `numero`).
- **Qué pasa:** el kit ya trae `ListaBarras` y `Leyenda` (`kit/ListaBarras.tsx:14,34`), `kit/graficas/BarrasEstado` y `TarjetaGrafica`, y `TarjetaCifra`/`TarjetasCifra` (`components/ecognia/TarjetaCifra.tsx`). La Agenda repite tres veces el patrón «barra apilada + leyenda pulsable», y el panel de resumen arma su tarjeta con `rounded-2xl border bg-card p-4 shadow-xs` en vez de `Tarjeta` o `ck-card`.
- **Corrección sugerida:**
  - `Leyenda` del kit para ResumenAnio y TotalesDia;
  - una pieza nueva del kit «BarraApilada» (barra proporcional + leyenda que filtra) para el Pie, Cierre›Métodos y Cierre›Producción, o `ListaBarras` con `completa`;
  - las tarjetas del resumen con `TarjetaCifra` y `Tarjeta`.
- **Esfuerzo:** L (cambia o crea una pieza del kit).

## Anexo (Mejoras)

- **COL-AG-011 · Mejora.** `cancelada` (`#94a3b8`) es el mismo gris de «No laborable» (`tokens-agenda.css:65-75,167,174`; `tokens-agenda-piezas.css:23`) y de `bg-fuera`. Lo mismo pasa con `bg-rayado-pausa` (`#f59e0b`), que es el color de «pendiente».
  - Propuesta: `--color-nolab` (k = `--ck-muted`) y `--color-pausa` (k = `--ck-warn`) como tokens, y cancelada con su propio token de estado.
- **COL-AG-012 · Mejora.** Urgente (`vistas/clasesCita.ts:17`, `ring-destructive`) y «No se presentó» (`#ef4444`) son el mismo rojo. En la rejilla no se distingue una cita urgente pendiente de una inasistencia si no se lee el texto.
  - Propuesta: urgente con el ícono `siren`/`alert` del kit más el anillo, o «no se presentó» con su tono propio (ver la tabla).
- **COL-AG-013 · Mejora.** La pastilla de estado está copiada en `DiaCitas.tsx:63` en vez de importar `ESTADO` de `vistas/clasesLista.ts:9`. `pendiente` está repetido en `clasesResumen.ts:28` y en `vistas/clasesAnio.ts:55`, y `titulo`/`cabeza` del resumen son casi iguales.
  - Propuesta: una sola `ESTADO`, o mejor `Insignia` del kit con `tono="estado"`.
- **COL-AG-014 · Mejora.** `cobro/ModalCobro.tsx:150`: `acento="var(--ck-ok, #16a34a)"`. El respaldo no es el token (`#059669`).
  - Propuesta: `var(--ck-ok)`.
- **COL-AG-015 · Mejora.** Hay hex pasados a `confirmar()`: `avisos/PanelAvisos.tsx:32` (`#dc2626`), `acciones.ts:90` (`#16a34a`) y `reporte/exportar.ts:28` (`#0d9488`, el teal fijo, no la paleta). El kit los traduce a variante (`kit/confirmar/Confirmacion.tsx:102-107`), así que no rompen la vista, pero cuentan como hex en TSX.
  - Propuesta: que `confirmar` acepte `variante: 'danger' | 'ok' | 'primary'`, un cambio de kit que vale para 64 usos en el repo.
- **COL-AG-016 · Mejora.** `estilos/tokens-agenda-arrastre.css:58,71,74`: el globo del arrastre usa `#f8fafc`, `#0f172a`, `#f1f5f9` y `#ef4444`. Blanco sobre `#ef4444` da **3.76** (texto de 11.5 px).
  - Propuesta: la burbuja oscura del kit (`shadow-burbuja` con `bg-foreground text-background`) y `bg-destructive text-destructive-foreground` (≥4.5).
- **COL-AG-017 · Mejora.** `estilos/tokens-agenda.css:82` (`bg-rayado-bloq`): `rgb(239 68 68 / .14)` está fijo.
  - Propuesta: `color-mix(in srgb, var(--ck-danger) 14%, transparent)`.
- **COL-AG-018 · Mejora.** La Sala TV (`estilos/tokens-agenda-tv.css:7-19`) tiene su propia paleta fija, que se acepta como superficie propia de pantalla grande. Aun así, `--color-tv-acento` cae en `#3b82f6`, `--color-tv-ok` (`#22c55e`) no es `--ck-ok` y `#0ea5e9` (`:67`) está suelto.
  - Propuesta: respaldo `#0d9488` (el acento por defecto del kit) y los semánticos con `--ck-*`.
- **COL-AG-019 · Mejora.** Origen «Web» (`clasesDetalle.ts:11`): `text-web` da 3.60 en claro sobre `bg-web/14` (texto de 10 px, en negrita).
  - Propuesta: un token `--color-web-texto` que mezcle `#6366f1` con 25 % de negro (≥4.5). El oscuro ya usa `web-claro`.
- **COL-AG-020 · Mejora.** Utilidades sin uso (con grep en TSX): `grid-cols-horas` (`tokens-agenda.css`) y `.p-alta`/`.p-baja` como literales. Estas dos sí se usan por plantilla (`` `p-${t.prioridad}` `` en `tareas/ChipTarea.tsx:18`): son un falso positivo de `css-viejo-medir`. También dan falso positivo `ag-arr-*` y `arrastre-html`, que se ponen desde JS en `vistas/arrastre.ts:60,79`.
  - Propuesta: borrar solo `grid-cols-horas` después de confirmarlo con `graphify callers`.
- **COL-AG-021 · Mejora.** Los impresos (`imprimir.ts`, `cierre/recibo.ts`, `vistas/imprimirLista.ts`, `reporte/pdfCitas.ts` y `plantilla.html`) llevan colores fijos y están permitidos. Solo `recibo.ts:56` (`#0f766e` en el botón de la pantalla de vista previa) es interfaz y no impreso.
  - Propuesta: dejarlo como está o usar el degradado de la marca. Prioridad baja.
- **COL-AG-022 · Mejora.** `style={{}}` de geometría en `vistas/Rejilla.tsx:111-132` (top y height de la línea de ahora, las pausas y el fantasma) y `--i`, `--w`, `--h` en `cierre/` y `vistas/`: son valores calculados y se aceptan. Para bajar la cuenta, podrían pasar a `--y`/`--alto` con una utilidad `top-[var(--y)]`, pero no aporta.

## Lo que está bien
- No hay ni un `red-500`, `emerald-…` ni hex en las clases de los `.tsx` de interfaz. El acento (`var(--ck-acc)`) solo se usa en indicadores: `shadow-hoy`, el fantasma, el provisional y `--color-acento`, según R7.
- `bg-k-relleno` y `m-relleno` (oklch con L≤0.48) dan entre 5.5 y 7.2 con letra clara en los 7 estados y los 10 colores de médico. La cabecera de la tarjeta rápida pasa en los dos extremos del degradado.
- La tinta de la cita (`text-k-tinta`) pasa en claro (4.69 a 6.82) y en oscuro (5.32 a 6.70). Pendiente en claro (4.69) queda justo en el límite.
- El nombre del paciente (`text-foreground`) da ≥14.5 en claro y ≥9.3 en oscuro sobre cualquier tinte. El estudio con `gris-cita` da ≥5.67.
- Las gráficas del cierre usan `usePaleta().series` (`cierre/Resumen.tsx:55`, `Produccion.tsx:16`, `GraficasCierre.tsx`).

## Antes → Después · colores de estado (propuesta para `tokens-agenda.css`)

Contraste: tinta sobre el fondo de la cita; borde contra la tarjeta (`#f5f7fa` en claro y `#1e293b` en oscuro). En **negrita**, lo que no llega a AA.

| Estado | Antes base (los dos temas) | Antes claro · tinta / borde | Después claro · fondo 14 % · tinta (oklab 62 % k + negro) · borde (82 % k + negro) | Antes oscuro · fondo / tinta / borde | Después oscuro · fondo 20 % · tinta (60 % k + blanco) · borde (85 % k + blanco) |
|---|---|---|---|---|---|
| Pendiente | `#f59e0b` | 4.69 / **2.00** | `#f5ebd9` · `#805103` 5.73 · `#bc7806` 3.35 | `#3c3934` / 6.70 / 6.81 | `#494031` · `#fbc689` 6.56 · `#f8ad4e` 7.74 |
| Confirmada | `#3b82f6` | 6.27 / 3.43 | `#dbe7f9` · `#1a4181` 7.90 · `#2b62bd` 5.44 | `#223555` / 5.54 / 3.98 | `#243b60` · `#8bb6fd` 5.49 · `#5a96f9` 5.01 |
| En sala | `#8b5cf6` (= festivo) | 6.82 / 3.95 | `#e6e1f9` · `#462c81` 8.51 · `#6945bd` 6.15 | `#2d3055` / 5.32 / 3.45 | `#343360` · `#b5a2fe` 5.32 · `#9a78fa` 4.48 |
| En atención | `#06b6d4` | 4.93 / **2.26** | `#d4eef5` · `#015e6e` 6.13 · `#038ba2` 3.75 | `#1b3d50` / 6.23 / 6.03 | `#19455a` · `#8dd4e6` 6.20 · `#51c1db` 6.99 |
| Completada | `#10b981` | 5.08 / **2.36** | `#d5eee9` · `#045f41` 6.32 · `#098d62` 3.90 | `#1c3d45` / 6.18 / 5.77 | `#1b4649` · `#8dd6b2` 6.14 · `#52c493` 6.74 |
| Cancelada | `#94a3b8` (= no laborable) | 5.16 / **2.39** | `#e7ebf1` · `#4b535f` 6.48 · `#707c8c` 3.94 | `#2f3a4d` / 6.37 / 5.71 | `#364154` · `#bec7d4` 6.01 · `#a3b0c2` 6.68 |
| No se presentó | `#ef4444` (= urgente) | 6.57 / 3.51 | `#f4dee1` · `#7d1f1f` 7.83 · `#b73232` 5.55 | `#3b2d3c` / 5.38 / 3.89 | `#482e3d` · `#fe978f` 5.78 · `#f66761` 4.90 |
| Por cobrar (texto) | `text-aviso` `#d97706` | **2.97** (tarjeta) | `text-aviso-texto` `#864702` 6.71 | 4.59 | `text-aviso-texto` `#ecaf80` 7.65 |
| Cobrada (texto) | `text-ok` `#059669` | **3.51** | `text-ok-texto` `#036e4c` 5.86 | **3.88** | `text-ok-texto` `#8dc5aa` 7.47 |
| Urgente | `ring-destructive` `#dc2626` | anillo 4.50 | igual, más el ícono del kit (COL-AG-012) | 3.03 | anillo con `var(--peligro-texto)` `#f6958a` 6.67 |
| Festivo (texto) | `#7c3aed` / `#8b5cf6` / ámbar | 4.33 sobre su tinte | `festivo-texto` (80 % + negro) ≥7 | **2.57** | `festivo-texto` (55 % + blanco) ≥6 |

Separar tonos (decisión de Carlos):
- «En sala» pasaría a índigo (`#6366f1`) para dejar el violeta al festivo, o el festivo pasaría a rosa;
- «Cancelada» tomaría un gris pizarra (`#64748b`) distinto del de no laborable (`--ck-muted` rayado).

Para el texto de los semánticos (por cobrar, cobrada, urgente y festivo), la Después usa los tokens `-texto` que ya existen en `tokens.css`.

Esqueleto de la propuesta, **solo con tokens del kit**:
```css
/* tokens-agenda.css */
:root { --estado-pendiente: #f59e0b; /* …uno por estado… */ }
@utility estado-cita {
  &[data-vis='pendiente'] { --k: var(--estado-pendiente); } /* … */
  --k-borde: color-mix(in oklab, var(--k) 82%, black);
  --k-tinta: color-mix(in oklab, var(--k) 62%, black);
  --k-fondo: color-mix(in srgb, var(--k) 14%, var(--ck-card));
  &:where([data-theme='dark'] *) {
    --k-borde: color-mix(in oklab, var(--k) 85%, white);
    --k-tinta: color-mix(in oklab, var(--k) 60%, white);
    --k-fondo: color-mix(in srgb, var(--k) 20%, var(--ck-card));
  }
}
```
Las utilidades `bg-k-suave`, `text-k-tinta` y `border-l-k` pasan a leer `--k-fondo`, `--k-tinta` y `--k-borde`. `gris-cita` se elimina.
