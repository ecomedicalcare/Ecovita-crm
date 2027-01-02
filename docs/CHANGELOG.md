# Cambios · Qué hay de nuevo

> La IA lo lee para saber qué cambió desde la última vez. Una entrada por día de fusiones a `main` (el PR completo está
> en GitHub). Empieza el 13-dic-2026; lo anterior está en `docs/traspaso.md` §6 y en el historial de git.

## 2-ene-2027
- Comunicación, ronda 3 «Todo en el mismo hilo» (migración 195: `sistema.conversaciones.grupo`, único por canal, e índice de
  `notificaciones_log`): `conversaciones/envios.ts` pone los avisos de `notificaciones_log` en el hilo (sin enlaces; los de citas piden
  `puede_ver_citas` y respetan al médico; un documento sale como «Documento»); `conversaciones/unir.ts` une y separa hilos de canales distintos
  (`candidatas`, `unir`, `separar`, a la bitácora); `conversaciones/hilo.ts` junta las ayudas de SQL. La IA recibe solo lo del canal abierto.
  Web `Hilos.tsx`, `Mensajes.tsx`. Pruebas `comunicacion-hilo.test.ts` y flujo 93.
- Papelera pap-5: cada módulo usa la general. `modulos/papelera/deshacer.ts` (`avisarPapelera`: aviso con «Deshacer» por `papelera/restaurar`,
  con la pregunta de sobrecupo) y `enlace.ts` (`usePapeleraDe`: «Ver la papelera» en el «⋯»). Los borrados devuelven `ids`. Se quitan
  `empresas/papelera`, `usuarios/papelera`, `agenda/papelera_hoy` y los `restaurar` de Agenda, Ítems, Recetas, Médico-legales, Certificados
  e Historia. `seguros/eliminar` (ARS sin uso). `papelera_citas_dias` se guarda en `sistema.papelera_plazos`. Flujo `93-papelera-modulos`.
- Auditoría de seguridad, N3-03 (primera parte): `lib/esquema.ts` (`leerCon`, `exigirEsquema`) lee el cuerpo con tope y lo valida con
  Zod. Lo usan `auth/*`, `perfil/*`, `preferencias`, `marco`, `publico/espera`, `dashboard/exportar`, la foto de usuario y, de Empresas,
  logo, papelera y plantillas. Un tipo equivocado o un texto enorme responde 400 `datos_invalidos`; los campos no declarados no siguen. Sin migración.
- N3-03 (segunda parte): Compras, Tesorería y Contabilidad validan cada acción con su esquema (`modulos/<módulo>/esquemas.ts`, `porAccion`).
  Un monto que no es un número responde 400 en vez de guardarse como 0. El extracto del banco de más de 2 millones de letras se rechaza en vez de cortarse. Flujo `94-finanzas-esquemas`.
- N3-03 (tercera parte): Ventas (con el POS y la caja), Seguros, Contactos, Gasto Express y e-CF validan cada acción con su esquema.
  `numeroSiViene` deja sin valor lo que no se manda (el pago de un lote sin monto sigue cobrando el saldo). Sin migración.
- N3-03 (cuarta parte): Inventario e Ítems. `siViene` conserva lo que la pantalla no manda (la sala, la reserva en línea y el mapeo de
  un ítem no se tocan), y un costo o un contado vacío no se guarda como 0. Sin migración.
- N3-03 (quinta parte): Configuración, Empresa, Reportes, Vademécum y el ticket de Visitas. Los `ajustes` siguen llegando solo con lo que
  cambió (`z.record`, con tope de claves). Flujo `95-configuracion-esquemas`. Sin migración.
- N3-03 (sexta parte): Consultorio, Recetas y Órdenes, y Notas de evolución. Una casilla que la pantalla no manda cuenta como «no» en vez de
  dar error (`marcada`). Sin migración.
- N3-03 (séptima parte): Evaluación médica, Médico-legales, Reporte de salud y PACS. Al borrar «todo lo filtrado», un filtro que el esquema no
  conozca llega igual al servicio: quitarlo en silencio ampliaría lo que se borra. Flujo `96-clinicos-esquemas`. Sin migración.
- N3-03 (octava parte): Agenda, Certificados, Avisos, Conversaciones, Plantillas, las ausencias del médico, el borrado de pacientes de prueba y el código del
  puente PACS, que validaban solo en parte. Flujo `97-agenda-certificados-esquemas`. Sin migración.
- Papelera: buscar en los 300 ms siguientes a cambiar de pestaña perdía la pestaña (el filtro partía de una dirección vieja); el flujo 91 fallaba 1 de cada 8 veces.

## 1-ene-2027
- Papelera pap-4b: `borrar_paciente_prueba` responde 409 si el paciente tiene algo firmado o emitido (`bloqueoFirmado`).
- Papelera pap-4: `POST /api/papelera/borrar` y `vaciar` (`papelera/borrar.ts`), solo superadministrador con contraseña confirmada.
  `partes.ts` dice qué es parte de cada tipo; lo demás que le apunte lo frena. `ANIOS_CONSERVACION` = 5, contados desde la fecha más
  reciente, incluido el borrado; `nunca` en `tipos-sql.ts` para lo fiscal, la bitácora y la evaluación anulada. `arbol.ts` comparte piezas con
  `borrar-prueba.ts`, que ahora borra también `ruta_relativa` de PACS. Se quitan `purgar` y
  `vaciar_papelera` de Ítems y `eliminar`/`vaciar` de Usuarios. `registrarLog` acepta `tx`. Sin migración. Flujo `92-papelera-borrar`.
