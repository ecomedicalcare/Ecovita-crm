# Mapa de datos personales de Ecognia · sl-0

> **BORRADOR TÉCNICO — requiere revisión de un abogado dominicano antes de usarse o publicarse.** No es asesoría legal.
> Sale del código al 29-nov-2026: migraciones `sql/pg/001` a `079`, `apps/api/src/modulos`, los crons de `app/api/cron` y
> las integraciones. No contiene datos de pacientes: solo nombres de tablas y columnas. Las bases legales y los plazos
> remiten a [`marco-legal.md`](marco-legal.md). Alimenta el registro de tratamientos de sl-6.

**Leyenda:**
- **S** = dato sensible de salud (Ley 172-13, arts. 6 y 76).
- **F** = firma o dato biométrico de identificación.
- **Responsable:** la empresa de Mi empresa (`{empresa}`, `{rnc}`), según la decisión 1 del plan.
- «Superadmin» tiene todos los permisos.

## 1. Inventario por área
### 1.1 Pacientes y citas
| Área (tabla · módulo) | Datos | Finalidad · base | Quién lo ve | Se comparte con | Conservación propuesta |
|---|---|---|---|---|---|
| **Ficha del paciente** (`clinico.pacientes` · `modulos/pacientes`) | Nombre, sexo, fecha de nacimiento, cédula o pasaporte, nacionalidad, teléfonos, correo, dirección, foto, notas, etiquetas, empresa, cargo y área (029); menor y **tutor** (nombre, parentesco, cédula, teléfono) | Identificar y contactar para la atención · art. 78 y art. 27 (relación profesional) | `puede_ver_pacientes`; editar con `puede_editar_pacientes`; borrar con `puede_eliminar_pacientes` (solo a la papelera) | Empresa en convenio (si la tiene), ARS, DGII (si factura a su nombre) | Mientras exista el expediente (indefinido, reglamento 8.3). Si pide cancelar: **bloqueo** (art. 15) |
| **Seguro** (`clinico.paciente_seguros` · `modulos/seguros`) | ARS, plan, número de afiliado, vencimiento | Autorizaciones y reclamos · Ley 87-01 (por confirmar) | Agenda y Finanzas (`puede_ver_facturas`) | **ARS** | 10 años, como lo fiscal |
| **Citas** (`agenda.citas`, `cita_estudios`, `cita_pagos`, `historial_citas`, `cita_series` · `modulos/agenda`) | Nombre, cédula, teléfono, correo, dirección, nacimiento, sexo, **estudio pedido (S)**, médico, notas, mensaje del contacto, IP de la reserva web, pagos | Agendar y cobrar · art. 78 y art. 27 | `puede_ver_citas`, `puede_crear_citas`, `puede_editar_citas`, `puede_cancelar_citas` | Correo, WhatsApp y SMS (avisos, §2) | Las citas son parte del expediente (indefinido); los pagos, 10 años |
| **Cita en línea** (`app/api/publico/cita`) | Los mismos datos, más la imagen de la receta (**S**). Hoy **no se guarda**: solo se anota que la adjuntó | Reserva del paciente · consentimiento (art. 5.4) | Público con captcha y límite | Turnstile o reCAPTCHA (EE. UU.) | — |
| **Lista de espera y sala** (`agenda.lista_espera`, `sala_turnos`, `sala_llamados`, `turnos_pantalla`) | Nombre, teléfono, correo, **estudio (S)**; nombre en la pantalla de sala | Organizar la atención | Agenda | La pantalla de sala la ve el público presente | 1 año (propuesta) |
| **Avisos enviados** (`sistema.notificaciones_log`, `agenda.recordatorios_enviados`, `cita_recordatorios`) | Teléfono o correo, **texto enviado (con el estudio, S)**, estado, ID del mensaje | Prueba del aviso | `puede_enviar_recordatorios`, `puede_cfg_notificaciones` | Wati, Meta, Twilio, SMTP o Brevo | 2 años (propuesta) |

