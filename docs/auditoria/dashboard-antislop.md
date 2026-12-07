# Dashboard · informe anti-slop (5-dic-2026)

Criterio nuevo R11–R14 (`docs/plan-css-propio.md` §6b) aplicado a lo ya migrado: **modo «después», solo informe** (R14).
Skill `unslop-ui --surface --plan` + `antislop-ui`, con las excepciones de `.unslop-ui/taste.md`. Nada se cambia sin
el visto bueno de Carlos.

**Veredicto: ligero.** El Dashboard no tiene adornos de IA (sin degradados, brillos, insignias falsas, flechas ni
antetítulos). Lo que aparece es peso de letra, algunos subtítulos que narran y un efecto al pasar el mouse.

| Regla | Encontrados | Propuesta | Se queda |
|---|---|---|---|
| U19 letra 800 | 10 | `font-extrabold` → `font-bold` (700) en títulos y cifras | Decide Carlos: está en 21 archivos y en el puente del kit; cambiarlo solo aquí rompe la homogeneidad. Propuesta: cambiarlo en todo el CRM en un PR aparte |
| U4 / U13 texto que narra | 3 | Quitar «· toca una para abrirla» (`Cuerpo.tsx:79`), «· la barra clara detrás es el período anterior» (`Graficas.tsx:64`) y «Qué días y horas se llena ·» (`Graficas.tsx:115`) | |
| U5 nota de diseño | 1 | «Tus módulos · fijados primero» → «Tus módulos» (`MiPanel.tsx:60`) | |
| U20 movimiento | 1 | Accesos: sin elevación al pasar el mouse (`hover:-translate-y-px` con `ease-rebote`, `clases.ts:83`); solo cambio de color o sombra a 150 ms | |
| U24 franja en el borde | 2 | | Cifras de e-CF (`clases.ts:133`): el color es el estado real (aceptado, rechazado…). Cifras de Hoy (`clases.ts:93`): línea neutra de 2 px que separa columnas |
| U6 datos unidos con «·» | 6 | | Subtítulos de período y montos: cada dato se usa. Se revisan si Carlos los ve cargados |
| U9 / U10 insignias y puntos | 0 | | El contador de «Lo urgente» y el riesgo de no venir salen de datos reales |
| 3D de gráficas | — | | Excepción de Carlos (Alternar 2D · 3D con burbuja) |

## Fuera del criterio, sigue pendiente
- **CLS del pie del marco** (`eco-footer`): 0.49 a 240 px y 0.12 a 1440 px en todos los módulos. Propuesta: el pie no se
  muestra hasta que el contenido termina de cargar (o reserva su lugar con `min-h` en el contenedor), en el marco, no en
  el Dashboard.
- Alertas por umbral y envío programado: bloqueados hasta el Communication Hub y rep-7, o fuera del cierre.
