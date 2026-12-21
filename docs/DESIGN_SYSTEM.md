# Sistema de diseño · Cómo se ve Ecognia

> Cada pantalla nueva sale de aquí. Si falta algo, primero se agrega al kit (`apps/web/src/kit/`) y a `/kit`. Este
> archivo es el **resumen de entrada**; el detalle y la regla con código está en `docs/sistema-ecognia.md`, la marca en
> `docs/marca-ecognia.md` y el espaciado en `docs/reglas-espaciado.md`. Si chocan, mandan esos y `CLAUDE.md`.

## Personalidad
- En tres palabras: **clara, serena, clínica**. Principios en orden: P0 seguridad del paciente → P1 claridad →
  P2 eficiencia → P3 consistencia → P4 belleza.
- Se parece a: Linear, Attio, HubSpot y Twenty (CRM limpios, densos y rápidos).
- No se parece a: el CRM PHP viejo (ECOMEDICC), plantillas «hechas por IA», nada de ECG ni degradados de adorno.
- Símbolo: la red y el hilo neuronal de Ecognia.

## Colores (paleta Ecognia, la predeterminada; tokens en `estilos/tokens-paletas.css`)
| Nombre | Claro | Oscuro | Para qué |
|---|---|---|---|
| Degradado principal | `#0D9488` → `#4F46E5` | `#0D8F86` → `#4338CA` | Botón principal, menú activo, íconos de título |
| Acento (texto, enlace, foco) | `#0F766E` (≈ 5,5:1) | `#5EEAD4` | Enlaces y foco |
| Acento 2 | `#4F46E5` | `#A5B4FC` | Segundo acento |
| Noche | `#0F1D3A` | fondo `#0B1530`, tarjeta `#101D3D` | Texto del logo, fondo oscuro |
| Niebla | `#F5F8FB` | — | Fondo claro |
| Éxito / aviso / error / info | verde / ámbar / rojo / azul del kit | iguales | Solo estados; nunca el acento |

Personalizar ofrece más paletas (Bruma, Marea, Aurora, Cielo, Clínica…). **El acento siempre con `var(--ck-acc)` o
`usePaleta()`**, nunca fijo.

## Letras
- Una sola familia: **la del sistema** (`system-ui, -apple-system, 'Segoe UI', Roboto…`). No se descargan letras.
- Título de página 24 px con ícono de 36 px; cifras con números tabulares.

## Espacios y formas (`docs/reglas-espaciado.md`)
- Escala 8 / 16 / 24: 8 dentro de un grupo, 24 entre grupos; rejilla de 8 pt; un solo margen.
- Relleno igual en los 4 lados; radios 8 / 16 / 24; **radio exterior = interior + relleno**.
- Densidad de Personalizar: 4/8/16 · 8/16/24 · 8/24/32.

## Piezas (kit y `components/ecognia`, demostración en `/kit`)
- **Botón principal:** `Boton` / `ck-btn--primary` con el degradado; 48 px en táctil; **uno por pantalla**.
- **Pestañas:** `PestanasGoo` (3+ secciones, efecto liquid) y `Alternar` (2–3 opciones en tarjeta o modal).
- **Tabla:** la de Órdenes (`.ck-lista` + `.ck-filas`, columna «Acciones», paginación dentro).
- **Contenedores:** `ck-card` o `.ck-vidrio`; sin cajas dentro de cajas (`ck-apilado`).
- **Ventanas:** `Modal`, `Panel`, `confirmar()`, menú ⋯ (Radix por dentro); avisos con Sonner (`Aviso` de 4 tonos).
- **Gráficas:** Chart.js por `kit/graficas`; barras y mapa de calor con `Alternar` 2D·3D y burbuja de estado.
- **Íconos:** la librería del kit, de línea; nunca emojis ni SVG sueltos.

## Estados (en todas las pantallas)
Cargando: esqueleto con la forma final · Vacío: `Vacio` (3 casos) con su acción · Error: mensaje con salida y
«Reintentar» · Hecho: aviso que desaparece solo · «Actualizado hace…» sin tirar para refrescar.

## Móvil
Se diseña para las tres: celular como app (barra inferior Inicio · Agenda · + · Pacientes · Apps), tablet y escritorio.
Sin texto cortado ni página más ancha de 240 a 1440 px; scroll sin barra nativa; nada depende del mouse.

## Accesibilidad
Contraste AA (4,5:1) en claro, oscuro y cada paleta; todo con teclado y foco visible; el color nunca va solo.

## Nunca
Valores sueltos (`bg-[#…]`, `p-[13px]`, `style={{}}`) en `modulos/`, CSS nuevo en módulos, `!important`, letras
externas, «ECOMEDICC» en la plataforma, emojis como íconos, más de una acción principal.

## Qué falta por reforzar
1. **≈ 8 050 líneas de CSS viejo** en 18 módulos: se migran con `docs/plan-tailwind-modulos.md` (twm-*).
2. **331 `style={{}}` y 266 colores fijos** en TSX de módulos: bajan con esas mismas rondas.
3. Tamaños H2/H3 y texto pequeño no están fijados con cifra en un solo lugar (solo el título de 24 px).
4. Hay tres documentos de diseño que se repiten en parte (`sistema-ecognia`, `marca-ecognia`, `criterios-homogeneidad`):
   este archivo es la puerta; conviene que cada regla viva en uno solo.
