# Plan de rendimiento y afinado de Ecognia (Carlos, 8-dic-2026)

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
- **Pendiente de Carlos:** (1) la entrada de los bloques (`aparicion.css`) combina desplazamiento y desenfoque, y Chrome
  lo cuenta como salto de 0,079 en Órdenes; quitar uno de los dos lo arregla. (2) En Contabilidad, las alertas aparecen
  encima de las tarjetas cuando llegan (salto de 0,02); se pueden mover debajo.

### Fase 3 · Fluidez, sin quitar nada
- **Red neuronal:** se dibuja fuera del hilo principal (OffscreenCanvas en un worker). **Solo se pausa con una ventana
  emergente abierta** (Carlos): sigue en movimiento al cambiar de módulo, desplazar o escribir. Se mantienen las pausas de
  hoy: pestaña oculta, movimiento apagado en Personalizar y «reducir movimiento» del sistema.
- **Equipos lentos:** si el equipo no da la fluidez, la red se ajusta sola (menos nodos o menos cuadros por segundo), con
  el mismo aspecto.
- **Vidrio:** el desenfoque real se queda en las islas del menú y del encabezado. Las tarjetas llevan un vidrio que se ve
  igual pero no se recalcula en cada cuadro. Carlos lo aprueba viendo la comparación lado a lado.

### Fase 4 · Ajustes visuales (maqueta v2, desde el kit para todos los módulos)
- **Pestañas** (`PestanasGoo`) a la medida del texto, unos 40 px de alto, alineadas a la izquierda y con su píldora liquid.
- **Título** a escala fija: 24 px con su ícono de 36 px (hoy llega a 29,6 px desde los 885 px de ancho).
- **Un solo margen de página** (hoy se suman el del contenedor y el de la página).
- **Tarjetas de cifras** más bajas, con su caja de ícono.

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