- Papelera pap-3: pantalla `/papelera` (`modulos/papelera/`), menú y ruta con `PERMISOS_VER_PAPELERA`, `papelera_total` por persona,
  `sobrecupo` en `restaurar`, migración 193 (`activo_antes`, `estatus_antes`). Esquemas Zod en `papelera-esquemas.ts` para que el
  menú no cargue Zod al entrar. Prueba e2e `91-papelera-pantalla`. El boceto sale de `/kit`.
- res-3: prueba mensual de restauración (`modulos/respaldos/probar.ts`, migración 191, acción `probar`, flujo 47). Detalle en
  `docs/plan-respaldos.md` §9.
- Papelera pap-2 (API, sin pantalla todavía): `POST /api/papelera/restaurar` en los 21 tipos, hasta 100 a la vez.
  `papelera/restaurar.ts` llama a la función de cada módulo (`devolver…`, separada de la que revisa permisos); `lib/borrado.ts` ›
  `volverDeLaPapelera`; `agenda/restaurar.ts` y `historia/restaurar.ts` nuevos. Choques por tipo en `tipos-sql.ts`. Las cuentas de
  usuario solo las restaura quien gestiona usuarios. Sin migración. Al volver una
  cita completada, su reclamo a la ARS y sus órdenes van en la misma transacción (también en el «Deshacer»); al volver una alergia
  o vacuna se quita su «no aplica». Pruebas: vitest del registro y e2e `89-papelera-restaurar` y `90-papelera-efectos`.
- Seguridad, cuarta parte (sin migración): N4-12, `perfil/cambioCorreo.ts` (enlace firmado de 24 h; `verificar-correo` atiende los dos tipos). N2-06,
  el perfil de médico propio nace inactivo y sin permisos, lo activa otra persona (`medicos/guardar.ts`) y avisa (`crear_mi_perfil_medico`); `ES_FIRMABLE`
  pide médico activo. N4-13, `Topes.diaTodos` y `dia` se cuentan con el candado en `apartar`. N5-07, `npm ci --ignore-scripts` en GitHub y lista de
  componentes (SBOM) en cada despliegue. N8-05, `docs/plazos-seguridad.md`. Pruebas `seguridad-cuentas-ia.test.ts` y flujo 88.
  Login: el foco automático de los 300 ms respeta a quien ya está en un campo (`FormLogin.tsx`, prueba en el flujo 6).
- Seguridad, tercera parte (migración 192 `documentos.indicacion_versiones`): N4-03, `docmed/versiones.ts` guarda la receta u orden entera antes de
  corregirla, en la misma transacción; no se cambia ni se borra; se lee en `GET /api/docmed/versiones`. N2-07, `lib/claves.ts` (una clave por uso,
  HKDF) y `JWT_ACCESS_SECRET_ANTERIOR`, `JWT_REFRESH_SECRET_ANTERIOR`, `MI_CITA_SECRET_ANTERIOR` para cambiar secretos sin sacar a nadie. N3-12 y N8-04, `lib/salida.ts`:
  toda llamada a una dirección de Configuración usa `salir()`. N3-09, `conTope` en `conAuth`. N8-01, `lib/auth/rechazos.ts`. N8-02, tope del padrón.
  N8-03, N4-07 y N2-11. `SALIDA_LOCAL=1` solo en las pruebas. Pruebas `seguridad-claves-salida.test.ts` y flujo 87.
- Seguridad, quinta parte (migración **194**): dos pasos con 7 días de aviso y módulos delicados (Carlos, 1-ene-2027). La lista vive en `packages/shared/src/modulos-delicados.ts`
  (web y API): la API la exige en `conAuth` (`acceso/delicados.ts`, 403 `pedir_codigo` o `activar_dos_pasos`) y la web pone `PuertaDelicada` antes de montar la pantalla. El
  segundo paso se anota por sesión (`seguridad.sesion_dos_pasos`, 12 horas) y el plazo por cuenta (`usuarios.dosfa_plazo`). `superadmin` y `admin` lo necesitan para entrar cuando vence. La
  migración sube `seg_2fa_obligatorio` si estaba vacío, en `ninguno` o en `superadmin`; no toca `todos`. Al activarlos en la entrada, `RequireAuth` ya no manda a «Seleccionar empresa» antes de enseñar los códigos de respaldo, que salen una sola vez. En las pruebas, la
  semilla los apaga y `preparar-base.sh` anota la 194. Flujo 93.
- Papelera pap-1 (solo lectura, sin pantalla todavía): registro `TIPOS_PAPELERA` en `packages/shared/src/papelera.ts` (16
  pestañas, 21 tipos, permisos por pestaña), SQL de cada tipo en `apps/api/src/modulos/papelera/tipos-sql.ts` (protección por
  estado: `expediente`, `plazo_anios`, `ninguna`) y `GET /api/papelera/{resumen,lista,detalle}`. Migración **190**:
  `motivo_borrado` en `finanzas.ars` y `finanzas.contactos`, `deleted_by` en `inventario.almacenes` y `clinico.paciente_seguros`,
  `archivado_en` en las 21 tablas (P2), tabla `sistema.papelera_plazos` (P1; la Agenda toma `papelera_citas_dias`) e índices
  parciales. Pruebas: vitest del registro y e2e `86-papelera` (las 16 pestañas con datos ficticios y permisos).
