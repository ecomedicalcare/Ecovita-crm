# Plan · Vista aplicaciones (Ecognia en el celular como una app)

Pedido de Carlos (12-dic-2026, con capturas de un CRM de referencia en el celular). En el celular, Ecognia debe sentirse
como una app:
- el encabezado dice de quién es el CRM;
- el botón **+** solo crea cosas;
- una pestaña **Apps** muestra todos los módulos como íconos.

Va con el kit, `reglas-espaciado.md`, `marca-ecognia.md` y `sistema-ecognia.md`. Se toma el patrón, no el diseño de la
referencia. **Estado: aprobado por Carlos (12-dic, «aprobado todo procede»).**

Este plan es la parte del **celular**. La vista de aplicaciones de escritorio y tablet ya tiene su plan del 7-dic,
`plan-vista-aplicaciones.md` (apps-1…5). Este pedido responde su decisión 1: la vista de aplicaciones **también llega al
celular**, como la pestaña «Apps». Las dos usan las mismas piezas (`marco/apps/`) y el mismo menú.

## 1. Lo que falla hoy en el celular (captura de 390 px, 12-dic)

| # | Hoy | Problema |
|---|---|---|
| F1 | El encabezado solo dice el nombre de la página («Inicio»), con la campana, Personalizar y el avatar | No se ve Ecognia ni la clínica: al abrir no se sabe de quién es el CRM |
| F2 | «Más» abre el menú lateral completo de escritorio (lista larga con secciones y submenús) | Es el menú de escritorio metido en el celular: largo, lento de recorrer, nada de app |
| F3 | No hay un botón para crear; el botón central es «Inicio» | Para hacer una factura, evaluación o informe hay que entrar al módulo y buscar el botón |
| F4 | «Inicio» se repite: en el encabezado y en el título «Buenos días…» | Doble título, pierde alto útil |
| F5 | Personalizar (paleta) ocupa un lugar fijo en el encabezado | Es una opción de cuenta, no de uso diario |
| F6 | Pestañas como «Ver como» se cortan y necesitan flechas | Revisar con `auditor-responsive` en app-0 |

## 2. Cómo queda

```
┌──────────────────────────────────────┐
│ E  Inicio                  🔍  🔔  (PA) │  ← app-1: encabezado de 56 px
├──────────────────────────────────────┤
│  contenido de la página              │
│                                      │
├──────────────────────────────────────┤
│ Inicio  Agenda  ( + )  Pacientes Apps│  ← app-2: barra inferior
└──────────────────────────────────────┘
```

### app-1 · Encabezado compacto (56 px, fijo arriba) — aprobado 12-dic
- **En las 4 pestañas de la barra (Inicio, Agenda, Pacientes, Apps):** la «E» de Ecognia sola, en su color y sin
  contenedor (`MARCA.letra` / `letraOscuro`, 32 px, la misma del login y del menú lateral) y el **título de la sección**.
- **En lo que se abre desde ellas (un módulo, un paciente, una factura):** flecha **Atrás**, el **ícono del módulo** con
  su degradado y su color (el mismo de Apps, 32 px) y el **título**. El título grande de la página se oculta en el
  celular (resuelve F4).
- **El nombre de la clínica no va en el encabezado.** Sale una vez en el saludo del Inicio («Centro Médico Ejemplo ·
  viernes 12…») y en el menú del avatar, donde se cambia de empresa o sucursal. L3 deja de aplicar en el celular.
- **Derecha:** Buscar (Ctrl+K hecho hoja), Notificaciones y avatar. Personalizar, el tema y «Cerrar sesión» pasan al
  menú del avatar (resuelve F5).
- Vidrio del kit, zona segura del iPhone (`pt-zona-segura`), claro y oscuro.