### 1.2 Clínico
| Área (tabla · módulo) | Datos | Finalidad · base | Quién lo ve | Se comparte con | Conservación propuesta |
|---|---|---|---|---|---|
| **Historia clínica** (`clinico.historias_clinicas`, `hc_consultas`, `hc_alergias`, `hc_antecedentes_*`, `hc_signos_vitales`, `hc_tratamientos`, `hc_vacunas`, `hc_adendas` · `modulos/historia`) | **S:** grupo sanguíneo, antecedentes, alergias, motivo, enfermedad actual, examen físico, diagnósticos CIE-10, plan, signos vitales, vacunas, **notas privadas**. También ocupación, estado civil, **religión**, nivel educativo, contacto de emergencia y acompañante | Atención · art. 78, Ley 42-01 art. 28 i) | `puede_ver_historia_clinica`; crear y editar con `puede_crear_historia_clinica` y `puede_editar_historia_clinica` | Nadie por sistema. ARS o autoridad a pedido (reglamento 7.5) | **Indefinido** (reglamento 8.3 y 7.6.2). La religión: ¿hace falta? (marco 2.2) |
| **Evaluaciones médicas** (`clinico.evaluaciones`, `evaluacion_historial`, `evaluacion_archivos` · `modulos/evaluaciones`) | **S:** antecedentes personales y familiares, examen, pruebas, laboratorio, diagnósticos, **aptitud**; motivo del viaje (turismo, trabajo, migración); archivos adjuntos | Certificar la aptitud · art. 78. Si la pide la empresa: **consentimiento (art. 28)** | `puede_ver_evaluaciones`, `puede_crear_evaluaciones`, `puede_eliminar_evaluaciones` | **Empresa en convenio** (correo, §1.4); IA si se usa «Extraer con IA» | Indefinido; los adjuntos de laboratorio, 10 años |
| **Notas de evolución** (`clinico.notas_evolucion`, `_adendas`, `_adjuntos` · `modulos/notas`) | **S:** SOAP, signos vitales, dolor, glucemia, adjuntos | Seguimiento · art. 78 | `puede_ver_evaluaciones` (por confirmar), `puede_cfg_notaevolucion` | — | Indefinido |
| **PACS: estudios e informes** (`pacs.estudios`, `informes`, `informes_versiones`, `entregas` · `modulos/pacs`) | **S:** modalidad, región, indicación clínica, informe, médico que interpreta; entregas (método y destino) | Diagnóstico por imágenes · art. 78 | `puede_ver_pacs`, `puede_crear_pacs`, `puede_editar_pacs`, `puede_informar_pacs`, `puede_subir_pacs`, `puede_eliminar_pacs` | Paciente o médico por enlace con token y vigencia de 90, 180 o 365 días (`pacs/informe/verificar.ts`) | Informe: indefinido |
| **PACS: imágenes** (`pacs.archivos`, en `ARCHIVOS_DIR`) | **S:** imágenes y anotaciones | Igual | Igual | Por el enlace firmado | **10 años como mínimo** (reglamento 7.6.2). La retención del código pone **60 meses** por defecto (`pacs/retencion/ajustes.ts`) |
| **PACS: asistente de IA** (`pacs.ia_mensajes` · `pacs/ia`) | **S:** tipo de estudio, modalidad, región, **indicación clínica, sexo, edad**, borrador del informe y el chat. No envía nombre ni cédula | Ayudar a redactar el informe · art. 78 y **art. 80 (transferencia)** | `puede_informar_pacs`, con límite diario | **Anthropic (Claude) o Google (Gemini)**, EE. UU.; el chat usa la búsqueda web del proveedor | Mientras el estudio exista |
| **Documentos médicos** (`documentos.recetas`, `indicaciones`, `*_medicamentos`, `*_envios` · `modulos/docmed`) | **S:** diagnóstico, CIE-10, medicamentos, instrucciones; destino de cada envío | Prescribir · art. 78 | `puede_ver_indicaciones`, `puede_crear_indicaciones`, `puede_imprimir_indicaciones` | Paciente o tutor por correo, WhatsApp o SMS (enlace y PDF); validación por QR con datos parciales | Indefinido (son parte del expediente) |
| **Certificados** (`documentos.certificados`, `certificado_historial`, `certificado_envios` · `modulos/certificados`) | **S:** diagnóstico, reposo, aptitud, signos vitales, texto propio; QR, huella del PDF | Certificar · art. 78 | `puede_ver_certificados`, `puede_crear_certificados`, `puede_editar_certificados`, `puede_anular_certificados` | Paciente, empresa y quien verifica el QR; **Google Translate** (texto a traducir, EE. UU.) | Indefinido |
| **Médico-legales y consentimientos** (`documentos.medico_legales`, `medico_legal_eventos` · `modulos/medicolegal`) | **S + F:** procedimiento, **firma del paciente, del médico y del testigo** (imágenes), firmante, cédula, parentesco, IP, navegador, tiempo de lectura, huella e historial | Consentimiento informado (Ley 42-01 art. 28 h; reglamento) y prueba (Ley 126-02 art. 10) | `puede_ver_documentos_legales`, `puede_crear_documentos_legales`, `puede_eliminar_documentos_legales`, `puede_cfg_legales` | Validación pública por QR | **Indefinido**: no se destruyen (reglamento 7.6.3) |

