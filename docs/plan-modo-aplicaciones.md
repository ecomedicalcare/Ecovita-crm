# Plan maestro · Modo aplicaciones en escritorio (Carlos, 12-dic-2026)

> «En vista aplicación no debería verse la barra lateral, así como se ve Kontab, y crearle las 4 KPI de ventas. Y crear
> el botón de volver a la barra lateral, o versión escritorio por decirlo así: esa acción activaría la versión normal
> como se ve hoy. Pero eso sería crear otra versión de cada módulo, como el ejemplo de Kontab. Para eso deberás crear un
> plan maestro y trabajarlo en otro momento, módulo por módulo.»

**Estado:** plan. No se construye hasta que Carlos lo pida. Reemplaza las rondas apps-2…5 de
`plan-vista-aplicaciones.md` (7-dic) y es la ronda **app-5** de `plan-vista-app.md`. Lo ya hecho en app-1…4 (encabezado,
barra inferior, hoja «Crear», `/apps`) se reutiliza tal cual.

**Cambio frente al plan del 7-dic:** el modo aplicaciones ya **no es solo claro**. `/apps` ya funciona en claro y oscuro
(captura de Carlos, 12-dic), y se sigue así.

## 1. Las dos formas de navegar

| | Menú lateral (hoy) | Modo aplicaciones (nuevo) |
|---|---|---|
| Navegación | Barra lateral con grupos y submenús | Sin barra lateral; `/apps` es el inicio |
| Dentro de un módulo | Pestañas del módulo bajo el encabezado | **Barra del módulo** arriba con sus menús desplegables (como Kontab Ventas: Documentos · Clientes · Reportes) |
| Ancho | Contenido junto al menú | Contenido a todo el ancho (respeta el contenedor de Personalizar) |
| Celular | Barra inferior (app-2) | Igual: la barra inferior no cambia |

- **Se elige en dos sitios:** Personalizar › Navegación (**Menú lateral · Aplicaciones**) y un botón en el encabezado.
  - En modo aplicaciones, el botón dice **«Volver a la barra lateral»** (ícono `panel-left`).
  - En el menú lateral, la entrada «Vista aplicaciones» de Configuración pasa a decir **«Modo aplicaciones»** y activa
    el modo (no solo abre `/apps`).
- **Preferencia por usuario:**
  - `navegacion: 'lateral' | 'apps'` en `packages/shared/src/preferencias.ts`, en la lista blanca y en los valores por
    defecto (`'lateral'`);
  - se guarda en `usuario_preferencias` como el resto de Personalizar;
  - `data-nav` en `<html>` desde `marco/prepintado.ts`, para que no parpadee al cargar.
- **Cambio instantáneo:** al cambiar de modo, la ruta actual se conserva. Al pasar a aplicaciones desde Inicio se va a
  `/apps`.

## 2. Inicio de aplicaciones (`/apps` en escritorio)
El orden de arriba abajo, con `ck-apilado` y 24 px entre grupos (`docs/reglas-espaciado.md`):

1. **Encabezado** (el mismo de hoy) con «Volver a la barra lateral» a la derecha.
2. **Saludo** («Buenos días, Carlos») y la empresa activa.
3. **4 KPI de ventas**, con `Metrica` del kit y los datos que ya calcula Finanzas:
   - **Ventas del mes** (y la variación contra el mes anterior);
   - **Utilidad bruta del mes**;
   - **Por cobrar vencido**;
   - **Por pagar vencido**.
   - Solo los ve quien tiene `puede_ver_ventas` o `puede_ver_contabilidad`. Sin permiso, la fila no sale. Si falta un
     solo permiso, salen solo los KPI que le tocan.
   - Cada KPI abre su reporte (Ventas, Cuentas por cobrar, Cuentas por pagar).
   - Un solo endpoint nuevo `GET /api/apps/kpis` con `conAuth` por cifra; sin datos de pacientes.
4. **Buscador, Recientes y Favoritos** (lo de app-4).
5. **Áreas con su rejilla de íconos** (lo de app-4). En escritorio, la rejilla usa hasta 12 columnas.
6. **Primeros pasos** de la empresa, solo mientras falten: Mi empresa, primer paciente, primera factura e invitar al
   equipo.

## 3. La barra del módulo (la «otra versión» de cada módulo)
No se hace una copia de cada módulo. Se hace **una pieza del marco** (`marco/apps/BarraModulo.tsx`) que cada módulo
alimenta con su lista de secciones.