### app-2 · Barra inferior de 5
**Inicio · Agenda · [ + ] · Pacientes · Apps**
- Se queda la isla flotante con joroba que Carlos aprobó el 6-dic. En el centro, **+** en lugar de Inicio.
- **Igual para todos (A1, Carlos 12-dic).**
- Una pestaña sin permiso no sale (Agenda o Pacientes); su lugar lo toma Apps y la barra queda de 4.

### app-3 · Botón «+» = hoja «Crear» (solo acciones de crear)
Hoja desde abajo (pieza `Modal` del kit: hoja en el celular, ventana en escritorio), con título «Crear» y la X:
- **Arriba, 4 tarjetas grandes:** las 4 más usadas por ese usuario (al empezar, las del perfil).
- **Debajo, por grupo y en lista con flecha**, solo lo que su permiso deja:
  - **Clínica:** Nueva cita, Nuevo paciente, Nueva evaluación médica, Nueva nota de evolución, Nueva receta o
    indicación, Nuevo certificado, Nuevo documento médico-legal, Nuevo informe (PACS).
  - **Finanzas:** Nueva factura, Nueva cotización, Nuevo gasto (Gasto Express), Nueva compra, Nuevo ítem.
  - **Otros:** Nueva tarea, Nuevo contacto, Nueva empresa.
- Cada acción abre el formulario que ya existe:
  - rutas: `/pacientes/nuevo`, `/evaluacion_medica/nueva`, `/notas-evolucion/nueva`, `/pacs/nuevo`, `/ventas/nueva`,
    `/item/nuevo`;
  - modal de cita: `nuevaCita.ts`;
  - las que no tengan ruta propia reciben una (`?nuevo=1`) en esa ronda.
- Una lista única, `marco/crear.ts` (clave, texto, ícono, permiso, ruta o acción), alimenta la hoja, el buscador
  (Ctrl+K «Nueva…») y, en escritorio, un botón **+ Crear** en el encabezado. Así es una sola fuente.

### app-4 · Pestaña «Apps» (la vista aplicaciones)
Página `/apps` (en el celular reemplaza «Más»):
1. **Buscador** arriba, que filtra las apps al escribir.
2. **Recientes:** fichas con los últimos 3 a 5 módulos (ya se guardan para el Ctrl+K).
3. **Favoritos:** los fijados (`useFavoritos`), si hay.
4. **Módulos por área**, en rejilla de 4 columnas: ícono de 56 px con esquinas de 16 px y nombre debajo, en 2 líneas como
   máximo. Las áreas son las del menú: Operaciones, Clínica, Salud ocupacional, Finanzas, Gestión y Configuración. Cada
   ícono lleva el **número pendiente** (citas de hoy, tareas), como hoy en el menú.
5. **Cuenta:** Mi perfil, Personalizar, Modo oscuro, Ayuda y Cerrar sesión.

Color de los íconos (A2, Carlos 12-dic): **cada app con su propio color** que la represente, en una pastilla con
**degradado** (el color aclarado arriba a la izquierda → el color) y el ícono en blanco, con **sombra ligera** de su
color, como el ícono del saludo del Inicio. Al pasar el mouse o con foco **se levanta** 4 px y la sombra crece (sin
movimiento si el usuario pidió menos movimiento). La lista de colores por app va en `marco/apps.ts` como tokens
semánticos (excepción a «solo cambia el acento», aprobada). En el celular, Apps sigue el tema claro u oscuro del usuario, porque
reemplaza a «Más» en la navegación de todos los días. El «solo claro» del 7-dic queda para el modo «Aplicaciones» de
escritorio.

### app-5 · Vista aplicaciones en tablet y escritorio
Es `plan-vista-aplicaciones.md` (apps-2…5), con lo ya construido en app-4: la opción **«Navegación: Menú lateral ·
Aplicaciones»** en Personalizar, `/apps` como lanzador de 6 a 8 columnas y la barra de la aplicación con sus secciones.

