# Plan maestro · Modo aplicaciones en escritorio (Carlos, 12-dic-2026)

> «En vista aplicación no debería verse la barra lateral, así como se ve Kontab, y crearle las 4 KPI de ventas. Y crear
> el botón de volver a la barra lateral, o versión escritorio por decirlo así: esa acción activaría la versión normal
> como se ve hoy. Pero eso sería crear otra versión de cada módulo, como el ejemplo de Kontab. Para eso deberás crear un
> plan maestro y trabajarlo en otro momento, módulo por módulo.»

**Estado:** en obra (Carlos, 30-dic-2026: «hay que seguir trabajando la vista aplicaciones»). map-1 hecha el 30-dic
(también en el celular: «Menú» abre el menú lateral). map-3 hecha el 30-dic con un cambio: la barra muestra los
módulos hermanos del área del menú (una sola pieza para todos los módulos; las secciones siguen en las pestañas). map-2 hecha el 30-dic
(saludo y primeros pasos). map-final hecha el 30-dic (HOM, NAV y RES) y su ronda 2 (aviso para volver al menú lateral, rejilla resumida); queda RES-008, decisión de Carlos. Antes: plan. Reemplaza las rondas apps-2…5 de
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
3. **8 KPI** (Carlos, 12-dic: «en vez de cambiar utilidad bruta agrega más KPI, como citas de hoy y 3 más»), con
   `TarjetaCifra` del kit. Los 4 de ventas, con los datos que ya calcula Finanzas:
   - **Ventas del mes** (y la variación contra el mes anterior);
   - **Utilidad bruta del mes**;
   - **Por cobrar vencido**;
   - **Por pagar vencido**.
   - Y 4 de la clínica: **citas de hoy** (y cuántas faltan), **pacientes nuevos del mes**, **estudios por informar**
     (PACS) y **tareas vencidas**. Cada uno con su permiso (`puede_ver_citas`, `puede_ver_pacientes`, `puede_ver_pacs`,
     tareas propias).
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
| **map-0** | Maqueta de `/apps` en escritorio con los 8 KPI y de la barra de Ventas, antes y después, para Carlos | Carlos la aprueba |
| **map-1** | Preferencia `navegacion`, `data-nav`, el marco sin barra lateral, «Volver a la barra lateral» y la opción en Personalizar | Se cambia y se vuelve al instante, sin parpadeo; la ruta se conserva |
| **map-2** | `/apps` de escritorio: saludo, 8 KPI (**hechos el 12-dic**: `GET /api/apps/kpis`, `modulos/apps/Kpis.tsx`, prueba `kpis-apps.test.ts`) (`/api/apps/kpis` con permisos y prueba), primeros pasos | KPI correctos contra los reportes de Finanzas; sin KPI sin permiso |
| **map-3** | Pieza `BarraModulo` y el contrato `secciones.ts`, probada con **Ventas** (el ejemplo de Kontab) | Ventas igual en los dos modos; prueba de la pieza |
| **map-4 (31-dic, piloto hecho)** | Carlos aprobó la maqueta (menú propio como Odoo). Pieza común `marco/apps/menuPropio.ts` (secciones, Informes, Configuración y acción principal por módulo, con permisos) + `MenuPropioBarra`; el nombre ▾ abre los vecinos; en el celular el título abre el menú (`abrirMenuModulo`, perezoso). Facturación, Agenda, Pacientes, Historia clínica, Certificados, Médico-legales, Recetas, Órdenes, Compras, Tesorería, Contabilidad, Inventario, Contactos, Reportes, PACS, Nómina, Tareas y los chicos con secciones hechos | Sumar cada módulo a `MENUS_PROPIOS` y `conMenu.ts` |
| **map-4…** | Un módulo por ronda, en este orden: Agenda · Pacientes · Historia clínica · Documentos médicos (Recetas, Órdenes, Certificados, Médico-legales, Evaluación, Notas) · PACS · Caja · Compras · Tesorería · Contabilidad · Inventario · Reportes · Tareas · Contactos · Nómina · Configuración | Cada módulo: su `secciones.ts`, sus pestañas desde esa lista y su barra en modo aplicaciones; nada cortado de 768 a 1440 px |
| **map-final** | `auditor-homogeneidad`, `auditor-navegacion-ia` y `auditor-responsive` en los dos modos | Sin fallas en ninguno de los dos modos |

**Regla de avance:** como pide CLAUDE.md, no se pasa al siguiente módulo hasta que el actual quede completo en los dos
modos.

## 5. Lo que no cambia
- Permisos, rutas, datos y funciones de cada módulo: el modo aplicaciones es otra forma de pintar el mismo menú.
- El celular: la barra inferior, la hoja «Crear» y `/apps` siguen como en app-2…4.
- La paleta y los tokens: los colores salen de Personalizar. Si Carlos aprueba la paleta del logo, se aplica antes de
  map-0 en su propia ronda.

## 6. Decisiones de Carlos (12-dic-2026: «apruebo todo lo que me dices»; el plan espera)
- **M1.** 8 KPI: los 4 de ventas de Kontab más 4 de la clínica (§2).
- **M2.** Lo elige cada usuario en Personalizar (§1).
- **M3.** La barra de módulo empieza por Ventas, el ejemplo de Kontab (map-3).
