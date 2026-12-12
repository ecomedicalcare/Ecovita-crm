# Plan de rendimiento y afinado de Ecognia (Carlos, 8-dic-2026)

> **Orden y fases (9-dic-2026):** este plan se trabaja dentro de `docs/plan-ui-por-modulo.md`, que manda en el orden.
> Aquí queda el detalle de cómo medir y qué se hizo; las fases 3 y 4 entran en la ronda ui-6 (marco) y cada módulo se mide en su fase M4.

Objetivo: que Ecognia **abra lo más rápido posible y se sienta fluida**, conservando su identidad, y afinar algunos
detalles de tamaño y espacio. Nace de comparar Ecognia con Kontab: Carlos quiere el mismo orden y limpieza, pero sin perder
los adornos de la marca, solo optimizándolos.

## 1. Lo que se conserva tal cual (decisión de Carlos)
- La red neuronal con todos sus efectos.
- El vidrio y las islas del menú lateral y del encabezado.
- Los bordes redondos con su borde y la sombra doble.
- El botón principal con su degradado y su sombra 3D.
- Las tarjetas de cifras con su caja de ícono.
- El ícono en degradado de cada título (pesa casi nada: se pinta una vez).

## 2. Metas (perfil «modesto» de `tools/rendimiento/medir.cjs`)
El perfil simula un equipo modesto: procesador 4 veces más lento y red de 6 Mbps con 150 ms de latencia.

| Medida | Meta |
|---|---|
| Aparece el título del módulo (primera visita) | menos de 1,5 s |
| Página completa (primera visita) | menos de 2,5 s |
| Fluidez con la pantalla quieta | 50 cuadros por segundo o más |
| Saltos al cargar (CLS) | menos de 0,02 en todos los módulos |

La línea base de hoy está en `docs/rendimiento/linea-base.json` (fase 0). Cada fase vuelve a medir y compara.

## 3. Fases (un PR por fase, con capturas y números; se fusiona cuando Carlos dice «sube»)

### Fase 0 · Medición
- `tools/rendimiento/medir.cjs`: por ruta, tiempo al título y a la página completa, KB de la primera y la segunda
  visita, cambio de módulo sin recargar, saltos (CLS), cuadros por segundo y tareas largas en reposo; claro y oscuro.
- Corre contra el entorno de prueba con datos ficticios (`tools/auditoria/levantar.sh`).
- Guarda la línea base y compara las fases siguientes contra ella.

### Fase 1 · Abrir más rápido
- **Precarga en orden:** primero la pantalla abierta y sus datos. Las demás pantallas se descargan después, con el equipo
  libre o al pasar o enfocar un enlace del menú. Hoy `precargarModulos()` baja todas a la vez al entrar y compite con la
  pantalla actual.
- **Partir el código inicial:** las librerías pesadas (gráficas, editor, PDF) salen del paquete inicial y llegan solo en
  el módulo que las usa. Presupuesto del código inicial: 300 KB comprimido (skill `ecognia-arquitectura`).
- **Estilos por módulo:** la hoja única se parte para que cada módulo traiga solo lo suyo.
- **Servidor (SmarterASP):** archivos comprimidos y guardados en el navegador (`web.config`), para que la segunda visita
  casi no descargue nada.
- **Hecho (8-dic, `docs/rendimiento/fase-1.json`, mediana de 3, perfil modesto):** precarga en cola (la pantalla
  actual y sus datos salen junto con la sesión; las demás, de 3 en 3 cuando el equipo está libre). El código inicial
  pasa de 289 a 250 KB comprimido, y `/assets` se guarda un año en el navegador. «Listo» baja entre 0,5 y 1,5 s en
  Inicio, Pacientes, Contactos, Órdenes y Contabilidad. Agenda queda igual (+0,3 s, dentro del ruido). Partir la hoja de
  estilos queda para el chat de la migración CSS, que la está reescribiendo.

### Fase 2 · Esqueleto de carga
- Una pieza del kit con la forma de un módulo: cabecera, cifras, pestañas, filtros y filas. Aparece al instante en todos
  los módulos, tanto mientras llega el código de la pantalla como mientras llegan sus datos.
- Reserva el mismo alto que el contenido final: al llegar los datos solo cambia lo de adentro, sin saltos
  (`tools/qa-saltos.cjs`).

- **Hecho (8-dic, `docs/rendimiento/fase-2.json`):** `kit/EsqueletoModulo.tsx` sale en cada ruta mientras llega la
  pantalla, con los mismos contenedores del kit. Las cifras de Órdenes y Recetas (`docmed/Pulso`) y las de dinero
  (`kit/PulsoDinero`) ahora cargan con el alto real, así que lo de abajo ya no salta. `medir.cjs` mide también cuándo
  sale el esqueleto.
- **Aprobado y hecho (Carlos, 8-dic):** la entrada de los bloques ya no se desenfoca, y las alertas de Contabilidad van
  debajo de Salud contable y Saldos de hoy.