- Papelera: `POST /api/papelera/borrar_paciente_prueba` (Carlos, 1-ene-2027, mientras el abogado valida los plazos): solo
  superadmin, con `exigirConfirmacion` y el nombre escrito. `papelera/borrar-prueba.ts` sigue las llaves foráneas desde
  el paciente, borra de lo hondo hacia arriba en una transacción y quita sus archivos del disco; se niega si toca ventas,
  contabilidad, reclamos a ARS o citas con asiento. Queda en la bitácora (`paciente_borrado_definitivo`). Menú ⋯ de Pacientes.
- Papelera pap-0 (sin código de producción): ficha `docs/modulos/papelera.md` con la revisión tabla por tabla de las 16 pestañas,
  `docs/papelera-plazos-legales.md` (borrador de `asesor-legal`: tres clases de protección y protección por estado) y el boceto
  `/kit` › «Boceto: Papelera» (`modulos/kit/papelera/`, datos ficticios). Carlos aprobó el boceto (1-ene-2027).
- En vivo y Panel TV rehechos (pedido de Carlos: datos útiles para administración, gráficas e interacción). Sin migración.
  `tablero/dia.ts` (`diaClinica`: estados con sala de espera, espera, citas por hora y semana pasada; sin nombres ni montos)
  lo usan `/api/avisos/en_vivo` (campo `dia`, con `puede_ver_citas`) y `/api/dashboard/tv` (`DatosDash.dia`). Cobros de En vivo
  suman `horas`, `antes_a_esta_hora` (`avisos/envivo-horas.ts`) y `por_cobrar`. Pieza nueva `components/ecognia/BarraDia`
  (en /kit). TV: `inicio/tv/useRotacion.ts` (puntos con progreso, deslizar), `CifraTv` (cuenta), `tarjetasTv.tsx`; utilidades
  `progreso-panel-tv`, `tramo-vivo` y `animate-vivo-nuevo` en `tokens-dashboard.css`. Prueba `envivo-dia.test.ts`.
- Comunicación, ronda 2 «Un solo menú» (sin migración ni cambios de permisos): ruta `/comunicacion` (`modulos/comunicacion/`) con `?s=recepcionista|canales`
  solo para el superadministrador; `/conversaciones` redirige con sus parámetros. La clave del módulo sigue siendo `conversaciones`. La bandeja pasa sus cuatro
  vistas de pestañas a chips. En Asistente IA › Recepcionista quedan los enlaces. Guía de Eco, tareas y avisos apuntan a lo nuevo.
- Comunicación, ronda 1 «Messenger» (migración 189; canal `messenger`, apagado): mismo webhook `/api/publico/meta` (`object: 'page'`, solo la página
  conectada), `directo()` en `conversaciones/webhook.ts` para Instagram y Messenger, postback «Empezar» como saludo y entregas. Envío con
  `messaging_type: RESPONSE`. Aviso de privacidad 2027.01.3: nombra Instagram y Messenger. Pruebas en `eco-8b-conversaciones.test.ts` y flujo 65.
- Seguridad, segunda etapa (N2-03, N2-09, N6-09, N1-07): `acceso/confirmacion.ts` (`exigirConfirmacion`, pase de 10 min atado a la persona y
  a su sesión, cabecera `X-Confirmacion`) en crear o editar usuarios, permisos, plantillas de rol, aprobar solicitudes, quitar dos pasos,
  contraseña temporal, CSV de pacientes e historias en lote. En la web lo resuelve `lib/confirmacion.ts` desde `api()`: una ruta nueva solo
  tiene que llamar a `exigirConfirmacion`. Quitar los dos pasos o pedir códigos nuevos exige también un código. `cerrar_todas` en el monitor.
  `archivos-privados` en `hiddenSegments`. Pruebas `confirmacion.test.ts` y flujo 85.
- Micrófono de Eco sin descargas (Carlos: «no debería de ser así»; migración 188 `eco_oido_uso`): fuera Whisper (77 MB), `copiar-oido.mjs` y
  `tempest-whisper-base`. `POST /api/eco/oir` (`eco/oido.ts`, `oido-uso.ts`) manda el audio a ElevenLabs (`scribe_v3`), con tope de minutos; sin
  clave, sin minutos o si falla, el dictado del navegador (`lib/dictado.ts`, el de Gasto Express). Ajustes `oido_motor` y `oido_tope`.
  `borrarLoViejo` suelta los 77 MB del equipo. Aviso de privacidad 2027.01.2. Pruebas `eco-oido.test.ts`, `eco-13-oido.test.ts` y flujo 69.
- IA, ronda 5 «Citas en el chat» (sin migración; ajuste `recepcion_citas`, apagado): pasos fijos sin IA en `conversaciones/pasos.ts` (puro),
  `citas.ts` (reservar y lista de espera) y `miCita.ts` (cambiar y cancelar), con el estado en `contexto.cita`. `reservar()` es la única puerta de
  las reservas en línea; nueva ruta `POST /api/publico/recepcion/cita` con las defensas y el cupo de `/api/publico/cita`. Pruebas
  `ia-5-citas-chat.test.ts` y flujo 84.
- Zod 4 en la API y en shared (N1-03 de la auditoría: la 3 tiene una falla grave conocida). Cambios: `z.partialRecord` donde faltan claves,
  `error` en vez de `errorMap`, `noLlego` (shared) en vez de `received`. Los números enteros ya no pasan de 9,007,199,254,740,991. Las reglas de
  Empresas, del rango del panel y de «quién factura» van en su archivo (`empresas-esquemas`, `dashboard-rango`, `honorarios-ars-esquema`): Zod sale
  de la carga inicial, que queda en 286 KB. Pruebas `zod-4.test.ts` y `zod-4-mensajes.test.ts`.