- **Qué muestra:**
  - a la izquierda, el botón de cuadrícula (vuelve a `/apps`), el ícono del módulo en su pastilla y su nombre;
  - en el centro, sus **menús desplegables** (`MenuDesplegable` del kit, Radix por dentro). Cada menú agrupa secciones,
    por ejemplo Ventas › Documentos (Facturas, Cotizaciones, Notas de crédito) · Clientes · Reportes;
  - a la derecha, la acción principal del módulo (una sola, por ejemplo «+ Nueva factura»).
- **De dónde salen las secciones:** cada módulo exporta `secciones.ts` con
  `{ menu: string; items: { l, i, ruta, permiso }[] }[]`. Esa misma lista alimenta las pestañas del modo lateral, así que
  hay **una sola fuente** y los dos modos nunca se separan.
- **En modo lateral no cambia nada:** el módulo sigue con sus `PestanasGoo`. En modo aplicaciones, las pestañas de primer
  nivel se ocultan porque ya están en la barra; los filtros y el contenido siguen igual (pestañas → filtros →
  contenido).
- **Teclado y accesibilidad:** la barra es un `nav` con `aria-label` del módulo; los menús se abren con Enter y flechas;
  la sección actual lleva `aria-current="page"`.
- **Tablet:** si los menús no caben, los que sobran pasan a «Más ▾». En celular la barra no sale (manda la barra
  inferior y el título móvil).

## 4. Rondas
Cada ronda va en `modulo/modo-apps-N` con su PR. Cada una cierra con `guardian-espaciado` y `perfeccionador-ecognia`
(revisar), capturas a 768, 1024 y 1440 px en claro y oscuro, y ningún módulo sin terminar.

| Ronda | Qué | Listo cuando |
|---|---|---|
| **map-0** | Maqueta de `/apps` en escritorio con los 4 KPI y de la barra de Ventas, antes y después, para Carlos | Carlos la aprueba |
| **map-1** | Preferencia `navegacion`, `data-nav`, el marco sin barra lateral, «Volver a la barra lateral» y la opción en Personalizar | Se cambia y se vuelve al instante, sin parpadeo; la ruta se conserva |
| **map-2** | `/apps` de escritorio: saludo, 4 KPI (`/api/apps/kpis` con permisos y prueba), primeros pasos | KPI correctos contra los reportes de Finanzas; sin KPI sin permiso |
| **map-3** | Pieza `BarraModulo` y el contrato `secciones.ts`, probada con **Ventas** (el ejemplo de Kontab) | Ventas igual en los dos modos; prueba de la pieza |
| **map-4…** | Un módulo por ronda, en este orden: Agenda · Pacientes · Historia clínica · Documentos médicos (Recetas, Órdenes, Certificados, Médico-legales, Evaluación, Notas) · PACS · Caja · Compras · Tesorería · Contabilidad · Inventario · Reportes · Tareas · Contactos · Nómina · Configuración | Cada módulo: su `secciones.ts`, sus pestañas desde esa lista y su barra en modo aplicaciones; nada cortado de 768 a 1440 px |
| **map-final** | `auditor-homogeneidad`, `auditor-navegacion-ia` y `auditor-responsive` en los dos modos | Sin fallas en ninguno de los dos modos |

**Regla de avance:** como pide CLAUDE.md, no se pasa al siguiente módulo hasta que el actual quede completo en los dos
modos.

## 5. Lo que no cambia
- Permisos, rutas, datos y funciones de cada módulo: el modo aplicaciones es otra forma de pintar el mismo menú.
- El celular: la barra inferior, la hoja «Crear» y `/apps` siguen como en app-2…4.
- La paleta y los tokens: los colores salen de Personalizar. Si Carlos aprueba la paleta del logo, se aplica antes de
  map-0 en su propia ronda.

## 6. Preguntas a Carlos (antes de map-0)
- **M1.** ¿Los 4 KPI son los de Kontab (ventas del mes, utilidad bruta, por cobrar vencido, por pagar vencido), o
  prefieres uno clínico (por ejemplo, citas de hoy) en lugar de la utilidad bruta?
- **M2.** ¿El modo aplicaciones lo elige cada usuario o lo fija el administrador para toda la empresa?
- **M3.** ¿Empezamos la barra de módulo por Ventas (como el ejemplo) o por Agenda, que es el más usado?
