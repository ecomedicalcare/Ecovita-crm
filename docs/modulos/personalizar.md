# Personalizar apariencia (`personalizar`)

> Pedido de Carlos (24-nov-2026) con su ejemplo: modal emergente (no panel lateral), ícono de paleta, cada parámetro del CRM
> con su color, «Generar tema» con criterio y las pestañas finas y limpias del ejemplo. Alcance: **cada usuario** + **tema de
> la clínica** (el superadministrador lo guarda y todos lo reciben por defecto). Prefijo y Página de listado: la propuesta
> aprobada (prefijos de documentos en un solo lugar; cómo se ven todas las listas).

## Destino
| Parte | Archivo(s) |
|---|---|
| Modelo y validación | `packages/shared/src/preferencias.ts`, `preferencias-colores.ts` |
| Modal, pestañas y campos | `apps/web/src/marco/personalizar/` |
| Pintado (sin parpadeo) | `marco/personalizar/estilos.ts` (lo usa `marco/prepintado.ts`) |
| Guardado | `seguridad.usuario_preferencias` (jsonb), `GET/PUT /api/preferencias` |

## Lista de paridad
### pz-1 · modal + Colores + Generar tema — hecha
- [x] Botón del encabezado con el ícono de paleta; modal «Personalizar apariencia» con pestañas finas (Colores · Tema y paleta),
      «Generar tema», «Listo» y «Restablecer valores predeterminados». Esc, ✕ o tocar fuera cierran; foco atrapado; en celular, hoja.
- [x] Colores en secciones desplegables (barra en degradado): **Barra lateral** (color, texto, fondo del elemento, al pasar, activo,
      texto / fondo / al pasar del submenú, tamaño de texto e íconos, espaciado del submenú y animación: escala, deslizar,
      subrayado, brillo o ninguna), **Barra superior** (color, texto, botones y borde) y **Panel** (fondo, texto del fondo,
      fondo de otras páginas e imágenes de fondo: subir, fondos del tema o URL). Cada color: muestra + selector + código (#hex,
      rgba o transparent) + «volver al de la paleta»; todo en vivo.
- [x] **Generar tema** con criterio (monocromático, análogo, complementario, tríada, neutro elegante) o al azar, respetando el modo
      claro u oscuro, con el texto siempre legible (contraste ≥ 4.5) y «Deshacer el último tema generado».
- [x] Tema y paleta: modo, paleta base (y predeterminada), Clásico marino, barra vidrio / marino, densidad, contenedor y efectos.
- [x] Si eliges un fondo sin color de texto, el texto se ajusta solo (barra superior, buscador, reloj y títulos).
### pz-2 · Orden y visibilidad del menú, Gráficos, Prefijo, Página de listado, tema de la clínica — hecha
- [x] **Orden y visibilidad del menú** (`MenuOrden.tsx`, `menu.ts`): subir/bajar cada elemento dentro de su sección, ocultarlo
      (ojo) y «›» para sacar un subelemento al menú principal. Se ve al instante en la barra lateral; los permisos siguen mandando
      (ocultar no da ni quita acceso).
- [x] **Gráficos** (`Graficos.tsx`, `kit/temaChart.ts`): paleta de las series (la del tema u otras), esquinas de barras y anillos,
      líneas (curvas o rectas), leyenda, cuadrícula y animación, con vista previa. Lo aplica Chart.js en todo el CRM.
- [x] **Prefijo** (`Prefijos.tsx`, API `configuracion/prefijos.ts`): prefijos de recetas, órdenes y demás documentos médicos en un
      solo lugar (`prefijo_doc_<tipo>`), sin repetir; solo con `puede_ver_configuracion`; queda en la bitácora.
- [x] **Página de listado** (`Listado.tsx`, `listas.css`): filas por página preferidas (en las listas que dejan elegir, p. ej.
      Ítems), densidad, filas rayadas, encabezado fijo y resaltar al pasar, con vista previa.
- [x] **Tema de la clínica** (`TemaClinica.tsx`, `/api/preferencias/tema-clinica`): el superadministrador guarda su apariencia como
      la de la clínica; quien no tiene preferencias la recibe, y cualquiera puede «Usar el tema de la clínica».
### pz-3 · Paleta «Aurora» (violeta → aguamarina) en todo el CRM — hecha
- [x] Paleta nueva **Aurora** con la línea gráfica de Personalizar (pedido de Carlos, 24-nov-2026): el degradado de «Generar tema»
      (#7C3AED → #14B8A6) en los botones principales (`ck-btn--primary`, «Nueva cita», CTA del dashboard, botón de la ficha), los
      íconos de título, el indicador de `Alternar` y el elemento activo de la barra lateral; barra superior y lateral en la familia violeta.
      Archivo: `apps/web/src/kit/estilos/ecovita/paleta-aurora.css`.
- [x] Modo oscuro propio: fondo #0E0C1D, tarjetas #17142B, acentos #A78BFA / #5EEAD4; botones con el degradado profundo (texto blanco legible).
- [x] Es la **predeterminada** para quien no ha elegido paleta (`PREFERENCIAS_DEFECTO`, prepintado); las demás siguen disponibles en «Tema y paleta».
- [x] Pestaña Colores: los encabezados «Barra lateral / Barra superior / Panel» ya no ocupan todo el ancho (pastilla compacta; a lo
      ancho solo en celular) y los valores «(paleta)» de referencia salen de la paleta y el modo actuales.
- [x] En oscuro, el texto de la pestaña activa del modal es blanco (no violeta).

### pz-4 · «Como un CRM»: Personalizar solo pinta piezas puntuales (Carlos, 24-nov-2026) — hecha
- [x] El **texto**, los **contenedores** (tarjetas, campos, fondos) y la **corriente de fondo** ya no cambian de color con
      ninguna paleta ni con Personalizar (`kit/estilos/ecovita/paleta-fija.css`; Aurora y Crepúsculo dejaron de teñir las
      superficies en oscuro). Clásico marino conserva su excepción pedida antes (en oscuro, todo marino).
- [x] Grupo nuevo **Componentes** (botones principales, ícono de cada módulo, selector y pestaña activos) con dos colores en
      degradado; **Generar tema** pinta solo barra lateral, barra superior y componentes (ya no el panel).
- [x] **Fondo del panel**: cambia solo el fondo detrás de las tarjetas; ya no recolorea los títulos ni apaga la corriente.
