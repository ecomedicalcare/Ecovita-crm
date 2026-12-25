# Historia clínica (`historia_clinica`)

## Origen en el CRM PHP
- **Pantallas:** `historia-clinica.php` (lista y expediente en la misma página), `hc-exportar-pdf.php`
- **Acciones:** `historia-clinica-actions.php` · ayudas `includes/hc_helpers.php`, `includes/hc_cie10.php` · JS `assets/js/historia-clinica.js` · CSS `assets/css/components/historia-clinica.css`
- **Tablas:** `historia_clinica`, `hc_consultas`, `hc_signos_vitales`, `hc_antecedentes_personales`, `hc_antecedentes_familiares`, `hc_alergias`, `hc_vacunas`, `hc_tratamientos`, `hc_adendas` (lee `pacientes`, `medicos`, `citas`, `medicamentos`, `indicaciones_medicas`, `certificados_medicos`, `evaluaciones_medicas`, `notas_evolucion`, `pacs_estudios`)
- **Permisos:** `puede_ver_historia_clinica` (todo), `puede_crear_historia_clinica` (crear expediente, consultas), `puede_editar_historia_clinica` (consultas, antecedentes, alergias, vacunas, medicación, generales, adendas); reabrir consultas cerradas: solo el superadmin. Borradores: solo su autor (o el superadmin). Notas privadas: solo el autor y el superadmin.

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos y catálogos | `packages/shared/src/historia.ts`, `historia-tipos.ts` |
| Servicio (PostgreSQL) | `apps/api/src/modulos/historia/` — `comun` (quién, permisos, opciones, numeración), `util`, `cie10`, `consultas`, `resumen`, `lista`, `expediente`, `buscar`, `escribir`, `consulta-escribir` |
| Endpoints | `GET /api/historia/:accion` (opciones, resumen, listar, pacientes, expediente, consulta, cie10, meds, citas_paciente) · `POST /api/historia/:accion` (crear_hc, guardar_generales, guardar_antecedentes, alergia_guardar/eliminar/restaurar, vacuna_guardar/eliminar/restaurar, tratamiento_guardar, tratamiento_estado, no_aplica, consulta_guardar, consulta_eliminar, consulta_reabrir, adenda_agregar) |
| Migración | `sql/pg/014-historia.sql` (un registro de signos vivo por consulta, índices) |
| Pantallas | `apps/web/src/modulos/historia/` — `PaginaHistoria` (pulso, atención de hoy, lista), `ModalCrear`, `expediente/` (Hero, Alertas, 9 pestañas, Detalle, Comparar), `consulta/` (ModalConsulta, Pasos, Paso3, Signos, Referencia, Busca, estado), `rutas.ts` |
| Rutas | `/historia-clinica` (`?paciente=`, `&nueva=1`, `&cita=`, `?vista=mios`) · `/historia-clinica/:id` (`?tab=`, `?consulta=nueva|<id>`, `?ver=<id>`) |
| Estilos | `kit/estilos/ecovita/historia.css`, `historia-2.css`, `historia-3.css` (acento `var(--ck-acc)`) |

## Lista de paridad
- [x] `resumen` — pulso: consultas de hoy (todas / tuyas), semana, mes, borradores, controles en 7 días y vencidos (de la última consulta de cada expediente), alergias severas, expedientes; gráfica de 30 días (todas y tuyas); diagnósticos frecuentes de 90 días; en vivo cada minuto
- [x] Atención de hoy — citas de la Agenda con «Solo mis citas», atender / crear HC y atender / continuar / ver consulta / vincular paciente / expediente
- [x] `listar` — 6 vistas con conteos (todos, mis pacientes, borradores, control pendiente, con alergias, sin consultas), búsqueda (nombre, cédula, expediente, teléfono, diagnóstico; atajo «/»), médico, orden, 12 por página; alertas (alergia máxima, crónicas, medicación), última consulta, próximo control; acciones (consulta, abrir, PDF, ficha, agendar)
- [x] `pacientes` / `crear_hc` — buscar paciente, abrir si ya tiene, crear con datos básicos y contacto de emergencia, número automático (formato de Configuraciones), iniciar consulta
- [x] `expediente` — cabecera, alertas, 9 pestañas con conteos y avisos
- [x] Resumen — línea de tiempo con cambios en signos, diagnóstico nuevo, tiempo entre consultas; problemas, medicación activa, tendencia de presión y peso, próximas citas
- [x] `consulta` — detalle plegable, búsqueda dentro de las consultas, filtro por médico, abrir/cerrar todas; PDF; «Cambios» (comparar con la anterior); receta / orden / certificado; adenda; reabrir (superadmin); descartar borrador
- [x] `consulta_guardar` — 3 pasos, médico que firma (bloqueado si es médico y no admin), cita, tipo, motivo, anamnesis, signos con banderas, deltas, IMC y kg/lb; examen por sistemas con «Normal» / «Todo normal»; CIE-10 (centro + catálogo), presuntivo/definitivo, diagnósticos previos, otros diagnósticos; plan, medicamentos (Vademécum o texto, alerta de alergia, repetir activa), indicaciones, próximo control con atajos y apartar cita, notas privadas; autoguardado, Ctrl+S, Ctrl+Enter, salir con cambios, borrador existente
- [x] `guardar_antecedentes`, alergias (con «Niega alergias» y deshacer), medicación (finalizar con motivo, reactivar, sin medicación habitual, receta con la activa), vacunas (refuerzo vencido / pronto), signos vitales (métricas, banda normal, tabla), documentos de otros módulos, datos generales
- [x] PDF del expediente y de una consulta (reutiliza el de Pacientes › Exportar HC)

