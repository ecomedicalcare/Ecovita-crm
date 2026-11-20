# Tareas (`tareas`)

## Origen en el CRM PHP
- **Sección en MAPA-CRM.md:** tareas
- **Archivos:** `tareas.php`, `agenda-tareas-actions.php` (19 acciones), `assets/js/tareas.js`, `assets/js/agenda-tareas.js`,
  `assets/js/tareas-aviso.js`, `assets/css/components/tareas.css`, `tareas-aviso.css`
- **Tablas (PostgreSQL):** `agenda.tareas`, `clinico.pacientes`, `seguridad.usuarios`
- **Permisos:** `puede_ver_tareas` (entrar), `puede_ver_tareas_equipo` (vista «Todo el equipo»); editar/eliminar: quien la
  creó o el superadmin; completar: además la persona asignada, el equipo y las compartidas; mover: creador, asignada, equipo

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos | `packages/shared/src/tareas.ts` |
| Reglas y SQL común | `apps/api/src/modulos/tareas/comun.ts` |
| Lecturas | `apps/api/src/modulos/tareas/leer.ts` (listar, obtener, resumen, usuarios, pacientes), `bandeja.ts` (bandeja, aviso) |
| Escrituras | `apps/api/src/modulos/tareas/escribir.ts` (guardar, completar, mover, renombrar, eliminar, restaurar) |
| Endpoints | `apps/api/src/app/api/tareas/[accion]/route.ts` (`conAuth('puede_ver_tareas')`) |
| Pantalla | `apps/web/src/modulos/tareas/` (`PaginaTareas`, `Bandeja`, `ModalTarea`, `AvisoTareas`, `epoca/*`) |
| Estilos | `kit/estilos/ecovita/tareas.css` (calendario Época), `tareas-2.css` (clon, bandeja, formulario, aviso) |

## Reestructuración
- **Calendario «Época»** (pedido de Carlos, basado en Época de Moxen, con su licencia de uso): Año → Mes → Semana → Día
  en una sola superficie con zoom continuo (rueda, pellizco, teclado, selector con pastilla que sigue el zoom, clic en un
  día para bajar, deslizar o rueda lateral para cambiar de período). Las tareas se condensan de bloques a barras y puntos.
  Las seis categorías son filtros. Claro y oscuro, y el acento del módulo sale de Personalizar (`--ck-acc`).
- **Arrastre de la Agenda** dentro de Época: mover (otro día, otra hora o a «sin hora»), estirar la duración desde el
  borde de abajo, dibujar una tarea nueva arrastrando en un hueco, doble clic para crear; clon inclinado, globo con día y
  hora, fantasma, Esc cancela, sostener en el borde pasa al período siguiente, «Deshacer» en el aviso. En táctil:
  mantener presionado y arrastrar.
- **Bandeja** (antes la columna de `tareas.php`) → panel lateral que se abre desde los números de la cabecera o el botón
  «Bandeja»; estados en `PestanasGoo`.
- **Aviso de la Agenda** (`tareas-aviso.js`) → tarjeta abajo a la derecha en la Agenda; «Tareas» del menú «⋯» de la Agenda
  ya abre este módulo (antes abría el CRM).

## Lista de paridad
### Pantallas
- [x] Calendario con vistas Año / Mes / Semana / Día (nuevo, pedido de Carlos)
- [x] Vistas de quién: a mi cargo, mías y compartidas, asignadas a mí, que delegué, todo el equipo (con permiso)
- [x] Resumen: para hoy, vencidas, esta semana, hechas hoy (cada uno abre la bandeja)
- [x] Bandeja por estado: vencidas, hoy, próximas, sin hora, hechas (90 días), todas; búsqueda (título, nota, paciente);
      persona en «equipo» (con sus pendientes y vencidas); páginas de 40
- [x] Aviso en la Agenda: tres primeras de hoy y vencidas, marcar hecha, «Más tarde» (pastilla que late, recordada el día),
      «Abrir Tareas»; se refresca cada 2 minutos

### Acciones (`agenda-tareas-actions.php`)
- [x] `listar` (rango; el año del calendario) · `obtener` · `resumen` · `usuarios` · `pacientes` (buscar para vincular)
- [x] `bandeja` · `hoy` · `vencidas` · `proximas` · `sinhora` · `completadas` (estados de la bandeja) · `aviso`
- [x] `guardar` (crear / editar: título, fecha, hora o sin hora, duración, prioridad, categoría, repetir, asignar o
      «para todo el equipo», paciente, notas) · `toggle` → `completar` (con la siguiente si se repite, sin duplicarla)
- [x] `mover` (día, hora, duración) con Deshacer · `renombrar` · `eliminar` (a la papelera, con Deshacer) · `restaurar`
- [ ] `paciente` (ficha corta del paciente vinculado dentro de la tarea): hoy se ve su nombre; la ficha llega con la
      reestructuración de Pacientes

### Validaciones y reglas
- [x] Título y fecha obligatorios; duración 15–720 min en pasos de 5; categorías y prioridades cerradas
- [x] Permisos de editar / completar / mover revisados en el servidor (no solo en la pantalla); toda escritura en la bitácora
- [x] Borrado lógico (`deleted_at`); la repetición crea la siguiente una sola vez