- Seguridad, primera etapa (N1-08, N1-09, N1-10): `lib/auth/galletas.ts` pone las cookies de acceso con `__Secure-` y la del dispositivo de
  confianza con `__Host-` cuando hay https; las de antes valen hasta el 1-feb-2027 y luego se ignoran. Para borrar una se usa `borrarCookie`
  (`delete()` no sirve con prefijo). `img-src` ya no admite otros sitios. El despliegue va siempre por FTPS. Prueba `galletas.test.ts`.
- Contraseñas filtradas (N1-04 de la auditoría de seguridad): `acceso/filtradas.ts` consulta Have I Been Pwned al final de
  `validarPassword` (salen 5 caracteres de la huella SHA-1; 3 s de espera; si no responde, deja pasar). `esFraseLarga` en shared (15 o más)
  exime de mayúsculas, números y símbolos en la API y en `Medidor`. `CLAVES_FILTRADAS_URL` vacía lo apaga. Prueba `claves-filtradas.test.ts`.
- IA, ronda 4 «Frases libres» (migración 187: módulo `recepcion` en `eco_ia_uso`, `recepcion_uso.con_ia`): `recepcion/ia.ts` interpreta lo que las
  reglas no entienden (`seQuedoCorta`), por `conTope` (tope `ia_tope_recepcion`, US$5) y `taparClinico`; `conTope` acepta modelo por proveedor y
  uso sin usuario. Ajuste `recepcion_ia` apagado. `recepcion_probar` y `recepcion_banco` en `/api/eco/admin`. Aviso de privacidad 2027.01.1.
  Pruebas `ia-4-recepcion.test.ts` y flujo 83.
- Resumen diario al administrador (Carlos: «no me funcionó»): la fila «Resumen diario» de Avisos al administrador
  guardaba `send_daily_summary_admin`, que nada leía; ahora es `admin_digest_enabled`. Fuera `send_admin_email` (sin uso).
  `resumenDiario` suelta `admin_digest_last_sent` si no salió por ningún canal (reintento en la próxima vuelta) y guarda
  `admin_digest_ultimo`; `extraHub` manda `automaticos` y `resumenUltimo` a la tarjeta. Prueba resumen-diario-reintento.
- API en Next.js 16 (16.5.3; la 15 deja de recibir arreglos el 31-ene-2027): `middleware.ts` pasa a `proxy.ts` y corre en Node,
  `proxyClientMaxBodySize` en `next.config.ts`. Se compila con `--webpack`: el paquete va por FTP de Linux a Windows y se queda igual que antes.
- IA, ronda 3 «Conversaciones para un equipo» (migración 186): asignar, notas, etiquetas, espera con límite, búsqueda en mensajes,
  plantillas de Meta (`conversaciones/plantillas.ts`), avisos al momento (`vivo.ts`), ficha, cifras, y sugerir/resumir apagados de fábrica
  (`ia.ts`, por `conTope` y `taparClinico`). Kit: `Panel junto` (sin velo ni bloqueo), `ModalCita lateral` y `Paginacion estrecha`. `invalidar` vuelve a pedir lo que iba en camino. Pruebas `ia-3-conversaciones.test.ts` y flujo 82.
- Micrófono de Eco (`oido/microfono.ts`): lo hablado se mide por tiempo y no por número de revisiones; con el equipo lento, un «no» corto daba
  «No te oí». El flujo 69 lo fuerza.
- CI y armado del paquete con Node 26, la misma versión que corre el servidor de SmarterASP (26.15.1, visto en `/base-datos`). Antes se probaba con 20.
- Base de datos: tarjeta «Servidor» con la versión de Node, su programa y la carpeta (`estadoBase().servidor`, solo superadmin), para saber
  con qué versión se prueba. Prueba `basedatos-servidor.test.ts`.
- IA, ronda 2 «Chat de PACS» (migración 185: `pacs.ia_conversaciones`; `ia_mensajes` con `conversacion_id`, `parada`, `util`):
  `POST /api/pacs/ia_chat_vivo` contesta por partes en NDJSON (`pacs/ia/vivo.ts`, `apiPartes` en la web), `ia_parar` e `ia_valorar`;
  panel único Redactar · Revisar · Chat en `rejilla-informe`. IIS necesita `flushResponse="true"` (`tools/iisnode-web.config`).
- Seguridad (auditoría por niveles, Nivel 5): `tools/iisnode-web.config` admite solo los métodos que usa Ecognia, fija 61 MB por petición
  (antes cortaba IIS en unos 28.6 MB) y oculta `archivos-privados`. Prueba `seg-n5-servidor.test.ts`.
- Seguridad (auditoría por niveles, Nivel 7): `avisos/sello-bitacora.ts` y migración 184 (`sistema.auditoria_sellos`): huella diaria
  encadenada de la bitácora y aviso si un sello no cuadra; «Cinco preguntas antes de construir algo nuevo» en `docs/seguridad.md`.
- IA, ronda 1 «Base segura» (migración 183: `modulo` y `tapados` en `sistema.eco_ia_uso`): toda llamada a la IA de pago pasa por `conTope`
  (`ia/uso.ts`), con tope mensual por módulo (`ia_tope_pacs|gasto|eval`, `eco_ia_tope_mes`), aviso al 80 % y respaldo (`ia_respaldo`, apagado
  de fábrica). PACS manda con `preguntarPacs` (`pacs/ia/llamar.ts`), que tapa con `taparClinico`. OpenAI apagó gpt-5 y gpt-5-mini: los modelos
  sugeridos pasan a gpt-6.1-terra y gpt-6-luna, y los de Gemini a gemini-3.8-flash. Pruebas `ia-1-base-segura.test.ts` y flujo 80.
