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
| Estilos | `kit/estilos/ecovita/medicos.css`, `medicos-2.css` (acento de la paleta de Personalizar) |

## Lista de paridad
- [x] `resumen` — pulso: activos, consultas y citas de hoy, especialidades, sin usuario, sin firma o sello, consultas por médico (30 días), evaluaciones y notas sin firmar, empresas con evaluaciones pendientes
- [x] `listar` — vistas Activos / Sin firma o sello / Inactivos / Todos con conteos, búsqueda (nombre, cédula, exequátur, CMD, especialidad; atajo «/»), filtro por especialidad, tarjetas con números y estado de firma, sello y usuario
- [x] Menú de la tarjeta y de la ficha: ver consultorio, editar, ficha en PDF (ver o descargar, en Ecognia desde config-4b), activar/desactivar, mover a la papelera (motivo, 60 días)
- [x] `consultorio` — «Mi día»: citas de hoy con Atender / Continuar / Ver consulta / Vincular paciente, borradores, controles próximos y vencidos, documentos por firmar, consultas por mes (12) y diagnósticos frecuentes
- [x] `pacientes` — pacientes atendidos (consultas + citas pasadas) con último diagnóstico, próximo control, alergia severa; evolución consulta a consulta con cambios de signos
- [x] `consultas` (Todas, Hoy, 7 días, 30 días, Borradores) y `agenda` (7 días atrás y 30 adelante, por día)
- [x] `guardar_horario` · `crear_medico` (para otros: superadmin; el mío: md_autoperfil) · `editar_medico` · `toggle_activo_medico` · `eliminar_medico` · `guardar_sello_forma` · `usuarios` · `get_medico` · `get_especialidades`
- [x] Especialidades (`listar/guardar/toggle/eliminar_especialidad`) — ahora también desde el directorio
- [ ] Subir/quitar firma, sello y foto (`subir_*`, `eliminar_*`) *(siguen en el CRM: los archivos viven en su servidor; la ficha los muestra y enlaza)* — la ficha en PDF ya está en Ecognia (config-4b)
- [ ] `search_medicos` (autocompletar de otros módulos) *(se agrega cuando se migre el primer módulo que lo use)*

## Mejoras y correcciones
- **Conexión con Mi perfil y Usuarios:** tarjeta «Mi perfil de médico» en Mi perfil (y «Perfil de médico» en el perfil de otra persona) con acceso al consultorio o para crearlo; el chip «Médico» de Usuarios lleva a su consultorio; al vincular un usuario se completan nombre y correo; la ficha enlaza a la cuenta.
- **Corregido en Mi perfil:** la producción clínica (certificados y notas) se contaba con el id del usuario como si fuera el del médico.
- **Horario:** hasta 3 bloques por día (mañana y tarde) y se valida que no se crucen (antes, un bloque por día y sin validar).
- **Validaciones:** cédula con dígito verificador; el exequátur no se repite; crear, editar y horario en transacción; todo con datos de antes y después en la bitácora.
- **Rendimiento:** el directorio hacía una consulta de pacientes y revisaba archivos por cada médico; ahora una consulta agrupada por métrica. Cada pestaña de la ficha carga solo al abrirse; «Mi día» se refresca cada minuto.
- **Pacientes:** el nombre y «Abrir expediente» llevan a la ficha nueva del paciente.