## Cambios respecto del CRM (correcciones)
- PostgreSQL: quitar alergias, vacunas y signos es borrado lógico (`deleted_at`); «Deshacer» devuelve la misma fila (antes se volvía a insertar).
- Reabrir una consulta ya no borra su medicación: queda marcada como borrada con el motivo.
- La creación del expediente usa candados (`pg_advisory_xact_lock`): dos clics o dos usuarios no crean dos historias ni repiten número.
- La hora de la consulta nueva es la de Santo Domingo, no la del equipo.
- Validaciones nuevas: vacuna con fecha futura o refuerzo antes de la aplicación; medicación con fin antes del inicio; consulta cerrada no se vuelve a «reabrir».
- Pacientes y Médicos abren esta Historia clínica (antes iban al CRM). Agenda, recetas/órdenes, certificados, PACS y evaluaciones siguen en el CRM hasta su ronda.

## historia-docs (paso 6 del plan de Documentos médicos)
- [x] **Pestaña Documentos**:
  - acciones rápidas arriba, cada una con su permiso: Receta, Receta con la medicación activa (solo si la hay), Orden de estudio, Laboratorio, Referimiento, Certificado, Consentimiento y Cita;
  - secciones separadas: Recetas e indicaciones, **Órdenes y referimientos** (antes iban mezcladas), Certificados, **Documentos médico-legales** (antes no aparecían), Citas, PACS, Evaluaciones y Notas;
  - cada documento muestra el tipo, color y símbolo de Plantillas (Tx, Lx, Rx…);
  - PDF de certificados y médico-legales en Ecognia (antes el certificado abría su página).
- [x] **Pestaña Vacunas**:
  - catálogo editable (`clinico.vacunas_catalogo`, migración **019**) sembrado con las 16 vacunas que ya sugería el formulario; de cada una se guarda qué previene, las dosis de referencia y el refuerzo cada N meses;
  - el intervalo de refuerzo lo define el centro según el esquema del MSP (no se inventan calendarios), y con él se sugiere la fecha del próximo refuerzo;
  - el catálogo lo edita quien tiene «Configuraciones por sección › Historia clínica»; quitar una vacuna del catálogo es borrado lógico y las ya registradas no cambian.
- Probado en local con datos ficticios:
  - las 8 acciones con sus enlaces;
  - las 5 secciones con datos;
  - el PDF del médico-legal: una plantilla con `<script>` y `onerror` no ejecutó nada;
  - editar el catálogo y la sugerencia de refuerzo a 12 meses;
  - registrar la vacuna;
  - celular a 390 px sin ancho de más y sin errores de CSP.

## Parte B · M0 · Línea base de Historia clínica (25-dic-2026, `docs/plan-ui-por-modulo.md`)

Historia clínica es el módulo 5 del orden. El plan del Consultorio (`docs/plan-consultorio.md` §4.5, con-8) deja aquí el
**archivo** (buscar, expediente, PDF, comparar, adendas y vacunas) y lleva la consulta nueva al Consultorio; el modal de
3 pasos se retira en con-8. Esta pasada no cambia lo que hace ninguna pantalla: solo su CSS, piezas, rapidez, textos y
accesibilidad (las exportaciones que usa el Consultorio, `consulta/estado.ts` y `consulta/signos`, siguen iguales).

- **Datos ficticios:** `tools/auditoria/sembrar-demo.mjs` crea 8 expedientes con consultas cerradas, signos, alergias,
  medicación y vacunas inventadas.
- **CSS viejo:** 3 hojas en `kit/estilos/ecovita/historia*.css` (505 líneas) y 292 usos de clases `ck-*` en 31 archivos
  TSX (2 774 líneas).