- Seguridad (auditoría por niveles, Nivel 6): `acceso/vistas-clinicas.ts` anota quién abre la ficha, la historia, una consulta, una
  evaluación, una nota o un documento médico (una vez cada 10 minutos, sin nombres); `avisos/reglas-seguridad.ts` suma avisos
  de listas completas, exportaciones fuera de horario y volumen por hora; migración 182 (`sistema.auditoria` no admite cambios
  ni borrados; `tools/limpiar-datos.mjs` abre el candado en su transacción); guía `docs/plan-incidentes.md`.
- Corrección: un mes que no existe (por ejemplo «2026-13») da 400 y no un error 500 en Honorarios, Nómina y cobros de empresas.
  La prueba del flujo 15 lo destapó al empezar 2027. Prueba `meses-validos.test.ts`.
- Seguridad (auditoría por niveles, Nivel 5): el despliegue comprueba `/api/health` antes de etiquetar la versión;
  `tools/avisos-paquetes.mjs` revisa cada lunes los paquetes de producción; `.github/dependabot.yml` solo para fallas; imágenes del
  visor con versión fija; guía `docs/rotacion-claves.md`.
- Seguridad (auditoría por niveles, Nivel 4): `agenda/avisos/apartar.ts` aparta cada recordatorio y cada resumen diario antes
  de enviarlo; los pedidos del asistente del informe salen sin los datos del paciente (hoy en `ia/tapar-clinico.ts`, que suma
  a las demás personas nombradas); `lib/tope-envios.ts` pone tope por hora al envío de documentos; mensaje neutro en el tope de reservas en línea.
- Seguridad (auditoría por niveles, Nivel 3): `sinFormula` (`packages/shared/src/csv.ts`) en todas las exportaciones CSV;
  `sinMetadatos` (`lib/metadatos.ts`) dentro de `guardarArchivo` y Gasto Express (JPG, PNG y WEBP, conserva la orientación);
  `sandbox` en las vistas previas y `resumenError` en los registros del panel y las cifras.
- Firma autorizada (migración 181, `clinico.medico_autorizados`): `exigirFirma(q, medico)` de `medicos/autorizados.ts` revisa quién emite en
  certificados, docmed, evaluaciones, notas, informes y adendas de PACS y el cierre de la consulta. Autorizan el propio médico o
  el superadministrador en `/api/medicos/:id/autorizados`. Pruebas `medicos-autorizados.test.ts` y flujo 79.
- Seguridad (auditoría por niveles, Nivel 2): al vencer un bloqueo los fallos se cuentan desde cero (`acceso/bloqueo.ts` y
  `fantasma.ts`); `validacion/pase.ts` limita también por documento (10 al día); aviso de `DOSFA_CLAVE` al arrancar y en
  Configuración › Seguridad (`faltaClave2fa`). Prueba `seguridad-nivel2.test.ts`.
- res-2: copia de respaldos y archivos en OneDrive (`modulos/respaldos/nube/`, migración 180, flujo 78 con
  `tools/simulador-onedrive.mjs`). `iniciar`/`completar` del login de Microsoft aceptan `onedrive` (pase de un solo uso). Env nuevas solo para
  pruebas: `MICROSOFT_LOGIN_URL` y `GRAPH_BASE_URL`. Detalle en `docs/plan-respaldos.md` §8.
- Seguridad (auditoría por niveles, Nivel 1): las rutas de `auth/` y `publico/` leen el JSON con `leerObjeto` (tope de 20 KB; 60 KB en
  las llaves de acceso), con prueba `cuerpo-publico.test.ts`. Paquetes al día: Next 15.5.31, node-forge 1.7, domutils 4.1,
  fflate 0.8.4, dompurify 3.5.3 y mysql2 3.27.

## 31-dic-2026
- Seguridad (auditoría por niveles, Nivel 0): `tareas-programadas.yml` escribe solo el código HTTP; `/api/health` da el detalle en
  producción únicamente al propio servidor o con `X-Cron-Key` (prueba `health-detalle.test.ts`); comentario de `lector-mrz.ts` sin
  número de ejemplo.
- Configuración › Communication Hub: `clavesSmtp(host)` en `hub/claves.ts` (no en shared: el JS inicial está en su tope) dice qué es Usuario y
  Contraseña por servidor (Mailjet = API Key / Secret Key, SendGrid = apikey, Resend = resend…) y va entre paréntesis en
  la etiqueta, con «dónde se consigue» de ayuda; `dondeSeConsigue` da la ayuda de SMS y WhatsApp.
  `PRESETS_SMTP` suma Mailjet y Resend y Smtp.tsx usa esa lista. `Campo` del hub nace de solo lectura y se abre al tocar
  o enfocar: Chrome ignoraba `autocomplete="off"` y metía el Gmail del usuario en Usuario SMTP.
- PACS map-6b: `descargarDia` (pacs/pdf/archivo.ts) une con pdf-lib los PDF de `/api/pacs/envio` (firmados del mismo
  día del paciente), en el menú del estudio. Agenda: `exigirDopplerDelMapeo` devuelve los pares y el tiempo del mapeo
  pasa a su Doppler (fila del mapeo en 0, como ya ignora `disponibilidad.ts`); el formulario calcula igual con
  `op.estudios[].vascular`. El correo al paciente ya mandaba juntos los informes del mismo día.
