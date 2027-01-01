# Médicos (`medicos`)

## Origen en el CRM PHP
- **Pantallas:** `medicos.php` (directorio, consultorio, sin perfil), `medico-ficha-pdf.php`, `papelera-medicos.php`
- **Acciones:** `medicos-actions.php` · ayudas `includes/medicos_helpers.php` · JS `assets/js/medicos.js` · CSS `assets/css/components/medicos.css`
- **Tablas:** `medicos`, `medicos_horarios`, `medicos_especialidades`, `papelera_medicos` (lee `admin_users`, `citas`, `hc_consultas`, `historia_clinica`, `hc_signos_vitales`, `hc_alergias`, `evaluaciones_medicas`, `notas_evolucion`, `certificados_medicos`, `empresas`)
- **Permisos:** `puede_ver_medicos`, `puede_editar_medicos`, `puede_eliminar_medicos`, `puede_cfg_especialidades`; el propio médico (vinculado a su usuario) ve y edita lo suyo; crear médicos para otros y vincular usuarios: solo el superadmin.

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos y Zod | `packages/shared/src/medicos.ts` (+ `MedicoVinculado` en `perfil.ts`, `medico` en `usuarios.ts`) |
| Servicio | `apps/api/src/modulos/medicos/` — `acceso` (quién puede qué), `comun`, `lista` (directorio y pulso), `ficha` (ficha, stats, opciones, usuarios), `dia` (Mi día), `atencion` (pacientes, evolución, consultas, agenda), `guardar` (crear, editar, horario, activar, sello), `papelera` (papelera y especialidades), `vinculo` (usuario ↔ médico), `rutas` |
| Endpoints | `/api/medicos` (GET lista · POST crear) · `resumen` · `opciones` · `usuarios` · `especialidades[/:eid]` · `/:id` (GET · PUT) · `/:id/dia` · `/:id/pacientes[/:pid]` · `/:id/consultas` · `/:id/agenda` · `/:id/horario` · `/:id/activo` · `/:id/papelera` · `/:id/sello` |
| Pantallas | `apps/web/src/modulos/medicos/` — `PaginaMedicos` (directorio / mi consultorio / sin perfil), `Directorio`, `PulsoMedicos`, `Tarjeta`, `FormMedico`, `HorarioEditor`, `Especialidades`, `ficha/` (Hero, Hoy, Pacientes, Evolucion, Consultas, Agenda, Horario, Firma, Perfil) |
| Estilos | Tailwind con piezas del kit; lo propio en `estilos/tokens-medicos.css` (`md-avatar` y columnas) y `modulos/medicos/clases.ts` (Parte B, 25-dic-2026: las hojas viejas se borraron) |

