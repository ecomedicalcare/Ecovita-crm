# Plan · Reserva en línea renovada (`/reservar`) — rondas res-*

Carlos, 10-dic-2026: «me gusta la propuesta… una combinación: el calendario estilo app para la versión móvil y la
maqueta para escritorio y tablet, auto responsive». Maqueta aprobada: `docs/maquetas/reservar-a.html` (propuesta A).
Reglas obligatorias: `docs/reglas-espaciado.md` (E1–E5, T1–T5) + el kit + `docs/marca-ecognia.md`. **Carlos mandará un
video con más reglas: pedírselo antes de res-2 y agregarlas a `reglas-espaciado.md`.**

## Lo que se ve hoy (problemas)
1. **Logo de la clínica roto** en la cabecera (se ve el texto alternativo). Revisar `clinic_logo_path` en
   `agenda/web/publico.ts` y que el archivo esté en la carpeta de Ecognia (`lib/imagenes.ts`).
2. **Se publican cobros internos** («Cargo por uso POS Verifon»): `serviciosWeb()` (`agenda/web/reserva.ts`) muestra todo
   `finanzas.items` activo de tipo servicio.
3. Más de 40 servicios en una cuadrícula plana, sin buscador ni grupos, y el mismo ícono en todos.
4. Avance débil (4 circulitos), sin resumen, calendario de mes sin horas por día, horas sin «Mañana/Tarde», no avanza
   solo al elegir y la confirmación es solo texto.
5. Sitio por `http` («No seguro»): HTTPS en SmarterASP (`docs/pendientes-produccion.md`).

## Diseño aprobado (combinación)
- **Escritorio y tablet (≥ 768 px) — la maqueta A:** cabecera con logo, nombre y chips (teléfono, WhatsApp, dirección);
  barra de avance de 4 tramos con «Paso N de 4 · nombre»; contenido a la izquierda y **resumen fijo a la derecha**
  (estudio, duración, precio, día y hora, preparación) con la acción principal. En tablet vertical el resumen pasa debajo.
- **Celular (< 768 px) — estilo app** (como el ejemplo del salón que mostró Carlos, solo como referencia; no se copia su
  código): pantalla completa, barra de arriba con «Atrás» y título, avance de 4 tramos, tarjetas grandes, **semana
  deslizable** con horas libres por día, horas en «Mañana/Tarde», pantallas que se deslizan de lado, botón fijo abajo con
  el mini resumen y confirmación con el ✓ animado y el boleto.
- **Paso 1 Servicio:** buscador, grupos por categoría, «Más pedidos» arriba, duración, precio y preparación por servicio,
  ícono por categoría. Elegir avanza solo.
- **Paso 2 Día y hora:** semana con «N horas» por día, días sin horas apagados, «El primer hueco libre es…».
- **Paso 3 Datos:** solo lo necesario (nombre, cédula o pasaporte, teléfono, correo), con `Campo` (valida al salir).
- **Paso 4 Confirmar → listo:** ✓, boleto con día y hora grandes, «Agregar a mi calendario» (.ics con recordatorios),
  «Cómo llegar» y «Cambiar o cancelar» (enlace «Mi cita» de lim-3b).
- **Pie (plataforma):** en vez del texto «con tecnología de Ecognia», el **logo Ecognia con su punto de fuga**
  (`MARCA` + `PuntoLuz`, como en el menú), del alto del texto o un poco más (16–20 px). Se reutiliza en `/validar` y
  `Mi cita` (pie común `Pie` de `components/ecognia/Validacion.tsx`).
- URL por paso (`?paso=`), «Atrás» del navegador funciona, foco al título de cada paso, `prefers-reduced-motion`, claro y
  oscuro, color de la clínica con `var(--ck-acc)`.

## Rondas
| Ronda | Qué | Estado |
|---|---|---|
| res-1 | Datos: migración **099** con `finanzas.items.web_visible`, `web_categoria`, `web_preparacion`, `web_destacado`; `serviciosWeb()` solo lo visible; casillas en Configuración › servicios; arreglar el logo roto | ✅ 11-dic: la sección «Reserva en línea» va en el formulario de Ítems; al empezar solo se publican los servicios activos que crean cita |
| res-2 | Escritorio y tablet: maqueta A con piezas del kit (`Pasos` nuevo de 4 tramos, resumen fijo), buscador y grupos | ✅ 11-dic: `components/ecognia/Pasos`, «Tu cita» fija a la derecha (debajo < 1024 px), buscador + «Más pedidos» + grupos con ícono, semana con «N horas» (`GET /api/publico/cita/semana`), Mañana/Tarde, primer hueco libre, `?paso=` con Atrás del navegador y foco al título. Sin el video de reglas (Carlos, 11-dic) |
| res-3 | Celular estilo app: semana deslizable, pantallas que se deslizan, botón fijo con mini resumen | ✅ 11-dic |
| res-4 | Confirmación (✓, boleto, .ics, cómo llegar) y pie con el logo Ecognia y su punto de fuga; `guardian-espaciado` + `unslop-ui --surface` + capturas antes/después (390, 768, 1440; claro y oscuro) | ✅ 11-dic: `reservar/Listo.tsx` (✓, boleto, .ics con 2 recordatorios en `ics.ts`, «Cómo llegar» si hay dirección, «Cambiar o cancelar» con el código que ahora devuelve la API) y pie con el logo Ecognia + `PuntoLuz` |