- PACS map-6 (Carlos, 31-dic: «Procede» a D1 dos informes, D2 mapeo por sistema, D3 solo avisar): migración 178
  (`items.vascular_region`/`vascular_sistema`, `lineas.linea_padre_id`, relleno por nombre). Pareo puro en shared
  `pacs/mapeo-pareo.ts`; al emitir, `ventas/mapeoLineas.ts` pega cada mapeo a su Doppler (409 `mapeo_sin_doppler`,
  salvo el mapeo «Por facturar»); Agenda igual (`agenda/mapeo.ts`); `habilitaMapa` usa `linea_padre_id` (facturas
  viejas sin pareo: como antes) y fija los sistemas; firmar sin el mapa cobrado pide `mapa_confirmado`;
  `pacsDesdeCita` excluye los mapeos. Informe: Claude Doc del hilo «Optimizar flujo de Doppler y mapeo».

## 30-dic-2026
- Producción: `.github/workflows/tareas-programadas.yml` llama a `/api/cron/agenda` cada 30 min y a `/api/cron/padron`
  los lunes con `X-Cron-Key` (secreto `CRON_SECRET` del repositorio; sin él se salta). Se puede lanzar a mano.
- Rendimiento: íconos del kit unidos con `tools/iconos-un-trazo.mjs` (1.603 → 752 elementos SVG en 438 íconos). Solo se
  juntan las piezas a ≥ 3 unidades de distancia: un path único con cruces (la «x») Chrome lo suaviza distinto. Comparado
  píxel a píxel a 16/24 px, 1× y 2×. Volver a correrlo si cambia el diccionario.
- Rendimiento: `bloques-diferidos` pasa a `tokens-kit-piezas.css` (excluye Dock, barra fija, autocompletar abierto y
  `data-sin-diferir`) y se usa en Configuración (panel de sección), Resumen del paciente y cajas de la ficha del médico;
  nueva `filas-diferidas` en las filas de `Tabla` del kit desde la 13.

- Nuevo: Novedades (`/novedades`), pedido de Carlos. Fuente única `docs/novedades.md`, empaquetada con `?raw` en su
  propio trozo; aviso en la campana y en el menú de la cuenta con lo publicado desde la última visita (fecha por usuario
  en localStorage). La pestaña Novedades de la ayuda usa la misma fuente y se quita `NOVEDADES_AYUDA`. Sin migración.
  Regla nueva en CLAUDE.md: cada PR visible agrega su línea en `docs/novedades.md`.

## 27-dic-2026
- Nuevo en Nómina › Ponche: «Enlace para la tableta». Cada sede tiene su enlace con código QR; la tableta lo abre a pantalla
  completa, sin iniciar sesión, y los empleados marcan con PIN y foto. Se puede cambiar o quitar, y el anterior deja de servir.
- Arreglo en Ponchar: el teléfono ya puede leer la ubicación. El sitio la tenía bloqueada y ninguna marca del teléfono pasaba.

## 25-dic-2026
- Nuevo en Certificados: en el laboral con reposo, las fechas y el diagnóstico pasan solos al texto. Si se corrige a mano y ya no
  coincide con los campos, avisa antes de firmar.
- Arreglo en Consultorio (cierre del módulo): borrar la fecha ya no tumba la consulta ni pierde lo escrito, un segundo Enter no
  agrega un diagnóstico que nadie eligió, «Atender siguiente» salta a quien no está registrado y el próximo control se aparta
  con el médico de la consulta.
- Arreglo en todo Ecognia: salir de una pantalla con algo sin guardar siempre pregunta, también con una ventana encima, y un
  buscador ya no cambia solo lo que se eligió.
- Arreglo en Certificados: «no presenta síntomas y está apto para viajar» ya no pasa en un certificado «No apto».
- Cambio en todo Ecognia: una fecha obligatoria ya no ofrece «Borrar» en su calendario.
- Arreglo en Certificados: la API rechaza lo mismo que la ventana (sin médico, datos sin llenar, signos imposibles).
- Cambio: las ventanas de Receta, Órdenes y Certificado usan el diseño del resto de Ecognia (twm-docmed-emitir). Preguntan
  antes de perder lo escrito, marcan en rojo lo que falta y revisan los signos fuera de rango.
- Arreglo en Certificados: un certificado de viaje «No apto» ya no se puede emitir con el texto que dice «apto para viajar»,
  ni uno laboral con datos sin llenar entre corchetes, y el escolar decía «condicionos» en vez de «condiciones».
- Nuevo: panel de Recepción con cinco tarjetas: llegadas y sala, por cobrar antes de atender, confirmar las citas de mañana,
  riesgo de no venir y tareas (con-7). Se marca la llegada y se confirma sin salir de Inicio. Sin migración.
- Arreglo en la Agenda: marcar la llegada solo vale para las citas de hoy.
- Nuevo: el superadministrador elige qué tarjetas del panel ve cada usuario, y las de cada perfil en Gestión de usuarios ›
  Paneles por perfil (con-6). Migración 151 (se aplica sola).
- Cambio: quien está unido a la ficha de un médico entra directo a su panel «Mi consulta», sin que haya que fijárselo.
- Arreglo en Gestión de usuarios: una cuenta sin su origen anotado no salía en la lista.
- Cambio: el panel de Inicio del médico trae solo lo suyo en seis tarjetas (por atender, en consulta, seguimientos, por
  firmar, su agenda y sus cifras) y «Atender siguiente» (con-5). Sin migración.
- Nuevo: en el Consultorio se emiten la receta, la orden, el referimiento y el certificado sin salir de la consulta, más dos
  documentos nuevos: licencia médica y constancia de asistencia (con-4). Migración 150.