### 1.3 Personal y médicos
| Área (tabla · módulo) | Datos | Finalidad · base | Quién lo ve | Se comparte con | Conservación propuesta |
|---|---|---|---|---|---|
| **Médicos** (`clinico.medicos`, `medico_horarios`, `medico_ausencias` · `modulos/medicos`) | Nombre, cédula, nacimiento, exequátur, CMD, teléfonos, correo, dirección, foto, **firma y sello (F)**, horarios y ausencias | Firmar documentos y agendar · art. 27 (relación profesional) | `puede_ver_medicos`, `puede_editar_medicos`, `puede_crear_medicos` | Firma y sello incrustados en los PDF y, si se activa, en la verificación pública | Mientras dure la relación y lo que duren los documentos que firmó |
| **Usuarios** (`seguridad.usuarios`, `usuario_permisos`, `usuario_preferencias`, `usuario_panel` · `modulos/usuarios`, `perfil`) | Usuario, correo, cuenta de Google, hash de la contraseña, nombre, teléfono, foto, bio, especialidad, exequátur, rol, último acceso e IP, **secreto 2FA y códigos de respaldo**, notas internas | Acceso y seguridad · art. 27 y art. 5.5 | `puede_gestionar_usuarios`, `puede_ver_sesiones`; cada uno ve su perfil | Google (inicio de sesión, si lo usa) | Papelera de 90 días (`usuarios/papelera.ts`) y luego borrado. **Propuesta:** conservar el nombre mientras exista lo que firmó o registró |
| **Sesiones y accesos** (`seguridad.sesiones`, `intentos_acceso`, `dispositivos_confianza`, `tokens`, `cambios_password`, `limites`) | IP, navegador, usuario intentado, motivo del fallo, dispositivos | Seguridad · art. 5.5; Ley 53-07 | `puede_ver_sesiones`, `puede_configurar_sistema` | — | **Sin purga hoy.** Propuesta: 1 año (90 días como mínimo, Ley 53-07 art. 56). `limites`: 1 día (`lib/limites.ts`) |
| **Vendedores** (`finanzas.vendedores`) | Usuario, nombre, empleado | Comisiones | Finanzas | — | 10 años |
| **Nómina** | Aún no existe (`docs/plan-nomina.md`) | — | — | Hay que revisar este mapa cuando se construya | — |

### 1.4 Salud ocupacional
| Área (tabla · módulo) | Datos | Finalidad · base | Quién lo ve | Se comparte con | Conservación propuesta |
|---|---|---|---|---|---|
| **Empresas** (`ocupacional.empresas` · `modulos/empresas`) | Datos de la empresa y de su contacto (la Ley 172-13 no aplica a las personas jurídicas, art. 4) | Convenio | `puede_ver_empresas`, `puede_crear_empresas` | — | Mientras dure el convenio, más 10 años de lo fiscal |
| **Reportes de salud** (`ocupacional.reportes_salud`, `rs_seguimiento`) | **S** agregados: índice, evaluados, prioritarios; el seguimiento es individual | Salud ocupacional · **consentimiento del trabajador (por confirmar, A11)** | `puede_ver_reporte_salud`, `puede_descargar_reporte_salud` | **Empresa empleadora**; validación pública sin pacientes | 10 años (propuesta) |
| **Correos a empresas** (`ocupacional.correos_enviados`) | Destinatarios, asunto, **evaluaciones adjuntas (S)** | Entregar resultados | `puede_enviar_reportes_email` | **Empresa empleadora** por SMTP o Brevo | 5 años (propuesta) |

