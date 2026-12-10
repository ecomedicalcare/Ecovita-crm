# Flujo de migración del CRM (PHP → React + Next.js)

> **Desde el 7-dic-2026 (Carlos): Ecognia no se relaciona con el CRM PHP.** Todo lo de este documento que pide leer,
> comparar o igualar el PHP (paridad, «igual al CRM», `MAPA-CRM.md`, `git pull` de carcopilator) ya no aplica. Lo que
> falte se diseña desde cero, se aprueba con Carlos y se construye con el kit. Siguen vigentes las reglas del kit, del
> diseño, del responsive, de la seguridad y de las capturas.

Objetivo: **el mismo sistema en lo que hace, reestructurado con la tecnología nueva** (React + Next.js, el kit de
Ecognia), ordenado para que cualquier desarrollador pueda darle soporte. Este documento es la regla para todas las rondas.

## 1 · Qué significa migrar (regla de Carlos, desde la marca Ecognia)

**Se preservan todas las funciones; el estilo y el orden de cada acción se pueden rehacer.** Cada módulo se
reestructura: no se copia la pantalla del PHP, se diseña de nuevo con el kit, pero no puede faltar nada de lo que hace.

| Se preserva siempre (no puede faltar nada) | Se puede rehacer (mejor) |
|---|---|
| **Cada función:** cada acción, botón, filtro, validación, cálculo, PDF, correo, aviso, permiso, atajo y regla de negocio | **El estilo:** la pantalla se diseña con el kit de Ecognia (no se copian el CSS ni las variantes visuales del PHP) |
| **Los datos:** misma base MySQL, mismas tablas y columnas, mismos resultados | **El orden y el flujo de cada acción:** dónde está cada botón, en qué pestaña, en qué paso de un asistente, cómo se agrupan los campos, si algo va en un modal o en un panel |
| **Los permisos** `puede_*` del PHP en cada pantalla y en cada endpoint | **Los textos de la interfaz**, si quedan más claros (sin cambiar lo que significan) |
| **Los formatos de salida** que otros usan: PDF, correos, archivos para la DGII o el banco, enlaces públicos | Cómo está hecho por dentro: capas pequeñas, componentes y *hooks* de React, Sequelize con tipos |

**No se copia código ni pantalla línea por línea.** Se migra el **comportamiento**: cada función del PHP queda en la
lista de paridad de la ficha (sección 5) y se marca cuando la versión nueva la hace, aunque sea en otro lugar o con otro
orden. Si una función se mueve (otra pestaña, otro menú), la ficha dice dónde quedó. Si algo se decide quitar, solo con
el OK de Carlos y anotado en «Diferencias aceptadas».

## 1b · Diseño unificado: un solo kit para todo el CRM (regla de Carlos)

- **Cada pieza visual se ve y se comporta igual en todos los módulos:** pestañas, botones, tarjetas, contenedores
  (misma profundidad: borde, sombra, vidrio), tablas, filtros, modales, paneles, avisos. **Lo único que cambia por módulo
  es el color de acento** (`--ck-acc` del módulo y `--tc` de cada pestaña), igual que hace el CRM.
- **Lo que se preserva es el comportamiento, no las variantes visuales.** Si un módulo del CRM PHP tiene una versión
  distinta de una pieza común, **no se copia**: se usa la pieza del kit con el color del módulo. Ejemplo: las pestañas de
  vista de la Agenda (Día/Semana/Mes…, pastilla clara con rayita y contenedor transparente) pasan al estilo común de las
  pestañas de Configuraciones (pestañas líquidas `PestanasGoo`: contenedor con profundidad y pastilla sólida del color).
- **Una sola pieza por tipo** en `apps/web/src/kit/`. No se crean variantes por módulo; si falta algo, se agrega al kit.
- En cada ronda, la ficha del módulo anota **qué se normalizó** («Diseño normalizado al kit») para que quede registro.

## 1c · No se replican los errores: se optimiza (regla de Carlos)

- **Migrar no es copiar defectos.** Si el módulo del PHP tiene un error (un dato que se muestra y no se guarda, un código
  que se puede repetir, una consulta lenta, un permiso que falta, algo que no se ve en celular), **la versión nueva lo
  corrige y lo mejora**. La función se preserva; el error no.