- Cambio: al recetar de nuevo un medicamento que el paciente ya toma, el anterior pasa a su historia.
- Nuevo: Consultorio (con-1 a con-3). El médico ve sus pacientes del día, las consultas abiertas, los controles que siguen
  y las finalizadas; con «Atender» abre la consulta en una sola página, que se guarda sola, y al finalizar se completa la
  cita y sigue el próximo de la sala. Cada médico ve solo lo suyo. Migración 149 (dos permisos).
- Arreglo en Historia clínica: cerrar una consulta con medicamentos, o agregar un tratamiento, daba error si el número de
  la ficha del médico no coincidía con el de un usuario.
- Dos pestañas o equipos que escriben la misma consulta ya no se borran lo escrito, y un guardado tardío no reabre una
  consulta finalizada.

## 23-dic-2026
- Cierre de la base común del plan de interfaz (Parte A: ui-1 a ui-6). La pastilla con un número pasa a llamarse `Conteo` y la del menú `ConteoMenu`, para no confundirlas con `Contador` del kit (el número animado). Sin cambios a la vista. Sigue la Parte B, módulo por módulo, empezando por Nómina.

## 22-dic-2026
- Nuevo: «Capturar desde el equipo» en el estudio, con una capturadora USB, para los equipos sin DICOM: imágenes y clips de hasta 60 s (pacs-d5a).
- Nuevo: la lista de PACS avisa si el puente con los equipos deja de responder, se atasca o deja imágenes sin asignar (pacs-d3d).
- Nuevo: las medidas del ecógrafo (DICOM SR) llegan al informe y llenan los campos de la plantilla con un toque (pacs-d3c). Migración 147.
- Nuevo: los clips del ecógrafo llegan en video MP4 y se reproducen en el visor del estudio (pacs-d3b). Migración 146.
- Nuevo: «Imágenes sin asignar» en PACS (pacs-d3), agrupadas por estudio, con «Asignar a estudio» y «Descartar». Al dar
  de alta un equipo entran solas sus imágenes que esperaban. Si el equipo no manda el número, se une por el número
  escrito en el ID del paciente y hay que «Confirmar paciente» antes de firmar. El mini PC se vincula con un código de
  10 minutos. Migración 145.
- Nuevo: el puente PACS para cualquier equipo DICOM (pacs-d2). En `tools/puente-pacs/` está el mini PC listo para
  instalar con Docker: recibe las imágenes de cualquier marca, le da al equipo la lista de pacientes y las manda solas al
  estudio. En Configuración › PACS › «Equipos de imágenes» se da de alta cada equipo por su AE Title. Migración 144.
- Nuevo: base del puente con los equipos de imágenes (pacs-d1). Ecognia ya puede dar la lista de trabajo al ecógrafo y
  recibir sus imágenes por medio del puente de la clínica: une cada imagen al estudio solo si coinciden el número y el
  ID del paciente, y lo dudoso queda en «Imágenes sin asignar». En Configuración › PACS se crea y se revoca la clave del
  puente. Migración 143. Todavía no llega nada: falta instalar el puente (pacs-d2).
- Nuevo: hallazgo crítico con aviso registrado (pacs-m2). En el informe se marca «Hallazgo crítico» con una línea; al
  firmar, el estudio abre «Avisar hallazgo crítico» (llamar, WhatsApp o correo al médico del directorio) y se registra a
  quién se avisó, por qué medio y cuándo. Hasta entonces sale en la campana, en la bandeja («Críticos sin avisar») y,
  a los 60 minutos, se avisa por correo al administrador. Todo queda en la bitácora.
- Nuevo: adenda firmada aparte (pacs-m2). Con el informe firmado, «Agregar adenda» suma una nota que el médico firma; sale
  debajo del informe en el PDF con su fecha y su firma, sin cambiar el informe. La página del QR la menciona (sin el texto).
- Nuevo: paletas en el diseño de la hoja (pl-pacs3). El estilo de una pieza se guarda con nombre y sirve en todas las
  hojas del centro («Aplicar a esta pieza»). También se copia el estilo de otra pieza y se quitan todos los estilos de
  una vez.
- Nuevo: diseño de la hoja de imágenes de PACS (pl-pacs2). En Plantillas › Diseño de la hoja › Imágenes se arma la hoja
  del collage: de siempre es solo la imagen, y el membrete, el título, la ficha y el pie se agregan si se quieren, con
  estilo por pieza. Sale horizontal o vertical según el collage. También se elige con qué empieza cada collage nuevo: separación, margen, borde, fondo y rótulos con
  el número, el lado del estudio y la fecha, con su letra y su color. Nace apagado («Usar el diseño nuevo»).
- Nuevo: estilo por pieza en el diseño de la hoja (pl-pacs1). En Plantillas › Diseño de la hoja se toca una pieza en
  la vista previa (o se elige en la lista) y se le pone fondo, color de letra y de títulos, borde fino o doble,
  esquinas, relleno, franja propia, tamaño, peso y alineación de la letra. Avisa si la letra queda con poco contraste
  (menos de 4,5:1) y lo pregunta antes de guardar. Sirve para recetas, PACS, evaluación y médico-legales; lo que no se
  toca sale igual que antes.
- Nuevo: mapa vascular del abdomen (map-5). Aorta y ramas, renales, ilíacas, un paso «Diámetros» que propone ectasia o
  aneurisma (SVS 2018), portal y hepáticas, cava y pélvico; propone la estenosis renal (VPS y cociente), la de las
  mesentéricas (Moneta), la hipertensión portal y la congestión pélvica. Pasa al informe y sale en la hoja impresa.
