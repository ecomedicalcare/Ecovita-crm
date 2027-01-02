# Plan: terminar de pasar cada módulo a Tailwind y al kit (Carlos, 2-ene-2027)

> «Quiero que me ayudes a validar cuántos módulos falta por usar componentes de Tailwind.»
> «Crea el plan para que la otra cuenta también sepa.»

Estado: **propuesto** (2-ene-2027). Sigue a `docs/plan-tailwind-modulos.md` (rondas twm-*) y a las tandas T1–T6 del
28-dic (`docs/auditoria/informes/2026-12-28-css-viejo.md`), que pasaron casi todo a `@apply` **sin cambiar cómo se
ve nada**. Lo que queda es el trabajo módulo por módulo. Las reglas de `CLAUDE.md` (kit, espaciado, marca, Impecable,
antes y después a Carlos) mandan sobre este plan.

## 1. Medición del 2-ene-2027 (main `0d5bab66`)

- **803 declaraciones escritas a mano** (estilos 691, kit 99, otras 13). El 28-dic eran 754: subió con Panel TV y Eco.
- **3.495 medidas exactas entre corchetes** dentro de `@apply` (`gap-[.55rem]`, `[line-height:1.2]`): pasaron tal cual
  para no mover ni un píxel y hay que llevarlas a la escala.
- De **51 módulos**: **21 con CSS propio**, **17 solo con piezas hechas a mano** y **13 limpios**.

### 1a. Con CSS propio (hojas `estilos/tokens-<módulo>*.css`)

| Módulo | Clases propias | Reglas a mano | Corchetes | Controles sueltos |
|---|---|---|---|---|
| Médico-legales | 92 | 194 | 1.094 | 43 |
| Tareas | 34 | 162 | 350 | 13 |
| Agenda | 100 | 100 | 342 | 30 |
| Pacientes | 74 | 81 | 237 | 11 |
| Inicio y Panel TV (`tokens-dashboard`) | 15 | 42 | 41 | 4 |
| PACS | 35 | 24 | 146 | 52 |
| Configuración (+ Eco) | 12 | 8 (+25 de Eco) | 13 (+54) | 16 |
| Historia clínica | 8 | 8 | 14 | 5 |
| Notas | 2 | 9 | 31 | 5 |
| POS | 8 | 1 | 10 | 9 |
| Contabilidad, Tesorería, Contactos, Gasto Express (`tokens-finanzas`) | 1–3 | 6 | 9 | 0–6 |
| Documentos médicos, Inventario, Ventas, Médicos, Certificados, Apps, En vivo | 1–3 | 0–1 | 0–7 | 0–7 |

### 1b. Solo piezas hechas a mano (sin hoja propia)

`<button>`, `<input>`, `<table>` o `<select>` sueltos con Tailwind en vez de la pieza del kit (pestañas propias con
`role="tab"`, tarjetas-botón, tablas): Kit, Plantillas, Ítems, Login, Nómina, Ponchar, Empresas, Evaluación médica,
Reporte de salud, Reservar, Vademécum, Consultorio, Conversaciones, Mis honorarios, Perfil, Reportes y Usuarios
(1 a 18 por módulo). **La cuenta es aproximada:** incluye campos ocultos que deben quedarse (`username` oculto para el
gestor de contraseñas, la trampa anti-robots del formulario de solicitud, `input type="file"`).

### 1c. Limpios

Avisos, Ayuda, Base de datos, Certificación e-CF, Compras, Comunicación, Legal, Migración, Novedades, Papelera, Portal,
Seguros y Validar.

Aparte: `kit/`, `components/` y `marco/` tienen 106 reglas a mano y 1.098 corchetes (van en la ronda twc-kit).

## 2. Qué es «módulo terminado» en este plan