- Cada corrección queda anotada en la ficha del módulo («Diferencias aceptadas» o «Corregido respecto al CRM») para que se
  sepa por qué la versión nueva hace algo distinto.

## 1d · Estética del kit en cada módulo (regla de Carlos)

- **Secciones separadas, no cajas dentro de cajas.** Cada pantalla se arma por capas: filtros (una barra limpia) →
  pestañas → contenido. El contenido de una pestaña no va metido en otra tarjeta: una cabecera plana y, debajo, las
  tarjetas que hagan falta (un solo nivel de contenedores). Ejemplo: el editor de permisos de Usuarios.
- **Pestañas:** `PestanasGoo` (efecto líquido) para navegar entre secciones de una página o de un editor (3 o más). **Con 2 o
  3 opciones dentro de una tarjeta o un modal** (Buscar / Crear, 12 semanas / 6 meses / 12 meses) se usa `Alternar`: una
  pastilla compacta del tamaño de sus opciones, nunca una barra a lo ancho con contenedor.
- **Scroll sutil y elegante en todo lo que se desplace:** sin barra nativa gruesa (`.scroll-sutil` / pista de scroll del
  kit, bordes que se desvanecen), alturas contenidas, nada que dependa del mouse en táctil.
- **Las piezas se adaptan al módulo** (su color de acento), pero son siempre las del kit `apps/web/src/kit/`.
- **Pestañas centradas como la Agenda (regla de Carlos, 18-nov-2026):** en `PestanasGoo` cada pestaña reparte el ancho
  y su texto va centrado, en todas las resoluciones. Lo hace el kit (`09-listas.css`): ningún módulo lo cambia.
- **Nada pegado (regla de Carlos):** pulso → pestañas → filtros → lista siempre con el mismo aire. La raíz `.ck-page` y
  cualquier grupo «filtros + lista» llevan `ck-apilado` (y el CSS del módulo no les pone márgenes propios).
- **Una sola tabla: la de Órdenes y referimientos (regla de Carlos):** toda lista usa `.ck-lista` + `.ck-filas`
  (filas-tarjeta con franja de color, títulos alineados con su columna, columna **«Acciones»** con su título a la derecha
  y tarjetas cuando no cabe en su ancho). Cada módulo solo define sus columnas (`--cols`).
- **Paginación fija:** siempre el componente `Paginacion` del kit, dentro de la tarjeta de la lista (`.ck-lista`).
- **Filtros:** búsqueda + atajos de un toque + «Más filtros» desplegable, y lo aplicado a la vista como fichas que se
  quitan con un toque (ejemplo: Evaluación médica). Las listas largas de opciones (categorías) van en carrusel con flechas
  dentro de la misma tarjeta de filtros (ejemplo: Vademécum), nunca en una fila suelta sin forma de llegar a las demás.
- **Textos alineados (regla de Carlos):** en cada fila de campos, las etiquetas van en la misma línea y los valores a la
  misma altura, aunque un campo lleve un selector (kg/lbs, cm/ft) o un valor calculado (IMC). Se revisa en la ronda.

## 1g · Auto responsive en cada componente (regla de Carlos, 19-nov-2026)

Todo módulo (migrado o nuevo) se ve y se usa bien en **240, 280, 320, 375, 768, 1024 y 1440 px**, claro y oscuro, sin ancho de más
(240 y 280: equipos ultra pequeños, pedido de Carlos del 20-nov-2026).
La base está en el kit (`kit/estilos/10-responsive.css`, `09-listas.css`); el módulo solo agrega lo propio. Criterios:

1. **Tipografía fluida:** títulos y cifras grandes con `clamp()`; nada de tamaños fijos que en celular se corten.
2. **Encabezado:** en angosto el botón principal va solo y a lo ancho; los secundarios (y «⋮») juntos arriba.
   Nunca un botón suelto en una fila.
3. **Cuadrículas que se reparten solas:** `repeat(auto-fit, minmax(min(100%, X), 1fr))` (o `.ck-cifras`), no
   `repeat(4, …)` fijo. Las tarjetas de cifras quedan 4 → 2 → 1 según el espacio.
4. **Barras de herramientas:** se miden a sí mismas (container query); en angosto cada grupo en su fila, con **línea
   divisoria horizontal** entre grupos (y entre el buscador y los botones) y los botones en una cuadrícula pareja.
