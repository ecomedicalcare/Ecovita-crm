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
### pz-2 · Orden y visibilidad del menú, Gráficos, Prefijo, Página de listado, tema de la clínica — siguiente