## Corregido respecto al PHP
- La bandeja y el calendario comparten la misma lista; al escribir se refresca todo (antes había que recargar).
- Completar desde el aviso o la bandeja ofrece «Deshacer».

## tareas-2 (pedido de Carlos: la piel y las funciones del tareas.php del CRM)
- [x] Encabezado del CRM (Ir a la Agenda, Nueva tarea) y cuatro tarjetas de resumen: Vencidas, Para hoy, Sin hora y
      Hechas hoy (cada una abre esa pestaña de la bandeja).
- [x] Barra: Mías / Delegadas / Equipo con su número y las categorías como en el CRM (tachadas al ocultarlas).
- [x] El calendario es una tarjeta del kit (mismo color que el resto) con los colores de categoría del CRM, y conserva el
      zoom continuo Año → Mes → Semana → Día (rueda, pellizco, teclado). Horas en 12 h.
- [x] Clic en un hueco (Semana / Día) o dibujar un rango: sale el mini contenedor ahí mismo para escribir el nombre; Intro
      guarda, Esc descarta, «Más opciones» abre el formulario; se arrastra por el asa a otro día u hora.
- [x] Bandeja fija al lado (Vencidas, Hoy, Sin hora, Hechas): marcar hecha y arrastrar una tarea al calendario.
- [x] Teclado del CRM sobre la tarea elegida: ← → día · ↑ ↓ 15 min · Mayús+↑ ↓ duración · Intro abrir · Espacio hecha ·
      Supr eliminar · T hoy · N nueva.

## tareas-3 (pedido de Carlos: la piel de Semana de Moxen, como el tareas.php del CRM)
- [x] Al acercarse a Semana / Día las celdas se juntan en una rejilla continua sobre la tarjeta (sin cajitas separadas):
      línea entre días, fin de semana rayado, columna de hoy teñida con el acento.
- [x] Cabecera de cada día como semana.css: «LUN» pequeño y espaciado, el número grande y hoy en su píldora de acento.
- [x] Tareas con sombra tintada de su categoría; la hora de «ahora» en su píldora sobre el eje de horas (12 h).
- [x] Año y Mes conservan su aspecto; el zoom continuo (rueda, pellizco, teclado) y todas las funciones siguen igual.

## Calendario «Semana · Moxen» (pedido de Carlos, 19-nov-2026)

- Se anuló el calendario «Época» (canvas) y se migró **tal cual el del CRM** (`semana.js` / `semana.css`, Semana · Moxen)
  en `apps/web/src/modulos/tareas/semana/`. El motor queda en piezas: `base.ts`, `pagina.ts`, `efectos.ts`, `gestos.ts`
  y `motor.ts`. Conserva lo del original: resortes, línea de «ahora» con su bolita, globo con la hora, sombra punteada,
  destello al soltar, reparto en columnas de las que se solapan, deslizamiento entre semanas y teclado.
- **Vistas:** Día (el mismo motor con 1 columna), **Semana** (por defecto), Mes y Año. Las cambia `PestanasGoo`, con los
  mismos iconos que la Agenda.
- **Conectado a las tareas reales:**
  - Mover, estirar o tocar con el teclado guarda en la API; si falla, la tarea vuelve a su sitio.
  - Un clic o un trazo en un hueco abre el mini contenedor para nombrar la tarea.
  - Un toque abre la tarea; Espacio la marca hecha y Supr la elimina.
  - Las tareas sin hora van en una franja bajo los días.
  - La bandeja se sigue arrastrando al calendario, también en Mes y Año (día sin hora).
- **Diferencias con el CRM:**
  - Colores: el acento de Personalizar y las categorías de Tareas, en claro y oscuro.
  - Horas en formato de 12 h.
  - Sin la línea de la media hora.
  - La línea de «ahora» usa la hora real de Santo Domingo.

## Igual al CRM: crear en el sitio y piel de tareas.php (pedido de Carlos, 20-nov-2026)

- **Crear en el sitio** (como `tareas.js › nueva + renombrar`): un clic o un trazo en un hueco pone la tarjeta de la tarea
  en esa columna y hora con el campo del nombre dentro (`semana/borrador.ts`). Intro o salir del campo la guarda («Tarea
  creada» con Deshacer); Esc o dejarla vacía la descarta. Toma la categoría si hay una sola visible. En Mes, la pastilla
  nueva aparece dentro del día. Se quitó el mini contenedor flotante (`MiniCrear`).
- **Piel de `tareas.css`** (`semana/semana-crm.css`) sobre el motor de resortes:
  - Barra ‹ Hoy › con el mes y la semana en pequeño.
  - Las vistas Día · Semana · Mes · Año a la derecha, en la misma barra.
  - La esquina «Sin hora» y la franja siempre visible.
  - Los días alineados a la izquierda, con el de hoy en pastilla y el número de tareas del día.
  - Fin de semana rayado y hoy teñido.
  - La línea de «ahora» roja, solo en la columna de hoy, con su latido y la hora en pastilla roja.
  - Tarjetas con el borde de color a la izquierda (rojo si está vencida) y el círculo para marcarla hecha.
- Se mantiene lo decidido antes: el acento de Personalizar, las horas en 12 h y sin la línea de la media hora.
