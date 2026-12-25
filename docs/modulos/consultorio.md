# Consultorio (`consultorio`)

Donde el médico atiende: su bandeja del día y la consulta en una sola página. Plan y rondas: `docs/plan-consultorio.md`.
Diseñado desde cero en Ecognia (con-1 a con-3, dic-2026). Carlos aprobó la versión B (una sola página) y el nombre
«Consultorio» el 24-dic-2026.

## Dónde está
| Parte | Archivo(s) |
|---|---|
| Tipos | `packages/shared/src/consultorio.ts` |
| Servicio | `apps/api/src/modulos/consultorio/` (`comun` lo mío y permisos · `bandeja` · `atender`) |
| Endpoints | `apps/api/src/app/api/consultorio/[accion]/route.ts` |
| Pantallas | `apps/web/src/modulos/consultorio/` (`PaginaConsultorio` bandeja · `consulta/` la consulta) |
| Permisos | `puede_ver_consultorio`, `puede_atender_consultorio` (migración 149) |
| Pruebas | `apps/api/test/consultorio.test.ts`, `e2e/flujos/48-consultorio.spec.ts` |

No tiene tablas propias: usa las citas de la Agenda y las consultas de Historia clínica. Guardar y cerrar son los mismos
servicios de Historia, y la sala y el estado de la cita son los de la Agenda.

## Lo que hace (nada de esto puede faltar)
### Bandeja
- [x] 4 pestañas: Por atender (día elegido), En consulta (borradores), Seguimiento (controles vencidos hasta 60 días atrás
  y los de los próximos 14 días, si el paciente no volvió) y Finalizadas (día elegido).
- [x] Orden de «Por atender»: ya en atención, en la sala por orden de llegada y luego por hora.
- [x] «Atender siguiente» toma al primero de la sala; también con Enter. Se refresca cada 30 segundos.
- [x] Alergias, minutos de espera, «Sin pagar» y lo que falta para finalizar, a la vista en cada fila.
- [x] Buscar por paciente o motivo; el día; y el médico, solo para el superadmin.
- [x] Seguimiento: llamar al paciente o, sin teléfono, agendar su control.
### Consulta
- [x] Ficha (alergias, crónicas, medicación, antecedentes, notas), consulta e historial (consultas y estudios) en una página.
- [x] Todos los campos de la consulta de Historia clínica: ninguno se pierde.
- [x] Registrar una alergia o «Niega alergias» sin salir; confirmar antes de indicar un medicamento al que es alérgico.
- [x] Autoguardado, Ctrl+S, aviso al salir con cambios, descartar y Ctrl+Enter para finalizar.
- [x] Finalizar: cierra la consulta, completa la cita y ofrece al siguiente. Si la cita necesita su factura, la consulta
  queda finalizada, la cita sigue abierta y se avisa.
- [x] Finalizada: solo lectura, imprimir y agregar adenda.
- [x] Documentos dentro de la consulta (con-4): receta, orden, referimiento, certificado médico, licencia médica y
  constancia de asistencia se emiten sin salir, con el paciente, el médico y el diagnóstico puestos. Cada uno se guarda o
  se guarda e imprime, y queda en la lista «Documentos emitidos», con ver e imprimir.
- [x] Licencia médica (reposo desde, días y hasta) y Constancia de asistencia (entrada y salida, a quién se dirige): se
  numeran, firman, validan y anulan como los certificados. No vencen y no se cobran aparte.

- [x] Panel del médico en Inicio (con-5): Por atender hoy, En consulta, Seguimientos, Por firmar, Mi agenda y Mis cifras, con
  «Atender siguiente». Su ficha está en `docs/modulos/dashboard.md`.

## Reglas
- Cada médico ve solo lo suyo y lo decide la API: pedir la bandeja, la cita o la consulta de otro responde 403. Solo el
  superadmin elige otro médico o «Todos».
- Una consulta sin médico es de quien la creó. Un usuario sin ficha de médico no ve nada.
- Las notas privadas de otros médicos no llegan a la pantalla.
- Bitácora: abrir (una vez cada 30 minutos por consulta), atender, guardar, finalizar y descartar.

- Al recetar de nuevo un medicamento que el paciente ya toma, el anterior pasa a su historia con «Cambio de medicamento».
- Reabrir o cerrar tarde una consulta vieja nunca deja dos dosis activas: manda la consulta más reciente.
- Si el texto de la licencia no coincide con los campos (días, fechas, diagnóstico), se avisa antes de firmar.
- Lo emitido lo corrige y lo traduce solo quien lo firmó (o el superadmin).
- Los botones de documentos salen según los permisos de Recetas y de Certificados: el médico necesita también esos.
- Una consulta con documentos emitidos no se descarta: primero se anulan.
- Un signo fuera de lo que acepta la base se marca al escribirlo y no deja finalizar.
- Descartar devuelve al paciente a la sala si la cita sigue abierta.

## Cierre del módulo (25-dic-2026)
- [x] Todos los botones probados. Corregido: borrar la fecha tumbaba la consulta, un segundo Enter agregaba un diagnóstico que
      nadie eligió, «Atender siguiente» se atascaba con una cita sin paciente, el control se apartaba sin médico, la alergia se
      cerraba sin preguntar, la barra decía «No se guardó» al no poder descartar y la orden vacía preguntaba por el diagnóstico.
- [x] El aviso de cambios sin guardar es uno solo para todo Ecognia (`SUCIOS` en `components/ecognia/Formulario.tsx`): una
      ventana ya no tapa el de la página.
- [x] Pruebas: API y web `consultorio-*.test.ts`, `certificados-reglas.test.ts`; de punta a punta, 48 a 51 y 53 a 57.
- Para fcu-2: desde Historia clínica, «Agendar» el control todavía no lleva el médico (`enCrm.agendar` ya lo acepta).

## Notas para soporte
- Cada guardado lleva la `version` que leyó la pantalla; si otra pestaña guardó antes, la API responde 409 `cambio_ajeno` y
  la persona elige cuál queda. El autoguardado nunca elige solo.
- Pendiente del kit (afecta a todos los módulos): el texto rojo de las insignias y del botón «Descartar» no llega al
  contraste AA en claro.
- Los dos permisos se dan solos al unir un usuario a la ficha de un médico si ya puede ver historias clínicas; quitar la
  unión no los retira. No se dan por el rol Administrador.
- «Atender» dos veces abre la misma consulta: el candado es la fila de la cita.