- **Capturas de antes:** 1440 y 390 px, claro y oscuro, lista y expediente (`/mnt/project-files/historia-m0/`).
- **Medición** (`tools/auditoria/capturas.cjs`, `tools/rendimiento/medir.cjs`, perfil modesto):

| Ruta | Listo | JS+CSS | Saltos 390 px | Axe |
|---|---|---|---|---|
| `/historia-clinica` | 2 386 ms | 467 KB | 0,105 | `aria-required-children` (12: botones sueltos dentro de `role=row`); `color-contrast` en oscuro |
| `/historia-clinica/:id` | 3 362 ms | 602 KB | 0,001 | `color-contrast` (1, oscuro) |

Sin desborde horizontal, sin errores de consola ni peticiones fallidas.

## Parte B · M1–M7 · Cero CSS viejo, kit y rapidez (25-dic-2026)

Cubierto por la aprobación permanente de Carlos (25-dic, «las 8 fases de cada módulo restante»).

- **M1 CSS:** borradas `kit/estilos/ecovita/historia.css`, `historia-2.css`, `historia-3.css` y
  `kit/estilos/modulos/historia.css` (CSS viejo del repo 11 463 → 10 951 líneas; hex 1 614 → 1 525). Lo que Tailwind no
  da directo vive en `estilos/tokens-historia.css` (columnas `grid-cols-hc-*`, `hc-avatar`, `hc-gota`, `hc-punto`,
  `hc-hilo`, fondos `bg-hc-*`, animaciones `hc-destello` y `hc-gira`). El módulo sale del CSS inicial (`@source not`) y
  sus páginas cargan `modulos-propios.css`; `clases.ts` y `colores.ts` juntan las clases y colores repetidos. eslint
  `no-unknown-classes` vigila el módulo.
- **M2 piezas:** lista con `Tabla` del kit; filtros con `BarraLista`, `Buscador` y `Seleccion`; formularios con `Campo`,
  `CampoArea`, `Fecha`, `CampoNumero`, `Chip` e `Insignia`; documentos con `BotonEnlace`. Errores de validación en línea.
- **M3 rapidez:** esqueleto con la altura de la lista (saltos a 390 px 0,105 → 0,004); el pulso sin leyenda repetida.
- **M4 accesibilidad:** axe limpio en lista, expediente y pestañas (390 y 1440 px, claro y oscuro).
- **M5 textos:** «Abrir o cerrar todas», «Receta u orden», «No sabe o sin dato», «Crear historia y atender»…
- **M6 probador de botones:** arreglados Ctrl+S y Ctrl+Enter en la consulta; Escape con un buscador abierto solo cierra
  la lista (`kit/Modal`); descartar o reabrir una consulta desplegada ya no da 404; Antecedentes y Datos generales
  activan «Guardar» solo con cambios y preguntan antes de salir sin guardar. Duplicados quitados: «Nueva consulta» queda
  en la cabecera (en las pestañas solo cuando no hay consultas) y el menú ⋯ ya no repite «PDF de la última consulta»,
  «Editar datos personales», «Datos generales» ni «Abrir expediente». Receta, orden y certificado repetidos con otros
  módulos los junta `docs/plan-flujo-clinico-unico.md` (fcu-*).
- **M7 cierre:** `auditar-kit` 100 %; capturas de después en `/mnt/project-files/historia-cierre/` (sin desborde, sin
  errores de consola ni peticiones fallidas, axe limpio, saltos ≤ 0,015).
  - Contratos: la consulta manda su `version` al guardar (otra pestaña o el Consultorio ya no se pisan: 409 y pregunta
    «Quedarme con la mía»); guardar, descartar o reabrir una consulta refresca la bandeja del Consultorio y la Agenda;
    el peso en libras se topa en 881 lb (400 kg) y el refuerzo de una vacuna empieza el día siguiente a la aplicación.
  - Seguridad: la firma del médico solo se entrega de consultas cerradas; «no aplica» queda en la bitácora; el título de
    la pestaña lleva el n.º de expediente, no el nombre del paciente.
  - Espaciado (guardian-espaciado): radios interiores menores que el panel, separaciones de 16 px, relleno igual en los 4
    lados, 8 px entre botones táctiles y una sola acción principal (los botones de las pestañas pasan a `soft`).
  - Quedan para rondas siguientes: esquemas Zod de las escrituras (CON-002), colores del módulo como tokens en lugar de
    `--k` (SIS-8, también en Agenda), `Chip` táctil de 48 px (kit) y el pie de la consulta cerrada con menos botones.