## Lista de paridad
- [x] `resumen` — pulso: activos, consultas y citas de hoy, especialidades, sin usuario, sin firma o sello, consultas por médico (30 días), evaluaciones y notas sin firmar, empresas con evaluaciones pendientes
- [x] `listar` — vistas Activos / Sin firma o sello / Inactivos / Todos con conteos, búsqueda (nombre, cédula, exequátur, CMD, especialidad; atajo «/»), filtro por especialidad, tarjetas con números y estado de firma, sello y usuario
- [x] Menú de la tarjeta y de la ficha: ver consultorio, editar, ficha en PDF (ver o descargar, en Ecognia desde config-4b), activar/desactivar, mover a la papelera (motivo, 60 días)
- [x] `consultorio` — «Mi día»: citas de hoy con Atender / Continuar / Ver consulta / Vincular paciente, borradores, controles próximos y vencidos, documentos por firmar, consultas por mes (12) y diagnósticos frecuentes
- [x] `pacientes` — pacientes atendidos (consultas + citas pasadas) con último diagnóstico, próximo control, alergia severa; evolución consulta a consulta con cambios de signos
- [x] `consultas` (Todas, Hoy, 7 días, 30 días, Borradores) y `agenda` (7 días atrás y 30 adelante, por día)
- [x] `guardar_horario` · `crear_medico` (para otros: superadmin; el mío: md_autoperfil, queda inactivo hasta que otra persona lo active) · `editar_medico` · `toggle_activo_medico` · `eliminar_medico` · `guardar_sello_forma` · `usuarios` · `get_medico` · `get_especialidades`
- [x] Especialidades (`listar/guardar/toggle/eliminar_especialidad`) — ahora también desde el directorio
- [x] Subir/quitar firma, sello y foto (lim-5: pestaña «Foto, firma y sello» con `SubirImagen`, carpeta propia de Ecognia) y la ficha en PDF (config-4b)
- [ ] `search_medicos` (autocompletar de otros módulos) *(se agrega cuando se migre el primer módulo que lo use)*
- [x] **Quién emite a su nombre** (Carlos, 1-ene-2027: «El médico y quien él autorice»): lista en «Foto, firma y sello». La cambian solo el
  propio médico y el superadministrador; quien ve la ficha la ve. Sin estar en ella (403 `firma_no_autorizada`) no se emite ni se
  firma a su nombre: recetas y órdenes, certificados (también el co-firmante), evaluaciones, informes y adendas de PACS, notas de
  evolución y cierre de consulta. Los borradores no se frenan. Los consentimientos médico-legales no entran en esta regla.

## Mejoras y correcciones
- **Conexión con Mi perfil y Usuarios:** tarjeta «Mi perfil de médico» en Mi perfil (y «Perfil de médico» en el perfil de otra persona) con acceso al consultorio o para crearlo; el chip «Médico» de Usuarios lleva a su consultorio; al vincular un usuario se completan nombre y correo; la ficha enlaza a la cuenta.
- **Corregido en Mi perfil:** la producción clínica (certificados y notas) se contaba con el id del usuario como si fuera el del médico.
- **Horario:** hasta 3 bloques por día (mañana y tarde) y se valida que no se crucen (antes, un bloque por día y sin validar).
- **Validaciones:** cédula con dígito verificador; el exequátur no se repite; crear, editar y horario en transacción; todo con datos de antes y después en la bitácora.
- **Rendimiento:** el directorio hacía una consulta de pacientes y revisaba archivos por cada médico; ahora una consulta agrupada por métrica. Cada pestaña de la ficha carga solo al abrirse; «Mi día» se refresca cada minuto.
- **Pacientes:** el nombre y «Abrir expediente» llevan a la ficha nueva del paciente.

## Parte B · M0 a M7 (25-dic-2026)

Hilo «Pasar Médico por las 8 fases», rama `claude/project-thread-dv3zxc`. Cubierto por la aprobación permanente de Carlos
(25-dic). Según el plan del flujo clínico (`docs/plan-flujo-clinico-unico.md`, decisión N4), Médicos queda como directorio
y ajustes del médico; Mi día, Consultas, Pacientes y Evolución se reducen en la ronda fcu-2, así que aquí solo se pasaron
a Tailwind sin pulido extra.

- **M0 · Línea base.** Capturas de antes en `/mnt/project-files/medicos-m0/` (directorio y ficha: Mi día, consultas,
  horario, firma y perfil; 1440 y 390 px, claro y oscuro). Sin desbordes ni errores de consola; axe limpio. 178 usos de
  `ck-*` y 125 de `md-*` en el módulo; 3 hojas viejas (`ecovita/medicos.css`, `ecovita/medicos-2.css`,
  `modulos/medicos.css`, 168 + 13 líneas). Ficha: título a los 4,2 s, red quieta a los 6,4 s, 852 KB (perfil modesto).
  `tools/auditoria/sembrar-demo.mjs` siembra 6 médicos ficticios más.