1. Su hoja `estilos/tokens-<módulo>*.css` borrada (o reducida a `@keyframes` y tokens de `@theme` que el kit no tenga).
2. Sus clases propias cambiadas por piezas del kit / `components/ecognia` o por utilidades Tailwind con tokens.
3. Sin corchetes: cada medida exacta se lleva a la escala 8/16/24 (`docs/reglas-espaciado.md`) o a un token.
4. Sin controles sueltos: botón `Boton`/`ck-btn`, campos del kit, tabla de Órdenes, `PestanasGoo`/`Alternar`.
5. Lo de la lista de cierre de `docs/plan-tailwind-modulos.md` §3 (responsive, claro y oscuro, Personalizar, funciones
   iguales, `css-tope` baja) y los agentes de su §5.

**Nada cambia a la vista sin el antes y después aprobado por Carlos.** Llevar corchetes a la escala sí mueve
píxeles: se junta en una lámina por módulo (1440 y 390 px, claro y oscuro).

## 3. Rondas (un chat y un PR por ronda, con fusión automática)

| # | Ronda | Qué entra |
|---|---|---|
| 1 | twc-legal-a/b/c | Médico-legales en 3 partes (lista y kiosco · pasos, firma y sello · hoja, papel y Quill) |
| 2 | twc-tareas | Tareas (semana, mes, año, efectos) |
| 3 | twc-agenda | Agenda (año, arrastre, cierre, piezas, Panel TV de la agenda) |
| 4 | twc-pacientes | Pacientes (ficha, carnet, formulario, lector, tarjetas) |
| 5 | twc-inicio | Inicio, Panel TV y En vivo (`tokens-dashboard`) |
| 6 | twc-pacs | PACS (collage, hoja, informe, plantillas) y sus 52 controles sueltos |
| 7 | twc-medianos | Configuración y Eco, Historia, Notas, POS, finanzas |
| 8 | twc-piezas | Los 17 módulos de §1b y los chicos de §1a: cambiar controles sueltos por piezas del kit |
| 9 | twc-kit | `kit/`, `components/` y `marco/`: reglas a mano y corchetes que queden |

Médico-legales va primero porque tiene un tercio de todo lo que falta. El orden puede cambiar si Carlos trabaja un
módulo por otro motivo: por la regla de `CLAUDE.md`, esa ronda ya sale en Tailwind.

## 4. Herramientas y trampas (ya probadas el 28-dic)

- **Medir:** `node tools/auditoria/css-viejo-medir.mjs` (reglas a mano, corchetes y módulos que usan CSS propio).
- **Pasar una hoja a `@apply` sin cambiar nada:** `node tools/auditoria/css-a-tailwind.mjs hoja.css --escribir`.
- **Comparar antes y después:** `tools/auditoria/css-comparar.cjs --guardar a.json ruta1 ruta2 …` con cada versión
  servida en :5173, luego `TOL=1 node tools/auditoria/css-comparar.cjs --comparar a.json b.json`. `"kit#Pestaña"` abre
  esa pestaña. Lo que se mueve con la hora (línea de «ahora», «hace X min») no cuenta.
- La letra base es 14 px: un rem viejo que no cae en la escala .25 se queda exacto hasta la lámina de Carlos.
- `leading-*`, `tracking-*` y `font-*` fijan variables que leen los `text-*`: en reglas globales van como
  `[line-height:x]`. `items-start` es `flex-start`, no `start`.
- Tamaños de letra nuevos se registran en `lib/utils.ts` (si no, tailwind-merge los borra). Degradados con `/srgb`.
- Las e2e usan nombres `ck-*` (por ejemplo `.ck-pulsod__big`): revisar `e2e/` antes de borrar una clase.
- No tocar el efecto líquido (`kit/goo/`).

## 5. Cómo empezar cada ronda (mensaje para el chat nuevo)

> Empezar twc-<clave> según `docs/plan-tailwind-cierre.md`. Mide con `css-viejo-medir`, pasa el módulo a piezas del kit y
> Tailwind, y muéstrame el antes y después de lo que cambie a la vista antes de cerrarlo.

Antes de empezar, anotar la ronda en «En curso» de `docs/traspaso.md` para que las dos cuentas no tomen la misma.

## 6. Seguimiento

| Ronda | Estado | Reglas a mano | Corchetes | PR |
|---|---|---|---|---|
| Medición | ✅ 2-ene-2027 | 803 | 3.495 | — |