### 1.5 Finanzas, fiscal y otros
| Área (tabla · módulo) | Datos | Finalidad · base | Quién lo ve | Se comparte con | Conservación propuesta |
|---|---|---|---|---|---|
| **Ventas, facturas y caja** (`ventas.*`, `finanzas.facturas`, `factura_items`, `factura_pagos`, `caja_sesiones`) | Cliente (nombre, RNC o cédula, correo), **servicio facturado (puede revelar el estudio, S)**, montos y pagos | Facturar · **obligación legal** (art. 27; Ley 11-92, Ley 32-23) | `puede_ver_facturas`, `puede_crear_facturas`, `puede_anular_facturas`, `puede_supervisar_caja` | **DGII** (e-CF: comprador y nombre del ítem, `fiscal/ecf/xml.ts`); cliente por correo o WhatsApp (`ventas.envios`) | **10 años** desde la operación |
| **e-CF** (`finanzas.ecf_envios`, `ecf_certificacion`, `ecf_secretos`) | XML firmado, código de seguridad; certificado digital cifrado con `ECF_CLAVE_CIFRADO` | Igual | `puede_ver_finanzas` | **DGII** (`ecf.dgii.gov.do`) | 10 años |
| **ARS** (`finanzas.ars`, `ars_reclamos`, `ars_lotes`, `ars_tarifas`) | Paciente, afiliado, autorización, fecha del servicio, monto, glosas | Cobrar a la ARS · Ley 87-01 (por confirmar) | `puede_ver_facturas`, `puede_ver_contabilidad` | **ARS** (factura por lote con el detalle de cada paciente, `seguros/lotes.ts`) | 10 años |
| **Conversaciones** (`sistema.conversaciones`, `conversacion_mensajes` · `modulos/conversaciones`, eco-8b, apagada de fábrica) | Nombre de perfil, teléfono o identificador de Meta y lo que el paciente escriba (puede ser **S** aunque se le pide no hacerlo) | Contestar y reservar · lo inicia el paciente | `puede_atender_conversaciones` | **Meta** (WhatsApp, Instagram y Messenger), EE. UU. | 90 días |
| **Contactos y padrón** (`finanzas.contactos`, `padron_rnc`) | Proveedores y clientes: RNC, teléfono, correo, persona de contacto; padrón público de la DGII | Compras y validar RNC · fuente pública (art. 27) | Finanzas | Se descarga de la DGII (cron `padron`) | Contactos: 10 años; padrón: se reemplaza |
| **Gastos y Gasto Express** (`contabilidad.gastos` · `modulos/gastoexpress`) | Proveedor, RNC, NCF, foto del comprobante | Contabilidad · obligación legal | `puede_usar_gasto_express`, `puede_registrar_gasto_express`, `puede_ver_contabilidad` | **IA** (foto o dictado del comprobante) | 10 años |
| **Inventario por cita** (`inventario.consumos_cita`) | Insumos usados en una cita (indirectamente **S**) | Costos | `puede_ver_inventario` | — | 10 años |
| **Bitácora** (`sistema.auditoria` · `configuracion/bitacora.ts`) | Usuario, módulo, acción, descripción, **antes y después** (puede copiar datos S), IP, navegador | Prueba y seguridad · art. 5.5 y art. 13 | `puede_ver_logs` | — | **No se borra nunca** (decisión del código). Propuesta (decisión 4): 5 años, o lo que dure el expediente si guarda datos clínicos |
| **Copia desde el CRM** (`sistema.archivos_copiados`, `migracion_corridas` · `modulos/migracion`) | Rutas y huellas de archivos clínicos copiados | Migración | Superadmin | — | Hasta el corte, más 1 año |
| **Configuración** (`sistema.configuracion`) | Claves de proveedores (SMTP, Wati, Twilio, Brevo, IA, Google) y datos de la clínica | Operar | `puede_configurar_sistema` y las `puede_cfg_*` | — | Mientras se usen |