- **M1 · Estructura y piezas.** Las 3 hojas se borraron (CSS viejo 11 463 → 11 280 líneas). Cero `ck-*` y `md-*` en el
  módulo salvo `md-avatar` (utilidad en `estilos/tokens-medicos.css`). Piezas: `Pagina`, `CabeceraPagina`, `Tarjeta`,
  `Buscador` (con «/»), `Seleccion`, `Insignia`, `Conteo`, `CajaIcono`, `Chip`, `Alternar` (sexo y forma del sello),
  `Cifras` (números de la cabecera de la ficha), `Pares` (perfil y honorarios), `Lista` + `Tabla` + `Fila` (pacientes del
  médico y especialidades), `Resumen`/`CeldaResumen`, `Cargando`, `Aviso` (alergias en la evolución), `EnVivo`.
  - Médicos sale del CSS inicial (`@source not './modulos/medicos'`); sus páginas y `Especialidades` (también la usa
    Configuraciones) importan `estilos/modulos-propios.css`. eslint `no-unknown-classes` ya vigila `modulos/medicos`.
  - El avatar pasa de degradado a tinte suave con el color del sexo (antislop R11). Sin animaciones de entrada de filas.
  - Mi perfil (`TarjetaMedico`) y Usuarios (`FilaUsuario`) dejaron de usar las clases de `medicos-2.css`.
  - `ficha/pdf.ts` se llama ahora `ficha/imprimirFicha.ts` (el auditor del kit no cuenta las tablas de los impresos).
- **M2 · Gráficas.** Ya cumplían: mapa de calor y consultas por mes con 2D·3D y burbuja, dona de especialidades y
  `ListaBarras` por médico.
- **M3 · Formularios.** Campos del kit con etiqueta visible; la cédula avisa al salir si el dígito verificador no cuadra;
  correo y teléfono se revisan al salir; las horas del horario llevan nombre para lector de pantalla y el error de cruce
  es `role="alert"`; ausencias con `Fecha`, obligatorios marcados y ayuda («Vacío: un solo día»).
- **M4 · Rendimiento.** Solo «Mi día» viene con la ficha; las demás pestañas y el formulario bajan al abrirse y quedan
  montadas. Chunk de la ficha 11,6 → 5,8 KB gzip. Ficha: título 4,2 → 3,2 s, red quieta 6,4 → 3,3 s, 852 → 555 KB.
  CSS inicial 83 KB de 90; JS inicial 297 de 300 KB.
- **M5 · Textos.** Sin raya «—» en pantalla («Sin dato», «Sin fecha»), «Guardar ausencia», «Agregar especialidad».
- **M6 · Responsive, oscuro y accesibilidad.** axe limpio en claro y oscuro (el texto del avatar en oscuro no llegaba a
  4,5:1: se arregló). Capturas de 240 a 1440 px sin desbordes.
- **M7 · Cierre.** `npm run auditar-kit`: Médicos 100 %. Capturas de cierre en `/mnt/project-files/medicos-cierre/`
  (mismos nombres que las de M0). Estados vacío y error probados de 240 a 1024 px en claro y oscuro.
  - Guardián de espaciado: aplicados ESP-001 a 020 (escala 8/16/24, relleno p-6 / p-4 en celular, una acción
    principal por pantalla, radios del kit). Quedan para el kit: Chip táctil de 48 px y el relleno de PestanasGoo.
  - Probador de botones (≈ 120 controles, sin 5xx ni dobles envíos). Arreglados: BTN-001 (la papelera pedía la ficha
    borrada y daba 404), BTN-003 (el formulario vacío marca y enfoca el campo), BTN-005 («Sin especialidad ·
    Pediatría»), BTN-006 (Subir foto / firma / sello con nombre propio) y BTN-004 (Escape al renombrar una
    especialidad cancela solo la fila: el kit respeta `data-escape-propio`). Pendiente del kit: BTN-002 (Enter no envía
    en los modales con `onSubmit`, `kit/Modal.tsx`; toca a todos los modales).