5. **Listas:** la pieza `.ck-filas` pasa sola a tarjetas cuando su contenedor mide menos de 56 rem; las columnas con
   mínimos chicos (`minmax(0, …)`), acciones con ancho fijo.
6. **Textos largos:** se parten (`overflow-wrap`) o se cortan con «…»; nunca empujan su caja. Etiquetas en una línea.
7. **Toques:** objetivos de 40 px en táctil; nada que dependa del mouse (`:hover` solo en `@media (hover: hover)`).
8. **Menos de 300 px:** una sola capa del kit (`10-responsive.css`) baja la base tipográfica (todo lo que está en `rem` se
   achica en proporción), compacta márgenes, pasa franjas de cifras y cuadrículas a una columna, limita campos a su caja,
   parte códigos y textos largos y deja la barra superior sin reloj ni clima. Los módulos usan `rem` y las piezas del kit
   para heredarla sin repetir nada.
9. **Se comprueba** antes de cerrar la ronda: `node tools/qa-responsive.cjs <url> <usuario> <clave> <rutas…>` debe
   decir «Todo se ajusta», y se miran capturas en celular, tablet y escritorio.
10. **Sin saltos** (Carlos, 21-nov-2026): tocar un filtro, una pestaña, un interruptor o «Por paciente | Por estudio» no mueve la
   página. Los filtros viven en la URL, pero el marco solo pone la altura al cambiar de pantalla (`marco/Marco.tsx`) y sostiene
   la altura si la lista queda más corta (`sostenerAltura` de `marco/transicion.ts`). Con datos que se conservan mientras
   carga (`mantener`), cada tabla solo recibe datos de su tipo. Se comprueba con `node tools/qa-saltos.cjs <url> <usuario> <clave> <rutas…>`.

## 1h · Cada módulo cumple con las piezas del kit (regla de Carlos, 19-nov-2026)

El módulo demostración (`/kit`) es la referencia: pestañas, botones, listas, paginación, modales, scroll, estados
vacío/carga, íconos, acento y claro/oscuro. `npm run auditar-kit` revisa cada módulo contra esas piezas y escribe
`docs/auditoria-kit.md` (✓ cumple · ⚠ revisar · ✗ no cumple). **Antes de cerrar un módulo, nuevo o rehecho, su fila no
puede tener ✗**; los ⚠ se miran a ojo y se corrigen o se anota por qué no aplican. Criterios, en corto:

1. **Pestañas:** `PestanasGoo` (3+ secciones) o `Alternar` (2–3 opciones); nunca pestañas propias.
2. **Botones:** `Boton` / `BotonIcono` / `ck-btn`; los `<button>` sueltos solo para piezas propias (chips, celdas).
3. **Listas:** `.ck-lista` + `.ck-filas` con «Acciones»; nada de la tabla vieja `.ck-table` (los impresos no cuentan).
4. **Paginación:** la del kit (`Paginacion`), dentro de la lista.
5. **Diálogos:** `Modal`, `confirmar` y `toast`; nunca `alert`, `confirm` ni `prompt` del navegador.
6. **Página:** `ck-apilado` (secciones separadas); **scroll** sutil (sin barra nativa).
7. **Estados:** vacío y carga del kit (`Vacio`, `eco-esqueleto`, `FilaVacia`…); **íconos** con `Icono`.
8. **Color y tema:** acento con `var(--ck-acc)` / `usePaleta`, colores fijos solo semánticos; claro y oscuro.

## 1e · Lo ya migrado se vuelve a adaptar (regla de Carlos)

Los módulos migrados antes de que existan los nuevos (**Usuarios, Pacientes, Agenda**, y los que sigan) **se revisan y
adaptan** cuando se construyan Facturación, Ventas, Fiscal/e-CF, Tesorería, Caja chica, Contabilidad, Nómina, Reportes y el
resto del plan (`docs/plan-modulos-nuevos.md`): sus enlaces al CRM viejo pasan a las pantallas nuevas, sus datos se
conectan (saldo del paciente con Facturación, citas con cobro, permisos nuevos en el editor de Usuarios…) y su diseño se
pone al día con lo último del kit. Cada módulo nuevo anota en su ficha qué módulos ya migrados tocó.