- **Saltos por debajo de 0,02 (`docs/rendimiento/fase-2b.json`):** la causa grande era `Aparicion`, que animaba la
  página entera cuando todavía no tenía tarjetas, y Chrome lo contaba como salto de toda la pantalla (0,079 en
  Órdenes). Ahora solo emergen los bloques. En Inicio, el subtítulo ya muestra el período y «Actualizando…» mientras
  carga, así que no crece al llegar los datos.
- **Por qué el título no baja de 1,5 s (análisis del 8-dic, perfil modesto y caché vacía):**

  | Tramo | Tiempo | Causa |
  |---|---|---|
  | HTML | 0,26 s | una ida y vuelta de la red (150 ms) |
  | Código principal | 0,6 s | 245 KB comprimidos a 6 Mbps |
  | Sesión y pantalla | 0,3 s | ahora en paralelo (antes la sesión esperaba a React) |
  | Armar marco y página | ~0,5 s | React con el procesador ×4 |
  | Estilos | 0,45–0,9 s | una hoja de 480 KB (1458 selectores) que se recalculaba unas 15 veces |

  Arreglado: la sesión arranca apenas carga el código, y el aviso «hay sesión» ya dispara el marco y las preferencias
  (fallaba porque `refrescar()` no pasaba por `tokens.set`). Las mediciones de adorno (pastilla de las pestañas,
  rayita del menú, cabecera pegada, aviso de desplazamiento y buscador) esperan a que se pinte la página
  (`lib/trasPintar.ts`), y ya no se espera `document.fonts.ready`. Los recálculos antes del título bajaron de 888 a
  ~450 ms.
  Medido: apagar la red, el vidrio o el movimiento cambia el título menos de 10 %; no son la causa. Lo que falta pasa
  por **partir la hoja de estilos por módulo** (la migración CSS) y **aligerar el marco** que se arma en cada visita.

### Fase 3 · Fluidez, sin quitar nada
- **Red neuronal:** se dibuja fuera del hilo principal (OffscreenCanvas en un worker). **Solo se pausa con una ventana
  emergente abierta** (Carlos): sigue en movimiento al cambiar de módulo, desplazar o escribir. Se mantienen las pausas de
  hoy: pestaña oculta, movimiento apagado en Personalizar y «reducir movimiento» del sistema.
- **Equipos lentos:** si el equipo no da la fluidez, la red se ajusta sola (menos nodos o menos cuadros por segundo), con
  el mismo aspecto.
- ✅ **Hecho en ui-6a (12-dic):** `marco/red/dibujo.ts` (dibujo sin DOM, se aligera solo si un cuadro pasa de 8 ms),
  `marco/red/red.worker.ts` (OffscreenCanvas) y `marco/corriente-neuronal.ts` (colores, pulso y pausas; sin worker dibuja
  en la página como antes). Probado: 0 cuadros con una ventana abierta y vuelve al cerrarla, con y sin worker.
- **Vidrio:** el desenfoque real se queda en las islas del menú y del encabezado. Las tarjetas llevan un vidrio que se ve
  igual pero no se recalcula en cada cuadro. Carlos lo aprueba viendo la comparación lado a lado.

### Fase 4 · Ajustes visuales (maqueta v2, desde el kit para todos los módulos)
- **Pestañas** (`PestanasGoo`) a la medida del texto, unos 40 px de alto, alineadas a la izquierda y con su píldora liquid.
- **Título** a escala fija: 24 px con su ícono de 36 px (hoy llega a 29,6 px desde los 885 px de ancho).
- **Un solo margen de página** (hoy se suman el del contenedor y el de la página).
- **Tarjetas de cifras** más bajas, con su caja de ícono.
- ✅ **Hecho en ui-6b (12-dic, aprobado por Carlos en la página de comparación):** vidrio sin recálculo (las tarjetas,
  pestañas y filas de botones ya no desenfocan el fondo; con el procesador 4× más lento el Inicio pasó de 20–22 a 30–35
  cuadros por segundo al desplazar), título de 24 px con ícono de 36 px en todas las medidas (`--text-pagina`), pestañas
  de 40 px en escritorio (48 por pestaña con el dedo; la medida la dejó Carlos a los agentes de diseño), tarjetas de
  cifras de 178 a 122 px con la línea al lado de la cifra. El margen único ya estaba desde ui-4d.

### Cierre
- `auditor-rendimiento`, `auditor-precarga` y `auditor-ui`; responsive en celular, tablet y escritorio, en claro y oscuro.
- Carlos lo prueba en su Mac y en un celular real (la medición local no tiene tarjeta gráfica).
- Traspaso y `docs/planes.md` al día.

## 4. Cómo medir
```bash
npm run build && npm run auditoria:levantar
npm run rendimiento:medir                                          # rutas por defecto, claro, perfil modesto
TEMAS=claro,oscuro GUARDAR=fase-1 node tools/rendimiento/medir.cjs  # guarda y compara contra la línea base
```
Dentro de un chat de Claude Code, `levantar.sh` se lanza en segundo plano (ver `docs/auditoria/README.md`).