## 2. Destinatarios y encargados
| Destinatario | Qué recibe | Dónde está en el código | País | Base (marco) | Qué falta |
|---|---|---|---|---|---|
| **ARS** | Afiliado, autorización, servicio y monto por paciente | `modulos/seguros` | RD | Ley 87-01 (por confirmar); reglamento 7.5 | Nombrarla en el aviso |
| **DGII** | e-CF con comprador e ítems | `modulos/fiscal/ecf` | RD | Obligación legal (art. 27) | Ítems genéricos si el nombre del estudio revela un diagnóstico (A5) |
| **Empresa en convenio** | Evaluaciones, certificados, reportes de salud | `modulos/empresas`, `reporte-salud`, `certificados` | RD | Art. 28: **consentimiento** | Consentimiento del trabajador en el alta ocupacional (A11) |
| **Laboratorios** | **Nada por el sistema** (no hay integración). Sus resultados llegan como adjuntos | — | — | — | Si se integran, revisar este mapa |
| **Correo** (SMTP de Configuraciones: Microsoft 365, Gmail o Brevo; correo 2 y 3) | Nombre, correo, estudio, fecha y PDF o enlace del documento | `modulos/comunicacion/correo.ts`, `proveedores.ts` | Según el proveedor (Brevo: UE; Microsoft y Google: varios) **por confirmar** | Art. 78 y art. 80 | Contrato de encargado y aviso |
| **WhatsApp** (Wati, Meta Cloud API, Twilio WhatsApp) | Teléfono, nombre, **estudio**, fecha, enlace al documento | `comunicacion/whatsapp.ts`, `agenda/avisos` | EE. UU. (Meta, Twilio); Wati **por confirmar** | Art. 80; política de Meta | **Opt-in** previo y baja (hallazgo H2) |
| **Meta, recepcionista** (WhatsApp, Instagram y Messenger, eco-8b) | Lo que el paciente y la clínica se escriben, y el enlace con el servicio y el turno | `modulos/conversaciones/meta.ts` | EE. UU. | Art. 80; lo inicia el paciente | Nombrada en el aviso de privacidad (2027.01.3) |
| **SMS** (Twilio, Vonage, Infobip) | Teléfono, nombre, estudio, fecha, enlace | `comunicacion/sms.ts` | Extranjero | Art. 80 | Igual |
| **IA** (Anthropic Claude, Google Gemini) | PACS: indicación, sexo, edad y borrador. Evaluaciones: **el documento entero** (con nombre). Gastos: comprobante | `pacs/ia`, `evaluaciones/ia.ts`, `gastoexpress/ia.ts` | EE. UU. | Art. 80 y secreto | Consentimiento o anonimización; contrato que impida entrenar con los datos (por confirmar con cada proveedor) |
| **Google Translate** | Texto del certificado a traducir (puede tener datos del paciente) | `certificados/google.ts` | EE. UU. | Art. 80 | Avisar que no se escriban nombres, o traducir solo las plantillas |
| **Captcha** (Cloudflare Turnstile o Google reCAPTCHA) | IP y señales del navegador en el login y la cita web | `modulos/acceso/captcha.ts` | EE. UU. | Seguridad (art. 5.5) | Nombrarlo en la política de cookies |
| **Hosting** (SmarterASP: IIS y PostgreSQL `pg1001.site4now.net`) | **Todo**: base de datos y `ARCHIVOS_DIR` | `docs/despliegue-smarterasp.md` | EE. UU., según la tarea; **por confirmar** el centro de datos en el contrato | Art. 80 y 5.5; reglamento 8.7 | Contrato, respaldos cifrados y prueba de restauración |
| **Autoridades** (tribunales, Ministerio Público, MISPAS) | Copia del expediente a pedido | — | RD | Reglamento 7.1.5; Ley 42-01 art. 150 | Procedimiento de requerimientos (sl-2) |

## 3. Datos que salen del país
Según la definición de la Ley 172-13 (art. 6), cada fila con país extranjero en §2 es una **transferencia internacional**
(art. 80):
1. **El hosting en EE. UU. hace que todo el CRM sea una transferencia.** Sin él no hay sistema, así que la base
   razonable es el art. 80 «necesaria para la ejecución de un contrato» o por razones médicas, más un aviso claro. Lo
   confirma el abogado.
2. Los avisos y documentos por correo, WhatsApp y SMS llevan datos de salud (el estudio y los enlaces).
3. La IA recibe datos clínicos seudonimizados (PACS) o el documento completo (Evaluaciones).
4. Google Translate y el captcha reciben poco, pero también salen del país.