## 1f · Todo se adapta a «Personalizar» (regla de Carlos)

Las opciones de Personalizar (paleta de color, vidrio, densidad, contenedor fluido/encajado, tema claro/oscuro, movimiento)
valen para **todo el CRM**, no solo para el marco. Cada módulo que se migre:

- **Color:** el acento del módulo sale de la paleta elegida: `var(--ck-acc)` / `var(--ck-acc2)` en CSS y `usePaleta()` del
  kit en JS (gráficas Chart.js, lienzos). Nada de un color fijo de módulo (`#0d9488`, `#4338ca`…) ni `acento` fijo en
  `Modal`/página. Solo quedan fijos los colores **semánticos**: estado (ok, aviso, error), sexo (azul/rosado), roles, áreas
  y el color propio de cada pestaña de sección.
- **Vidrio:** los contenedores usan `ck-card` (ya tiene vidrio) o la utilidad `.ck-vidrio`. Si un módulo necesita un
  contenedor propio, se añade a la lista de `kit/estilos/ecovita/personalizar.css` para que respete «Vidrio» encendido/apagado.
- **Densidad:** espacios de secciones, tablas y paneles con `var(--ck-dens)` (compacta .78 · cómoda 1 · amplia 1.2).
- **Contenedor:** el contenido vive dentro de `.ck-page`, así «Encajado» lo limita a 1320 px sin tocar el módulo.
- **Barras fijas de guardar:** con la pieza `.ck-barra-fija` del kit (centrada; deja libre la esquina inferior derecha para
  «volver arriba» y el botón de Eco). Nada de `position: fixed` propio en el módulo.
- **Claro/oscuro:** en oscuro las paletas usan acentos claros; texto blanco solo sobre fondos oscurecidos (el kit ya lo hace
  en `ck-btn--primary`).
- **Paleta del CRM antiguo:** el verde azulado con el que se migraron los módulos es la paleta **«Clínica»** en Personalizar.
- Se prueba al menos con dos paletas, vidrio encendido/apagado, densidad compacta/amplia y encajado.

## 1i · Gráficas 2D con su vista 3D y burbuja de estado (regla de Carlos, 28-nov-2026)
- Toda gráfica de **barras** (verticales, horizontales o apiladas) y todo **mapa de calor** o cuadrícula lleva dentro
  de su tarjeta un `Alternar` **2D · 3D**. Arranca en 2D y recuerda la elección de cada usuario.
- **No aplica** a líneas, donas, áreas polares ni tortas: un 3D deforma las proporciones.
- **Burbuja de estado** (`BurbujaEstado`) — mini ventana emergente (Carlos, 28-nov-2026, dash-8):
  - la barra o celda **mayor** queda marcada y su burbuja lleva el chip «Pico»;
  - sale al tocar, al pasar o con el foco; flota sobre la página junto a la barra (arriba, o abajo si no cabe), nunca
    se mete dentro de la tarjeta ni la empuja;
  - una sola abierta a la vez; se cierra al tocar fuera, con Esc, con la × o al sacar el mouse de la gráfica;
  - lleva la etiqueta, el valor, la comparación (× promedio o % contra el período anterior), el desglose opcional y
    «Ver detalle».
- Teclado (flechas, Enter, Esc), tabla equivalente para lectores de pantalla, nada que dependa del mouse y sin
  movimiento con «reducir movimiento».
- El 3D es SVG isométrico del kit (`Grafica3D`, `MapaCalor`), cargado solo al elegirlo. `npm run auditar-kit` marca ✗ una
  gráfica de barras o de calor sin 3D o sin burbuja.
- **Piezas (dash-1, en `apps/web/src/kit/graficas/`, demostración en `/kit` › «Gráficas 2D · 3D»):**
  - `TarjetaGrafica` (tarjeta con `ConmutadorVista` 2D · 3D y Girar; recuerda la vista con `useVista3D(clave)`, la clave
    lleva el id del usuario);
  - `BarrasEstado` (barras con fantasma del período anterior, promedio, meta, días con nota, «Repetir el período»);
  - `MapaCalor` (filas × columnas; en 3D la altura también dice el valor);
  - `BurbujaEstado` (se usa sola donde haga falta);
  - `Grafica` (Chart.js) para líneas y donas: se importa de `@/kit/graficas/Grafica`, nunca del índice.
  El 3D (`Barras3D`, `Calor3D`) se carga solo al elegirlo y pesa menos de 1 KB gzip cada uno. Estilos en
  `kit/estilos/20-graficas.css`.
