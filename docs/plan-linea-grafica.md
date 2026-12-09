# Plan de la línea gráfica de Ecognia (Tailwind + shadcn)

Aprobada por Carlos el 9-dic-2026 («Empieza con ui-1»). La propuesta completa, con el libro de marca, los tokens, las 14
piezas en vivo, el diagnóstico y el catálogo, está en la página «Ecognia · Línea gráfica (propuesta)»:
https://claude.ai/artifact/87NNpMtTbA98qLDnWydLjN

## Regla

**Una pieza por necesidad, hecha sobre shadcn, con la marca Ecognia encima.** Las cuatro capas de hoy (clases `ck-*`,
piezas React del kit, `components/ecognia` y `components/ui`) se reemplazan por un solo catálogo. Una pieza nueva se arma
solo con los tokens de `apps/web/src/estilos/tokens-linea.css` y se muestra en `/kit`.

## Decisiones de Carlos (9-dic-2026)

1. Línea aprobada tal como se ve en la página.
2. Radios fijos 8 / 10 / 14 / 20 en lugar del 18 px único (`--ck-r` pasa a 14 px).
3. Tono nuevo `borde-fuerte` (`#cbd5e1` / `#2f4b75`). El fondo hundido (`superficie-2`) usa `--ck-soft`, el que ya
   tiene el marco en claro y en oscuro: el tono oscuro propuesto (`#0d1936`) se pensó para otro fondo y no se usa.
4. Botón principal con el degradado de la paleta (`bg-degradado`, ya existe).
5. Altas largas como asistente por pasos, empezando por «Nuevo empleado».

## Rondas

| Ronda | Qué | Estado |
|---|---|---|
| ui-1 | Tokens: radios, elevación (`shadow-elev-1…3`), `borde-fuerte`, `superficie-2`, tiempos (`duration-rapido/base/lento`) y estilos de texto (`text-display` … `text-cifra`). Pestaña «Base» en `/kit` | En PR |
| ui-2 | Boton, Campo, Seleccion, Fecha y Opciones sobre shadcn; las clases `ck-btn`, `ck-input`, `ck-select` pasan a verse igual | Pendiente |
| ui-3 | Tabla, Insignia, Cifra y Vacio | Pendiente |
| ui-4 | Modal/Formulario, Pasos, Aviso y Menu | Pendiente |
| ui-5 | Nómina: «Nuevo empleado» como asistente y la lista con la Tabla | Pendiente |
| ui-6+ | Módulo por módulo, de mayor a menor uso; el contador de CSS viejo solo baja | Pendiente |

Cada ronda va con su PR y capturas en claro y oscuro (1440 y 390 px). Los duplicados (`Texto`/`Area`/`Lista`,
`Contador`, `TarjetaFlotante`) se borran en la ronda que los reemplaza.

## Notas de ui-1

- El CRM usa 1rem = 14 px (la densidad de Personalizar lo cambia): los radios van en px y los estilos de texto en rem
  sobre esa base.
- Las clases viejas se renombraron para que lo existente no cambie de forma: `rounded-lg` (10,5 px) → `rounded-md`
  (10 px) y `rounded-xl` (14,5 px) → `rounded-lg` (14 px), en 82 archivos y en los `@apply` de los puentes. Desde aquí
  `rounded-xl` (20 px) es solo para modales y hojas laterales. El único cambio visible es la tarjeta `.ck-card` de 18 a 14 px.

## Lo que no cambia

Personalizar (paleta, vidrio, densidad, contenedor, claro y oscuro), la marca Ecognia, la regla 2D·3D de las gráficas,
el nombre `PestanasGoo` y las reglas de `CLAUDE.md` (cero CSS en `modulos/`, tokens solo en `estilos/tokens*.css`).