## 4. Conservación propuesta (para la decisión 4 de Carlos)
| Tipo de dato | Plazo | Base | Cómo se aplica (ronda sl-6) |
|---|---|---|---|
| Expediente: HC, consultas, notas, evaluaciones, recetas, certificados, consentimientos y firmas | **Indefinido** | Reglamento 8.3, 7.6.2 y 7.6.3 | Sin borrado definitivo (como hoy). Si el titular lo pide: bloqueo |
| Imágenes PACS, analíticas, adjuntos de laboratorio | **10 años como mínimo** desde el estudio | Reglamento 7.6.2 | Subir el mínimo de `pacs_purga_meses` de 12 a 120 |
| Facturas, e-CF, asientos, gastos, ARS | **10 años** desde la operación | DGII, Consulta 18-2023 | Bloquear el borrado definitivo antes de 10 años |
| Identificación y contacto del paciente | Lo que dure su expediente | Accesorio del expediente | Bloqueo si pide cancelar |
| Avisos enviados (registro) | 2 años | Prueba (propuesta) | Purga por cron |
| Sesiones e intentos de acceso | 1 año (mínimo 90 días) | Ley 53-07 art. 56 (por confirmar) | Purga por cron |
| Bitácora | 5 años (propuesta del plan) | Prueba; art. 84 | Archivar en lugar de borrar si tiene datos clínicos |
| Usuarios dados de baja | Nombre y rol mientras existan sus registros | Integridad de la bitácora | Anonimizar en lugar de borrar del todo |
| Consentimientos de comunicaciones y bajas | Mientras dure la relación, más 5 años | Evidencia ([`marco-email-marketing.md`](marco-email-marketing.md) L4) | sl-4 |

## 5. Brechas que salen del código (solo se anotan; el código no se toca)
| Id | Qué se vio | Dónde | Riesgo | Propuesta |
|---|---|---|---|---|
| H1 | No hay ningún campo de consentimiento de privacidad ni de comunicaciones | `sql/pg/*` (búsqueda de «consentim», «acepta», «opt») | Alto: arts. 5.3, 5.4, 76 y 80 | sl-4 |
| H2 | Los avisos por WhatsApp y SMS incluyen `{estudio}` y salen por proveedores extranjeros | `agenda/avisos/plantillas.ts`, `docmed/envio.ts` | Alto: art. 80, política de Meta | Consentimiento aparte, o texto sin el estudio (decisión de Carlos) |
| H3 | Evaluaciones y reportes de salud se mandan a la empresa empleadora | `ocupacional.correos_enviados`, `reporte-salud` | Alto: art. 28 y Ley 42-01 art. 28 e) | Consentimiento del trabajador (A11) |
| H4 | El asistente de IA de PACS viene **encendido** de fábrica (`pacs_ia_activa` = true); el de Evaluaciones, apagado | `pacs/ia/asistente.ts`, `evaluaciones/ia.ts` | Medio: art. 80 | Que venga apagado hasta tener el aviso y el contrato |
| H5 | La retención de PACS admite desde 12 meses y propone 60 | `pacs/retencion/ajustes.ts` | Medio: reglamento 7.6.2 (10 años) | Mínimo de 120 meses |
| H6 | La bitácora guarda «antes y después» y no se borra nunca | `sistema.auditoria`, `configuracion/bitacora.ts` | Medio: copia datos de salud sin plazo | Plazo y archivo (decisión 4) |
| H7 | Sesiones e intentos de acceso sin purga | `seguridad.*` | Bajo | Purga a 1 año |
| H8 | No hay exportación de todos los datos de un titular ni bandeja ARCO | — | Alto: arts. 8 y 10 (5 y 10 días hábiles) | sl-5 |
| H9 | Google Translate recibe texto libre del certificado | `certificados/extra.ts` | Bajo | Aviso en la pantalla |
| H10 | «Extraer con IA» manda el documento completo, con nombre y cédula | `evaluaciones/ia.ts` | Medio | Aviso y consentimiento, o recortar los datos de identidad |
| H11 | `clinico.historias_clinicas.religion` se recoge sin un uso clínico claro | `010-historia.sql` | Bajo: art. 5.7 (no excesivos) y art. 75 | Quitarlo u ocultarlo (decisión de Carlos) |

## 6. Mantenimiento
- Cuando llegue un módulo que trate datos nuevos (Nómina, Communication Hub, email marketing, portal del paciente,
  integración con laboratorios), se agrega su fila en §1, sus destinatarios en §2 y su plazo en §4, y se avisa para
  versionar las políticas de sl-2.
- Se revisa cada trimestre contra `sql/pg` (las migraciones nuevas) y contra `grep fetch(` en `apps/api/src/modulos`
  (las integraciones nuevas).