### app-6 · Instalar como app (PWA)
Ya existe `manifest.webmanifest`. Falta revisar:
- íconos de 192 y 512, y versión enmascarable;
- `display: standalone` y pantalla de arranque con la red neuronal;
- `theme-color` que siga claro y oscuro;
- cartel «Agregar a pantalla de inicio» la primera vez en el celular;
- `start_url` al Inicio.

## 3. Rondas

| Ronda | Qué | Hecho cuando |
|---|---|---|
| **app-0** | `auditor-responsive` y `auditor-marco` en todas las rutas a 360, 390 y 430 px, claro y oscuro, para listar las fallas del celular (F6 y lo que Carlos vio) | Tabla de fallas aprobada por Carlos |
| **app-1** ✅ (12-dic) | Encabezado compacto (§2); F4 (título grande repetido dentro de cada módulo) pasa a app-7 | Se ve de quién es el CRM; sin doble título; 240–430 px sin cortes |
| **app-2** ✅ (12-dic) | Barra inferior igual para todos con **+** en el centro | Pestañas según permisos |
| **app-3** ✅ (12-dic) | `marco/crear.ts` y la hoja «Crear»; rutas `?nuevo=1` que falten (Tareas, Empresas, Compras); «+ Crear» en escritorio y Ctrl+K | Cada acción abre su formulario; prueba `test/crear.test.ts` (el e2e de 3 acciones queda para app-7) |
| **app-4** ✅ (12-dic) | Página `/apps` (`modulos/apps`) y «Vista aplicaciones» al final de Configuración en el menú lateral | Reemplaza «Más»; buscador, recientes, favoritos, áreas y cuenta. **app-4b** ✅ (12-dic): secciones como íconos del color del módulo en el celular (`kit/goo/secciones.ts`); subirlas arriba en cada módulo va con app-7 |
| **app-5** | Plan maestro `plan-modo-aplicaciones.md` (map-0…, reemplaza apps-2…5) | Escritorio y tablet sin menú lateral |
| **app-6** | PWA completa | Se instala en iPhone y Android y abre en pantalla completa |
| **app-7** (parte 1 ✅ 13-dic; parte 2 ✅ 13-dic: P1–P5) | Arreglos de app-0 por módulo. Hecho: escaneo de 41 rutas a 390 px sin página más ancha; secciones bajo el encabezado y sin título repetido en las páginas con secciones (`ORDEN_CELULAR`). Parte 2 (decidida el 13-dic, §«Decisiones app-7»): P2 (Tareas con `Alternar`), P3 (h1 solo para lectores en la raíz de cada módulo, `main[data-raiz]`), P4 (pieza `AccionesCabecera`: principal + «⋯» en el celular, en 26 encabezados) y P5 (7 + «Más» en la rejilla, solo en el celular) hechos. P1 aprobado por Carlos el 13-dic y hecho por grupos (Finanzas, Clínico, Directorios): en 21 páginas el JSX va encabezado → secciones → filtros → contenido, también en escritorio; `FranjaResumen` pone las pestañas antes de las cifras, `PestanasGoo` tiene `entre` (cifras entre barra y paneles) y `ORDEN_CELULAR` ya no reordena. Sin aprobar aún: desbordes dentro de deslizables y flechas de F6 en Hub y Privacidad | `auditor-responsive` sin fallas; `guardian-espaciado` y `perfeccionador-ecognia` en modo revisar |

Cada ronda de interfaz cierra con `guardian-espaciado` y `perfeccionador-ecognia`. Se prueba en celular, tablet y
escritorio, en claro y oscuro (`tools/qa-responsive.cjs`).

## 4. Fuera de este plan
- El logo de la clínica en documentos: `propuesta-logo-clinica.md`.
- No cambia nada de escritorio salvo «+ Crear» (app-3) y la opción de app-5.

## 5. Orden sugerido
app-0 → logo-1 → app-1 → app-2 + app-3 → app-4 → logo-2/3 → app-6 → app-5 → app-7. Corre antes de lim-2 (30-dic) sin
chocar: lim-2 no toca la interfaz.