- Nuevo: mapa vascular de miembros superiores con el mapeo para fístula de hemodiálisis (map-4). Cada lado mide
  cefálica, basílica, radial y braquial; el sistema dice qué punto cumple (KDOQI 2019) y propone el acceso. Pasa al
  informe y sale en la hoja impresa con su tabla.
- Nuevo: mapa vascular del cuello (map-3). Recorre carótidas, grosor íntima-media, vertebrales y yugulares; propone
  el grado de la carótida interna según la SRU (2003) y el robo de la subclavia. Pasa al informe y sale en la hoja
  impresa con su dibujo.
- Nuevo: el mapa vascular sale en la hoja impresa del informe y en el correo (dibujo, tabla y leyenda). El mapeo
  agregado sin estar en la orden queda «Por facturar» en Caja y en la Agenda, y el informe no se entrega hasta
  cobrarlo (map-2b).
- Nuevo: mapa vascular de miembros inferiores en pantalla (map-2a): recorrido por etapas, dibujo con capas y
  «Pasar al informe».
- Nuevo: base del mapa vascular (map-1): catálogo arterial y venoso, cálculos con su criterio, tabla con versiones
  y el servicio «Mapeo vascular» en Ítems.
- Cambio: el informe de PACS dice «informe médico» en el correo, el PDF y las pantallas (Carlos).
- Nuevo: el asistente usa informes firmados parecidos (anónimos) como ejemplo de estilo, y en IA y APIs se mide contra
  el banco de 30 casos antes de cambiar de modelo (ia-inf-4).
- Nuevo: «Lo que recuerdo» del asistente del informe (preferencias tuyas y de la clínica; aprende solo con tu
  confirmación) y su biblioteca de guías (TI-RADS, BI-RADS, SRU…), que la IA consulta y cita (ia-inf-3).
- Nuevo: el asistente del informe de PACS tiene «Redactar», «Con hallazgo» y «Revisar»; lo que propone se ve con
  «Ver cambios» y solo entra al informe con «Insertar»; las correcciones de «Revisar» se aplican de a una (ia-inf-2).
- Nuevo: Configuraciones › Inteligencia › IA y APIs (Claude, ChatGPT o Gemini, con su clave y modelo); el asistente del
  informe sigue instrucciones de experto, nunca inventa medidas (llegan como campos) y tiene su banco de 30 casos (ia-inf-1).
- Nuevo: plantillas de PACS con variante normal/patológica ligada (se pasa en el informe conservando lo llenado),
  versiones con «Restaurar» y uso de cada plantilla (inf-3b).
- Nuevo: frases rápidas «/» en el informe de PACS (Plantillas › Frases rápidas) y aviso de campos vacíos o fuera de
  rango antes de firmar (inf-4).
- Nuevo: las plantillas de PACS se escriben en la misma hoja del informe, con constructor de campos (lista, número
  con mm/cm y rango, medida 3D con volumen, texto, dato); se quitó el editor Quill de PACS (inf-3).

## 21-dic-2026
- Nuevo: hoja única del informe de PACS con títulos fijos, campos con Tab (mm ↔ cm, volumen), índice y barra
  como Word; «Técnica empleada» sin «radiológica» (inf-2).
- Nuevo: base de los campos del informe de PACS (unidades mm/cm, volumen, hoja única ↔ 4 secciones; al firmar los
  campos quedan como texto) (inf-1).
- Cambiado: PACS parte B en Tailwind (informe, plantillas, nuevo estudio, historia, IA, collage); subida a 280 ms;
  Quill en la capa base (#497).

## 20-dic-2026
- Nuevo: los 14 documentos de base (`AGENTS.md`, `docs/PRD.md` … `docs/CHANGELOG.md`) y su análisis
  (`docs/base-documentos.md`).

## 19-dic-2026
- Nuevo: plan Tailwind por módulo y regla de migrar al pasar (#493).
- Nuevo: PACS envío completo de imágenes: collages, todas o solo el informe, tope de 20 MB y enlace seguro (#492).
- Nuevo: PACS lo firmado queda fijo: lado, bloqueo, QR por versión, PDF marcado (#491).
- Cambiado: 24 px entre las secciones de la página (#490); doc-cierre (#489); diseño de la hoja de médico-legales,
  informe PACS y evaluación (#486–#488).

## 18-dic-2026
- Nuevo: motor de documentos por bloques y certificados con él (#476, #477); recetas y órdenes con el motor (#485).
- Nuevo: correos al paciente editables en Plantillas › Correos (#478–#480).
- Nuevo: validación pública `/validar/:codigo`, ticket de acceso de la visita y portal del paciente (#481–#483).

## 17-dic-2026
- Nuevo: red neuronal en la reserva (#475); cierre de Nómina y honorarios (#466–#472).
- Arreglado: el autollenado del navegador ya no sombrea los campos (#474).

## 13–16-dic-2026
- Nuevo: Nómina completa (conceptos, préstamos, quincenas, banco, declaraciones, regalía, vacaciones, salidas), Ponche
  (horarios, geocerca, kiosco con PIN) y reserva en línea v2 con consentimiento Ley 172-13.
- Nuevo: agentes de funcionalidad (probador-botones, auditor-contratos, reparador-funciones, escritor-pruebas-modulo).

## Qué falta por reforzar
1. **No hay versiones** (v1.0, v1.1…): se publica por PR. Si se vende como SaaS, conviene numerar versiones.
2. Agregar la entrada del día en cada PR que se fusiona (puede hacerlo la IA al cerrar la ronda junto con el traspaso).