- Detalle y fases en `docs/plan-dashboard.md` §2.

## 2 · Reglas para que sea mantenible

1. **Máximo 300 líneas por archivo** (TypeScript, TSX y CSS). Lo revisa `npm run limite-lineas` y el PR queda en rojo si
   se pasa. Un archivo grande se divide por responsabilidad, no por tamaño:
   - una pantalla grande → una carpeta con sus partes (`Tabla`, `Filtros`, `FormularioPaciente`, `PanelDetalle`…);
   - lógica de estado → un *hook* (`usePacientes.ts`);
   - un módulo con secciones (Configuración, PACS, Agenda) → **una subcarpeta por sección**, cada una con su pantalla,
     su API y su servicio. Ejemplo: `configuracion/correo/`, `configuracion/whatsapp/`, `configuracion/permisos/`.
2. **Un módulo = una carpeta**, con el mismo nombre (clave) que en `MAPA-CRM.md` del CRM PHP.
3. **Nombres en español**, iguales a los del CRM (pacientes, citas, médicos…), para que se encuentren fácil.
4. **Nada de estilos sueltos:** toda pantalla usa el kit visual (`apps/web/src/kit/`). Si falta una pieza, se agrega al
   kit primero y luego se usa.
   Ningún `ck-btn` lleva `type="submit"` (convención del CRM) y los campos de correo, teléfono y texto con límite usan
   `<Campo>` / `<CampoArea>` (validación al salir y contador; ui-2). Detalle en `docs/modulos/kit.md`.
5. **Permisos iguales al PHP:** cada endpoint lleva `conAuth('puede_…')` con el mismo permiso que revisa el PHP, y cada
   ruta de la web su `permiso` en el registro.
6. **Tipos compartidos:** lo que viaja entre web y API (datos y validaciones Zod) vive en `packages/shared`, una vez.
7. **Comentarios que expliquen el porqué**, y en cada archivo de entrada qué archivo PHP reemplaza.

## 2b · Fluidez: ningún módulo vuelve a cargar desde cero (regla de Carlos)
- Los datos se piden con `useConsulta(clave, pedir)` de `apps/web/src/lib/consulta.ts`, no con `useEffect` + `api()`
  sueltos: lo ya visto aparece al instante y se actualiza por detrás. La clave es la URL de la API.
- Después de crear, editar o borrar: `invalidar('/api/<módulo>')`.
- Filtros, búsqueda, página y orden de las listas: `useVista('<clave>', inicial)`, para encontrarlos igual al volver.
- Cada módulo declara en `modulos/registro.ts` qué precargar (`datos`) cuando el cursor pasa por su enlace.
- El esqueleto solo aparece si todavía no hay nada guardado que mostrar.
- **Navegación SPA (Carlos, 19-nov-2026):** los enlaces internos se navegan con React Router dentro de una View
  Transition (`marco/transicion.ts`): la página se funde en 180 ms, el menú y el header quedan quietos y, sin soporte o
  con movimiento reducido, se navega igual sin efecto. Cada pantalla vuelve a la altura de scroll donde se dejó. Todas
  las pantallas se descargan en segundo plano al entrar (`precargarModulos`) y los datos se precargan al pasar el cursor,
  enfocar o tocar un enlace (`marco/precarga.ts`). No se arma otro sistema de rutas: permisos y `RequireAuth` siguen igual.
  Un enlace que no deba pasar por la transición lleva `data-sin-transicion`. Memoización solo donde se mida que aporta.

## 3 · Estructura de un módulo

La estructura vigente, con ejemplos y la plantilla de un módulo nuevo, está en la skill
`.claude/skills/ecognia-arquitectura` (se usa siempre; Carlos, 8-dic-2026). Resumen:

```
packages/shared/src/<modulo>.ts            tipos y esquemas Zod (lo que viaja entre web y API)

apps/api/src/modulos/<modulo>/leer.ts      lecturas con sel/uno de lib/pg.ts (escribir.ts, comun.ts…)
sql/pg/NNN-<tema>.sql                      tablas o cambios, solo con una migración nueva
apps/api/src/app/api/<modulo>/[accion]/route.ts  endpoints delgados: permiso conAuth, despacho y json()

apps/web/src/modulos/<modulo>/
  Pagina<Modulo>.tsx                       la pantalla (equivale a <modulo>.php)
  api.ts                                   llamadas a la API del módulo
  use<Algo>.ts                             estado y lógica de la pantalla (equivale a assets/js/<modulo>.js)
  componentes/…                            partes de la pantalla
apps/web/src/modulos/registro.ts           UNA entrada por módulo migrado: clave y ruta del CRM, permiso y pantalla
                                           (el menú sale del catálogo del CRM: apps/web/src/marco/catalogo.ts)

docs/modulos/<modulo>.md                   ficha del módulo: qué se migró y su lista de paridad
```

El piloto `pacientes` ya sigue esta estructura.

## 4 · Orden de las fases

| Fase | Qué | Por qué en este orden |
|---|---|---|
| **0 · Kit visual** | Pasar a React el diseño del CRM: `CK.Goo` (pestañas liquid), `ck-btn`, `ck-switch`, toasts, confirmar, modal/panel, menú ⋯, scroll sutil, iconos, estados vacíos, el *shell* (barra lateral, encabezado) y los tokens de color claro/oscuro | Todas las pantallas lo usan: hacerlo una vez evita 31 diseños distintos |
| **1 · Acceso** | Login completo (2FA, Google, recuperar y cambiar contraseña), Mi perfil, Usuarios y permisos | Sin esto, el personal no puede usar el sistema nuevo |
| **2 · Clínico base** | Pacientes (completo), Médicos, Historia clínica | El resto de módulos clínicos depende de pacientes y médicos |
| **3 · Agenda** | Agenda, Tareas, recordatorios | El más grande y el más usado; con las bases ya listas |
| **4 · Clínico** | Evaluación médica, Notas de evolución, Certificados, Indicaciones, Vademécum, Docs. médico-legales, Reporte de salud, Empresas | Comparten PDF, firmas y estudios |
| **5 · PACS** | Imágenes médicas, visor, informes con IA | Módulo especializado |
| **6 · Finanzas** | Facturación, Ítems, Inventario, Panel financiero, Contabilidad, Gasto Express, Reportes | Dependen de citas e ítems |
| **7 · Administración** | Configuración (una subcarpeta por sección), Papelera, Ver logs, Dashboard, Ayuda, Privacidad | Tocan todos los módulos: van cuando ya existen |
| **8 · Eco (IA + Guía)** | Asistente, guía y chequeos | Lee datos de casi todos los módulos (ver sección 7) |
| **9 · Cierre** | Crons, apagar el PHP módulo por módulo | Solo cuando cada módulo pasó su paridad |

El avance de cada módulo está en [`docs/modulos/README.md`](modulos/README.md).

## 5 · Ciclo de una ronda (un módulo o una sección)

1. **Inventario.** Leer su sección en `MAPA-CRM.md` y su código PHP y JS. Crear `docs/modulos/<modulo>.md` desde la
   [plantilla](modulos/_plantilla.md), con **la lista de paridad**: cada pantalla, pestaña, botón, acción del
   `*-actions.php`, validación, PDF, correo/WhatsApp y permiso.
2. **Rama** `modulo/<modulo>` (o `modulo/<modulo>-<seccion>`) desde `main`.
3. **Tipos** en `packages/shared` → **API** (modelos, servicio, rutas con permiso) → **pantalla** con el kit.
4. **Pruebas:** la lista de paridad, punto por punto, contra el CRM PHP con los mismos datos (los dos usan la misma base).
   Capturas de celular, tablet y escritorio, en claro y oscuro.
   **Revisión impecable:** `critique` + `audit` + `polish` de la skill Impeccable sobre las pantallas del módulo
   ([docs/revision-impecable.md](revision-impecable.md)); lo hallado se corrige con el kit y se anota en la ficha.