## 6. Preguntas a Carlos

Maquetas de celular, tablet y escritorio con las dos propuestas (12-dic): https://claude.ai/artifact/HqqWaL1ZwKEQGidjmg6AvK
- **A1. Decidida (12-dic):** la barra inferior es **igual para todos**: Inicio · Agenda · + · Pacientes · Apps. La
  variante por perfil de app-2 se descarta.
- **A2. Decidida (12-dic):** degradado con el color propio de cada app, sombra ligera y se levanta al pasar (§app-4).
- **Ícono de Ecognia en el encabezado (12-dic):** la «E» sola, sin contenedor (§app-1).
- **Encabezado y módulo abierto desde Apps (12-dic, aprobados):** E + título en las pestañas; Atrás + ícono del
  módulo + título dentro; la clínica solo en el saludo y en el menú del avatar. Al abrir un módulo desde Apps, sus
  secciones salen como íconos del mismo estilo en el color del módulo, luego su acción principal y su contenido; la
  barra queda en Apps.
- **Escritorio (Carlos, 12-dic):** en el menú lateral, en la misma sección de abajo que Configuración, va una entrada
  **«Vista aplicaciones»** que abre `/apps` (app-4). Desde ahí se vuelve con «Volver al menú lateral».
- **A3.** ¿Se hace también app-5 (escritorio y tablet) en esta tanda, o primero solo el celular?
- **A4.** ¿Qué otras fallas viste en el celular? Se suman a app-0.

## Decisiones app-7 (Carlos, 13-dic)

Antes de decidir se investigó cómo lo hacen Salesforce, HubSpot, Zoho, Dynamics 365 y Odoo en el celular, junto con las
guías de Apple, Material y la técnica C27 de WCAG. Ninguno repite el título, y todos dejan una acción principal a la
vista y el resto en «⋯». Las vistas del mismo contenido usan un control segmentado. El orden se arregla en el código
de la página, no con CSS. Carlos aprobó:

- **P1. Orden en el DOM.** En cada página con secciones, el JSX va en este orden: encabezado → `PestanasGoo` → filtros
  → contenido. Las cifras y las gráficas van después de las secciones. Así el teclado y el lector siguen el orden que
  se ve (WCAG 2.4.3 y 1.3.2). Al terminar, `ORDEN_CELULAR` deja de reordenar (quedan el h1 y el ícono solo para
  lectores). Si en escritorio cambia cómo se ve, se le pregunta antes a Carlos. En Tareas, las secciones van antes de
  la barra «Hoy · mes».
- **P2. Vistas con `Alternar`.** Día/Semana/Mes/Año de Tareas, «Ver como» y similares no se convierten en rejilla de
  íconos. La rejilla es solo para secciones que cambian lo que se lista.
- **P3. Un solo título en todo el celular.** El h1 grande queda solo para lectores también en las páginas sin
  secciones (Notas, Reporte de salud, Gasto express, Configuración, Pacientes, Agenda…), porque la barra de arriba ya
  lo muestra.
- **P4. Una acción principal más «⋯» en el celular.** En el encabezado de cada página queda visible solo la acción
  principal y el resto va al menú «⋯» del kit. Ejemplo, Ventas: «Nueva factura» visible; POS, Equipos, Caja y
  Cotización en «⋯». Tablet y escritorio no cambian.
- **P5 (opción A). Se mantiene la rejilla de íconos de secciones.** Con más de 8 secciones se muestran 7 más «Más»,
  que abre el resto.

Hecho el 13-dic (aprobado por Carlos): los deslizables de Tareas, Reportes, Historia y Configuración usan la pieza
`Deslizable` (borde desvanecido) y F6 se resolvió quitando las flechas en táctil (`/configuracion/hub`, `/privacidad`).