5. **Verificar en local:** `npm run verificar` (300 líneas, tipos, secretos y compilación).
6. **PR hacia `main`** con la plantilla de PR llena. La revisión automática debe quedar en verde.
7. **Fusionar** → GitHub despliega solo a `medicrm.ecomedicc.do`.
8. **Validación de Carlos** en el sitio, comparando con el CRM PHP. Si algo difiere, se corrige en otra ronda.
9. **Marcar** el módulo como migrado en `docs/modulos/README.md`.

## 6 · Ramas y despliegue

- `main` = lo publicado en `medicrm.ecomedicc.do`. Nunca se trabaja directo en `main`.
- Cada ronda en su rama y su PR. La revisión "Calidad" corre en cada PR; el despliegue corre al fusionar a `main`.
- El CRM PHP está congelado desde el 7-dic-2026: no hay más rondas en `carcopilator`. Lo que falte se construye desde cero
  en Ecognia.

## 7 · Eco IA (asistente autónomo — al final de todo)

Plan completo en **`docs/plan-asistente-ia.md`** (pedido de Carlos: lo más importante, se hace cuando todos los módulos estén
migrados). Lo de abajo es la base que ya regía:

Eco (45 archivos en `includes/eco/` y relacionados) se migra en la fase 8, cuando ya existen los módulos de los que lee
datos. Mismo comportamiento: el asistente, la guía y los chequeos del sistema. Los proveedores de IA (Claude y Gemini,
como hoy) se llaman **solo desde la API**, con las claves en `.env.production`, nunca en la web. Cada fuente de datos de
Eco (`datos-agenda.php`, `datos-pacs.php`…) pasa a ser una función del servicio del módulo correspondiente, en lugar
de consultas propias.

## 0 · CONDICIÓN OBLIGATORIA: no se avanza al próximo módulo hasta terminar el actual (regla de Carlos)

El objetivo es **usar Ecognia y dejar de usar el CRM PHP**: nada puede quedarse atrás. Antes de empezar otro módulo, el
actual debe estar migrado **en todos sus aspectos**, sin cabos sueltos:
- Cada pantalla, pestaña, botón, menú, atajo de teclado, emergente, impresión, PDF, recibo, exportación (PDF, CSV, ZIP),
  correo / WhatsApp / SMS, tarea programada y validación del PHP/JS tiene su equivalente funcionando en Ecognia.
- Los impresos (recibos, cierres, tickets, PDF) se ven **igual** que en el CRM: misma distribución, negritas, viñetas,
  orden de los datos, tamaños de papel configurados (ticket 58/80 mm, carta…) y vista previa que respeta ese tamaño.
- Ningún botón queda como «abre el CRM actual» ni «pendiente»: si existía en el PHP, se migra en este módulo.
- Se revisa el PHP de punta a punta (PHP, JS, CSS, includes) con su sección de `MAPA-CRM.md` antes de cerrar.
Solo cuando esa revisión no deja nada pendiente se pasa al siguiente módulo. Si Carlos encuentra algo faltante en un
módulo ya cerrado, se completa antes de seguir.

## 7b · Seguridad de cada módulo (auditoría, noviembre 2026)
Antes de cerrar un módulo se cumple la **lista de seguridad** de [`seguridad.md`](seguridad.md): permiso por ruta y por
acción en la API, exportaciones en la bitácora, sin JavaScript en línea en el HTML generado (la CSP lo bloquea), archivos
clínicos y firmas nunca por URL pública, HTML de usuarios saneado. `npm run revisar-rutas` (dentro de `verificar`) falla
si una ruta nueva no tiene `conAuth`.

## 8 · Qué hace que un módulo esté "migrado"

- [ ] Toda la lista de paridad marcada y probada contra el PHP (§0: nada pendiente, ni impresos, ni exportaciones, ni botones).
- [ ] Mismos permisos.
- [ ] Lista de seguridad de `docs/seguridad.md` cumplida.
- [ ] Mismo diseño con el kit, en celular, tablet y escritorio, claro y oscuro.
- [ ] Lista de marca de `docs/marca-ecognia.md` §10 cumplida.
- [ ] Revisión impecable hecha (skill Impeccable) y anotada en la ficha.
- [ ] Ningún archivo pasa de 300 líneas; revisión "Calidad" en verde.
- [ ] Ficha `docs/modulos/<modulo>.md` completa.
- [ ] Validado por Carlos en `medicrm.ecomedicc.do`.
