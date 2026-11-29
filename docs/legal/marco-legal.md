# Marco legal de Ecognia (República Dominicana) · sl-0

> **BORRADOR TÉCNICO — requiere revisión de un abogado dominicano antes de usarse o publicarse.** No es asesoría legal ni
> dice que Ecognia «cumple la ley»: dice qué pide cada norma, con su fuente, y qué hace o no hace hoy el CRM.
> Preparado el 29-nov-2026 para [`../plan-soporte-legal.md`](../plan-soporte-legal.md) (ronda sl-0). Lo del correo
> comercial (Ley 310-14 y Ley 172-13 arts. 5, 6, 8, 27, 71, 75-80 y 84) está en
> [`marco-email-marketing.md`](marco-email-marketing.md) y aquí solo se resume. El mapa de datos va en [`mapa-datos.md`](mapa-datos.md).

## 0. Fuentes leídas (todas consultadas el 29-nov-2026)
| Norma | Texto leído | Confianza |
|---|---|---|
| Constitución, arts. 44 y 70 | [art. 44](https://do.vlex.com/vid/derecho-intimidad-honor-personal-1114842651), [art. 70](https://do.vlex.com/vid/habeas-data-articulo-70-1114842648) (vLex, sin la fecha de la versión) | Media: cotejar con la Constitución de 2015 publicada en la Gaceta Oficial |
| **Ley 172-13** | Texto completo en [OGTIC](https://ogtic.gob.do/wp-content/uploads/2025/02/Ley172-13-sobre-proteccion-de-Datos-Personales.pdf) y en [drlawyer.com](https://drlawyer.com/espanol/leyes/ley-172-13-sobre-proteccion-de-datos-de-caracter-personal/). Coinciden en los arts. 10, 76, 80, 84 y 88 | Alta |
| Ley 42-01 General de Salud | [Copia en la OMC](https://www.importlicensing.wto.org/sites/default/files/members/44/Ley%20No.42%20-%20Salud_08.03.2001.pdf) | Alta |
| Reglamento Técnico para la Gestión del Expediente Clínico (MISPAS) | [PDF del MISPAS](https://msp.gob.do/web/Transparencia/documentos_oai/2270/cp-04-rt-expediente-clinico/23290/reglamento-tecnico-18.pdf). La prensa dice que lo puso en vigor la Resolución 0013-2023 ([El Día](https://eldia.com.do/presentan-documentos-normatizan-sistema-sanitario/)) | **Media:** el PDF no trae la resolución y sus metadatos son de abril de 2022 (su ruta dice «cp-04», quizá la versión de consulta pública). **Por confirmar** que es el texto aprobado |
| Norma Nacional de Expedientes Clínicos (2003) | No se pudo descargar del [repositorio del MISPAS](https://repositorio.msp.gob.do/bitstream/handle/123456789/60/Normas%20Nacionales%20de%20Expedientes%20Clinicos%20de%20Atencion%20Medicas_2003.pdf?sequence=1&isAllowed=y) | Derogada por el reglamento (numeral 10.4), ver §2.4 |
| Reglamento General de Hospitales (Decreto 351-01) | [CONABIOS](https://conabios.gob.do/wp-content/uploads/2021/08/11-Reglamento-General-de-Hospitales-de-la-Republica-Dominicana.pdf) | Alta, pero solo para hospitales. No fija plazos de conservación |
| Ley 126-02 y Decreto 335-03 | [Ley 126-02](https://indotel.gob.do/wp-content/uploads/2022/10/ley-no-126-02.pdf) y [Decreto 335-03](https://indotel.gob.do/wp-content/uploads/2022/10/decreto-335-03.pdf) (INDOTEL) | Alta |
| Ley 53-07 | [DGII](https://dgii.gov.do/legislacion/leyesTributarias/Documents/Otras%20Leyes%20de%20Inter%C3%A9s/53-07.pdf) | Alta |
| Ley 358-05 | [FAOLEX](https://faolex.fao.org/docs/pdf/dom89990.pdf). Es el texto del proyecto: el enlace del plan (drlawyer) ya da error 404 | Media: cotejar con la ley promulgada |
| Ley 11-92, Ley 32-23 y Ley 155-17 (conservación fiscal) | [DGII, Consulta 18 del 18-dic-2023](https://dgii.gov.do/legislacion/consultas/Consultas%20Tecnicas%202023/Diciembre/Consulta%2018-Conservaci%C3%B3n%20de%20documentos.pdf) | Alta para el plazo. No se leyó el texto de las leyes |
| Ley 310-14 (antispam) | Ver [`marco-email-marketing.md`](marco-email-marketing.md) §0 | Media-alta |
| Ley 87-01 (Seguridad Social) | **No se leyó su texto.** Solo la cita el reglamento del expediente (numeral 4.4) | Baja: el abogado confirma los artículos |
| Telemedicina | Fuentes secundarias, ver §3.4 | Baja |
| WhatsApp Business Messaging Policy (Meta) | [whatsappbusiness.com/policy](https://whatsappbusiness.com/policy/) | Alta, pero es un contrato y no una ley |

## 1. Estado de la reforma de la Ley 172-13 (29-nov-2026)
- **No hay texto nuevo aprobado.** El 17-nov-2026 Diario Libre informó que el Gobierno «trabaja en la actualización de la
  Ley 172-13» y que «existen propuestas para modificarla en el Congreso Nacional», pero no da número de proyecto, fecha de
  depósito ni contenido ([Diario Libre](https://www.diariolibre.com/politica/gobierno/2026/11/17/gobierno-impulsa-reformas-legales-contra-la-corrupcion/3722608)).
- En el Senado hay proyectos anteriores que no llegaron a ser ley: uno que modifica la 172-13
  ([DETEREL 179/2018](https://memoriahistorica.senadord.gob.do/bitstreams/4216761e-6d12-48ed-ad4e-f8261b427c85/download))
  y una «ley orgánica» con registro general de protección de datos y régimen sancionador
  ([texto](https://memoriahistorica.senadord.gob.do/bitstreams/445f26e6-9f59-465b-9a0a-280de564f5be/download),
  [DETEREL 1286/2021](https://memoriahistorica.senadord.gob.do/bitstreams/8bc60961-637a-4423-a10f-ff725f3f068f/download)).
- **El marco no cambia hoy.** Si la reforma crea una autoridad de control, un registro de bases de datos o un aviso de
  brechas obligatorio, hay que rehacer los puntos 2.2 (seguridad y sanciones) y la política sl-2. Las políticas llevan
  versión para eso.

## 2. Matriz: norma → qué exige → dónde lo cumple Ecognia → qué falta
Prioridad: **A** = antes del corte o de publicar las políticas; **M** = en las rondas sl-3 a sl-6; **B** = buena práctica.

### 2.1 Constitución (fuente en §0, consultada el 29-nov-2026)
| Art. | Qué exige | Ecognia hoy | Qué falta | Prior. |
|---|---|---|---|---|
| 44.2 | Toda persona puede acceder a sus datos en registros privados, conocer su uso y pedir que se actualicen, rectifiquen o destruyan. El tratamiento respeta calidad, licitud, lealtad, seguridad y finalidad | Ficha del paciente e impresión de la HC (`modulos/pacientes/impresion/hc.ts`) | Una vía para que el titular lo pida, y exportar todos sus datos (sl-5) | A |
| 44.3 | Inviolabilidad de la correspondencia y de los mensajes privados, también los digitales | Secretos de los proveedores solo en el servidor (`modulos/comunicacion/proveedores.ts`) | Nada propio; aplica a la lectura del buzón de bajas del email marketing | B |
| 70 | Acción judicial de hábeas data: conocer, acceder y exigir que se rectifiquen o se mantengan confidenciales | — | Mismo procedimiento ARCO de la Ley 172-13 (sl-5) | A |

### 2.2 Ley 172-13 (OGTIC y drlawyer, consultadas el 29-nov-2026)
| Art. | Qué exige | Ecognia hoy | Qué falta | Prior. |
|---|---|---|---|---|
| 5.1, 5.7 | Licitud y finalidad: datos adecuados, pertinentes y no excesivos | Formularios por módulo | Revisar campos que no hacen falta (p. ej. `religion` en `clinico.historias_clinicas`) y justificar cada uno en el registro de tratamientos (sl-6) | M |
| 5.2 | Calidad: datos exactos, actualizados y guardados de forma que el titular pueda acceder | Edición con bitácora; duplicados (`modulos/pacientes/duplicados.ts`) | Exportación completa por titular (sl-5) | M |
| 5.3 | Informar antes de recoger: finalidad, destinatarios, responsable y domicilio, derechos | **No.** `privacidad.php` del CRM es genérico; Ecognia no tiene `/legal` | Aviso de privacidad (sl-2) mostrado en el alta, la cita en línea y el portal (sl-3, sl-4) | A |
| 5.4 | Consentimiento libre, expreso y consciente, por escrito o un medio equiparable; si va con otras declaraciones, «expresa y destacada» | Solo el consentimiento clínico en Médico-legales (`documentos.medico_legales`) | Consentimiento de privacidad y de comunicaciones **aparte**, con versión, fecha y canal (sl-4). Hoy no hay ningún campo de consentimiento en `sql/pg` | A |
| 5.5 | Seguridad técnica y organizativa contra alteración, pérdida o acceso no autorizado | Permisos `puede_*` (`lib/auth/guard.ts`), 2FA, sesiones revocables, CSP, límites, bitácora (`docs/seguridad.md`) | Cifrado de los respaldos, prueba de restauración, cifrado en tránsito con PostgreSQL (`docs/pendientes-produccion.md` §4) | A |
| 5.6 | Deber de secreto, también después de terminar la relación | — | Cláusula en los términos del personal y en los contratos con encargados (sl-2) | A |
| 8 | Rectificar o suprimir en **10 días hábiles**, gratis; avisar al cesionario en **5 días hábiles**; no se suprime si hay obligación legal de conservar | Edición directa de la ficha | Bandeja ARCO con plazos y avisos, y bloqueo en vez de borrado (sl-5) | A |
| 9 | Los derechos ARCO son independientes entre sí | — | El formulario no exige ejercer uno para pedir otro (sl-5) | M |
| 10 | Acceso: entregar la información **en 5 días hábiles** desde la solicitud personal o por acto de alguacil | — | Plazo de 5 días hábiles en la bandeja (sl-5) | A |
| 13 | Deberes: garantizar el hábeas data, seguridad, tramitar reclamos, **manual interno de políticas** y acceso solo a quien tiene derecho | Permisos por rol y bitácora | El manual es la `proteccion-datos.md` (sl-2) | A |
| 15 | La cancelación **bloquea** los datos; se suprimen al prescribir las responsabilidades, salvo obligación legal | Papelera con `deleted_at`; el expediente nunca se borra del todo | Estado «bloqueado» distinto de la papelera (sl-5) | M |
| 16 | Indemnización por daños según el derecho común | — | — | — |
| 27 | Sin consentimiento solo en casos tasados: obligación legal, relación profesional necesaria, salud pública con datos disociados… | — | Anotar la base legal de cada tratamiento en el registro (sl-6) | M |
| 28 | Ceder datos solo para fines del interés legítimo de cedente y cesionario, con consentimiento previo | Envíos registrados (`documentos.certificado_envios`, `ocupacional.correos_enviados`) | Consentimiento para ceder a empresas en convenio (ver mapa §5, hallazgo H3) | A |
| 75 | Nadie está obligado a dar datos sensibles; clínicas y hospitales pueden llevar registro | — | — | — |
| **76** | Datos de **salud**: solo con consentimiento **expreso y por escrito** | Consentimiento informado por procedimiento (Médico-legales) | Ver §3.1: cómo encaja con el art. 78 | A |
| **78** | Centros y profesionales de salud pueden tratar datos de salud para prevención, diagnóstico y asistencia, con **secreto profesional** | Acceso clínico limitado por `puede_ver_historia_clinica`, `puede_ver_pacs`… | Compromiso de secreto firmado por el personal no médico (sl-2) | A |
| 79 | Menores: según el Código del Menor (Ley 136-03) | Tutor en la ficha (`es_menor`, `tutor_*`) y firma del tutor en Médico-legales | El abogado confirma qué pide la Ley 136-03 | M |
| **80** | Transferencia internacional (incluye que un encargado trate los datos fuera, art. 6) solo con consentimiento, si la exige el tratamiento médico, si es necesaria para un contrato con el titular o en otros casos tasados | Hosting, correo, WhatsApp, SMS e IA están fuera del país (mapa §3) | Aviso y consentimiento de transferencia (sl-2, sl-4); ver §3.2 | A |
| 84 | Multa de **10 a 50 salarios mínimos** a la persona física que acceda ilegítimamente a un banco de datos o revele datos que debía guardar en secreto | Bitácora de lectura y exportación | Que la bitácora sirva de prueba: no se borra (`modulos/configuracion/bitacora.ts`) | A |
| 88 | Prisión de 6 meses a 2 años y multa de 100 a 150 salarios mínimos a «cualquier persona física o jurídica que viole las disposiciones» de la ley | — | **Por confirmar** si alcanza a todos o solo al régimen de las SIC, por su ubicación | A |

**Autoridad de control:** la ley solo nombra a la Superintendencia de Bancos para los burós de crédito (art. 29). Para una
clínica no hay autoridad administrativa ni registro de bases de datos: los reclamos van por hábeas data ante un juez.

### 2.3 Ley 42-01 General de Salud (OMC, consultada el 29-nov-2026)
| Art. | Qué exige | Ecognia hoy | Qué falta | Prior. |
|---|---|---|---|---|
| 28 a) | Respeto a la intimidad | Permisos por módulo y por acción | — | — |
| 28 e) | **Confidencialidad** del expediente y de la estancia. Excepciones: autorización del paciente, interés colectivo, orden judicial o ley especial | Archivos clínicos solo por ruta con sesión; validaciones públicas con datos parciales (`docs/seguridad.md`) | Aviso de privacidad (sl-2). Revisar los avisos que nombran el estudio (mapa §5, H2) | A |
| 28 f) y h) | Información sobre el proceso y decidir sobre el tratamiento | Consentimientos en Médico-legales | — | — |
| 28 i) | Registro escrito de todo el proceso | Historia clínica, notas de evolución, informes PACS | — | — |
| 153 y 155 | Multas y delitos sanitarios. El reglamento del expediente los aplica a quien lo incumpla (numeral 9.1) | — | El abogado confirma qué numeral aplica a la confidencialidad (no se encontró uno específico) | M |

### 2.4 Reglamento Técnico para la Gestión del Expediente Clínico (MISPAS; fuente y reserva en §0)
| Numeral | Qué exige | Ecognia hoy | Qué falta | Prior. |
|---|---|---|---|---|
| 7.1.2 y 7.2.1 | La información es del paciente; la **custodia** es del establecimiento. El personal responde solidariamente | Cada empresa de Mi empresa es la responsable (decisión 1 del plan) | Contrato de encargado entre la clínica y quien opera Ecognia (sl-2) | A |
| 7.1.4 y 7.1.5 | Solo se entrega a terceros con orden de autoridad: tribunales, Ministerio Público, autoridad sanitaria | — | Procedimiento de requerimientos de autoridad (sl-2) | M |
| 7.1.6 y 7.1.7 | El paciente pide resumen o copia a la dirección médica, con motivo | Impresión de la HC | Que la bandeja ARCO lo lleve a la dirección médica (sl-5) | M |
| 7.2.2 | Publicar fotos o datos identificables para docencia o investigación: autorización escrita | — | Casilla en Médico-legales o regla en la política (sl-2) | B |
| 7.5 | Acceso solo del personal autorizado. Excepciones: el paciente, **su ARS**, orden judicial o ley, salud pública con datos disociados | `seguridad.usuario_permisos`; ARS en `finanzas.ars_reclamos` | — | — |
| 7.6.1 | Se puede conservar en digital, electrónico o papel | Todo digital | — | — |
| **7.6.2** | Administrativos y financieros: «hasta por **5 años**». Antecedentes y diagnósticos definitivos **no se destruyen**. Analíticas, **imágenes** e histología: se pueden descartar **cada 10 años** | La retención de PACS lleva a la papelera a los **60 meses** por defecto (`modulos/pacs/retencion/ajustes.ts`), apagada de fábrica | Subir el mínimo de PACS a 120 meses (decisión de Carlos). Los 5 años chocan con los 10 fiscales: ver §3.3 | A |
| 7.4.8 y 7.6.4 | Ningún expediente se destruye si no está digitalizado; los de solo consulta externa inactivos más de 10 años, con tabla de retención (Ley 481-08) | El expediente nunca se borra del todo (no hay `DELETE` sobre `clinico.*`) | — | — |
| 7.7.1 | Políticas institucionales documentadas de uso y secreto | — | `proteccion-datos.md` (sl-2) | A |
| **8.3** | El soporte electrónico garantiza seguridad, autenticidad, integridad y **conservación indefinida** | Huella SHA-256 de PDF y consentimientos, papelera sin purga del expediente | Respaldos fuera del hosting y prueba de restauración (`pendientes-produccion.md` §4) | A |
| **8.4** | **Notificar al MISPAS** el uso del expediente electrónico: en la habilitación o a más tardar **3 meses** después de empezar | No consta | **Decisión de Carlos:** notificar a la Dirección de Habilitación (ver §4) | A |
| 8.6 | **Auditoría anual** del sistema, con plan de mejora | Auditoría de seguridad de noviembre de 2026 (`docs/seguridad.md`) | Repetirla cada año y guardar el plan de mejora | M |
| 8.7 | Base relacional, datos estandarizados, acceso restringido, **copias de resguardo** y registro de firmas según la ley e INDOTEL | PostgreSQL, CIE-10, permisos, firmas en `clinico.medicos` | Respaldos probados; ver §2.5 para las firmas | A |
| 8.8 | Confidencialidad, recuperabilidad, inviolabilidad, auditoría, secuencia e impresión | Bitácora con antes y después; impresos | Recuperabilidad probada | M |
| 9.1 | Sanciones: Ley 42-01 (arts. 150, 151, 153.10, 155.5) y Ley 172-13 (arts. 84, 85, 86 y 88) | — | — | — |
| 10.4 | **Deroga** la Norma Nacional de Expedientes Clínicos de 2003 | — | El plazo de 5 años de la norma de 2003 ya no vale | — |

### 2.5 Ley 126-02 y Decreto 335-03 (INDOTEL, consultados el 29-nov-2026)
| Art. | Qué exige | Ecognia hoy | Qué falta | Prior. |
|---|---|---|---|---|
| L. 5 | «Por escrito» se cumple con un documento digital accesible después | PDF guardados | — | — |
| L. 6 | Donde la norma exige firma, vale la **firma digital** que cumpla la ley (con certificado) | Firma en el pad o imagen de la firma (`documentos.medico_legales.firma_paciente`, `clinico.medicos.firma`) | No es firma digital. Ver la fila siguiente | A |
| D. 335-03, definiciones | La **firma electrónica** es la que «por acuerdo entre las partes» identifica al firmante y no reúne los requisitos de la firma digital | El pad es firma electrónica simple | Cláusula de acuerdo de uso de firma electrónica en los términos del portal y del personal (sl-2) | A |
| L. 7, 8 y 10 | Original e integridad: garantía confiable de que no cambió. El juez valora cómo se generó, guardó e identificó | `hash_integridad`, `contenido_snapshot`, IP, navegador, `lectura_seg` y eventos (`documentos.medico_legal_eventos`) | Buena evidencia. Falta sello de tiempo de un tercero (opcional) | B |
| L. 9 | Fuerza probatoria de acto bajo firma privada | — | — | — |
| L. 11 | Conservar en digital vale si es accesible, conserva el formato y deja saber origen y fecha | Fechas y huellas | — | — |

### 2.6 Otras leyes
| Norma (fuente, 29-nov-2026) | Qué exige | Ecognia hoy | Qué falta | Prior. |
|---|---|---|---|---|
| **Ley 53-07**, arts. 6 y 10 ([DGII](https://dgii.gov.do/legislacion/leyesTributarias/Documents/Otras%20Leyes%20de%20Inter%C3%A9s/53-07.pdf)) | Acceso ilícito o «excediendo una autorización»: 3 meses a 1 año y 1 a 200 salarios mínimos; si se revelan datos confidenciales, 1 a 3 años. Dañar o copiar datos con fines fraudulentos sube si lo hace un empleado | Permisos por acción y bitácora | Explicarlo en los términos del personal (sl-2) | A |
| Ley 53-07, art. 56 | Los **proveedores de servicio** conservan datos de tráfico y acceso al menos **90 días** | `seguridad.intentos_acceso`, `seguridad.sesiones` y `sistema.auditoria` sin purga | El abogado confirma si una clínica es «proveedor de servicio». Proponer plazo de la bitácora (decisión 4) | M |
| **Ley 358-05**, arts. 81-83 ([FAOLEX](https://faolex.fao.org/docs/pdf/dom89990.pdf)) | Contrato de adhesión: en español, letra legible, claro y aceptado expresamente. Nulas las cláusulas que eximen de responsabilidad, limitan derechos o permiten cambiar las condiciones sin aviso | — | Términos del portal sin esas cláusulas y con aviso previo de cambios (sl-2). El abogado confirma si hay que registrarlos en Pro Consumidor (art. 81) | M |
| **Ley 11-92**, art. 50; **Ley 32-23**, art. 13; Ley 155-17 ([DGII](https://dgii.gov.do/legislacion/consultas/Consultas%20Tecnicas%202023/Diciembre/Consulta%2018-Conservaci%C3%B3n%20de%20documentos.pdf)) | Conservar ingresos, gastos y registros **no menos de 10 años** desde la operación, en digital o papel | Facturas, e-CF con su XML (`finanzas.ecf_envios`), asientos; sin borrado | Bloquear el borrado definitivo de lo fiscal por 10 años (sl-6) | A |
| **Ley 310-14** ([resumen](marco-email-marketing.md)) | Mensajes comerciales: consentimiento, «Publicidad» en el asunto, baja en 2 días hábiles. Su definición de «mensaje de datos» incluye SMS, MMS «o los que pudieran surgir» | Sin campañas todavía | Si llega a WhatsApp o SMS comercial, aplicar lo mismo (por confirmar que alcanza a WhatsApp) | M |
| **Ley 87-01** (texto no leído) | Relación con las ARS para autorizaciones y reclamos | `clinico.paciente_seguros`, `finanzas.ars_reclamos`, `finanzas.ars_lotes` | El abogado confirma los artículos y si la ARS puede pedir el expediente (el reglamento, 7.5, dice que sí) | M |
| Ley 136-03 (menores) | Citada por la Ley 172-13, art. 79 | Tutor en la ficha | El abogado confirma | M |
| Código de Ética del Colegio Médico, Decreto 641-05 | Citado por el reglamento (9.2) | — | El abogado confirma lo de publicidad y secreto | B |

### 2.7 Referencias internacionales (no obligatorias en RD; buena práctica)
| Referencia | Para qué sirve aquí | Prior. |
|---|---|---|
| RGPD (UE) | Modelo para el aviso de privacidad, el registro de tratamientos, el aviso de brecha en 72 h y los contratos de encargado. Obligatorio solo si se ofrecen servicios a personas en la UE | B |
| HIPAA (EE. UU.) | Modelo de «business associate agreement» con proveedores. Obligatorio solo si la clínica fuera una entidad cubierta en EE. UU. | B |
| ISO/IEC 27001 y 27799 | Controles de seguridad para información de salud: guía para la auditoría anual (reglamento 8.6) | B |

## 3. Pendientes del plan, cerrados
### 3.1 Datos de salud en la Ley 172-13
- **Definición:** art. 6, «cualquier información concerniente a la salud pasada, presente y futura, física o mental». Es
  dato sensible (art. 6).
- **Regla general:** art. 76, consentimiento expreso y por escrito. **Excepción para clínicas:** art. 78, el centro y sus
  profesionales tratan datos de salud para diagnóstico y asistencia, con secreto profesional, «de acuerdo con lo dispuesto
  en la legislación dominicana sobre salud».
- **Por confirmar con el abogado:** si el art. 78 basta como base de la atención (sin consentimiento aparte) o si también
  hace falta el escrito del art. 76. Propuesta técnica: la atención se apoya en el 78 y en la Ley 42-01. Lo que no es
  atención se pide con consentimiento escrito y aparte: avisos por WhatsApp o SMS, envío a empresas, IA externa y
  publicidad.

### 3.2 Transferencias internacionales
- Art. 6 (definición): es transferencia **también** cuando un encargado trata los datos por cuenta del responsable fuera
  del país. Esto alcanza al hosting, al correo, a WhatsApp, a SMS y a la IA (mapa §3).
- Art. 80: se permite con autorización libre del titular, cuando lo exige el tratamiento médico, cuando es necesaria para
  un contrato con él, o en los demás casos tasados.
- No hay lista de países «adecuados» ni autoridad que apruebe cláusulas.
- **Propuesta:** el aviso de privacidad nombra cada proveedor y su país. El consentimiento del alta incluye la
  transferencia. Hay contrato de encargado con cada proveedor (sl-6).

### 3.3 Plazo vigente de conservación
| Tipo | Plazo | Fuente |
|---|---|---|
| Expediente electrónico (HC, consultas, notas, diagnósticos, consentimientos) | **Indefinido**: los antecedentes y diagnósticos no se destruyen | Reglamento 8.3 y 7.6.2 |
| Imágenes, analíticas, histología | Se pueden descartar **a los 10 años** | Reglamento 7.6.2 |
| Facturas, e-CF, contabilidad | **10 años** desde la operación | DGII, Consulta 18-2023 (Ley 11-92, Ley 32-23, Ley 155-17) |
| Administrativos y financieros del expediente | «Hasta por 5 años» según el reglamento, pero **10 años según la DGII**: **por confirmar** (propuesta: 10) | Reglamento 7.6.2 frente a DGII |
| Norma de 2003 (5 años) | **Derogada** | Reglamento 10.4 |

### 3.4 Telemedicina
- No se encontró ley ni reglamento vigente en fuente oficial.
- Una firma de abogados cita la **Resolución 000032 (2020)** del MISPAS, de la emergencia del COVID-19 y provisional
  ([fc-abogados](https://fc-abogados.com/telemedicina/)).
- Un artículo de prensa dice que no hay marco legal
  ([elDinero](https://eldinero.com.do/178185/la-telemedicina-internacionaliza-a-los-especialistas/)).
- **Por confirmar** con el abogado y el MISPAS. Hoy Ecognia no da consultas a distancia: solo avisos, documentos y la
  verificación por QR.

### 3.5 WhatsApp, Brevo o SES, IA y nube fuera del país
| Servicio | Qué exige | Fuente |
|---|---|---|
| Todos | Transferencia internacional (art. 80), seguridad del encargado (art. 5.5), secreto (art. 5.6) y contrato de encargado | Ley 172-13 |
| **WhatsApp** (Wati, Meta Cloud, Twilio) | Meta exige **opt-in** previo, respetar toda baja y **no enviar información de salud** «si la normativa aplicable prohíbe» llevarla a sistemas sin requisitos reforzados | [WhatsApp Business Messaging Policy](https://whatsappbusiness.com/policy/), 29-nov-2026 |
| Correo (SMTP, Brevo, SES) | Avisos de cita y documentos: bases del art. 78 y 80. Publicidad: Ley 310-14 | [`marco-email-marketing.md`](marco-email-marketing.md) |
| **IA** (Claude, Gemini) | No hay ley de IA en RD. Aplican el art. 80 y el secreto. Mínimo necesario y seudónimos | Ley 172-13; reglamento 7.5 |
| Nube (SmarterASP) | Arts. 5.5 y 80, y reglamento 8.7 d) (copias de resguardo). País del centro de datos: **por confirmar** en el contrato | Ley 172-13; reglamento |

## 4. Hallazgos que cambian el plan
1. **La norma de 2003 está derogada** (reglamento 10.4). La propuesta de la decisión 4 queda así: expediente sin plazo
   de borrado; imágenes, 10 años como mínimo; fiscal, 10 años.
2. **Notificación al MISPAS** del expediente electrónico en un plazo de 3 meses (8.4). No estaba en el plan: es una
   tarea para Carlos.
3. **Auditoría anual** del sistema (8.6): sumarla al plan de seguridad.
4. **Los avisos por WhatsApp y SMS nombran el estudio** (`{estudio}` en `modulos/agenda/avisos/plantillas.ts`). Eso es un
   dato de salud que va a un proveedor extranjero. Choca con la política de Meta si la ley lo prohíbe, y pide la base del
   art. 80. Propuesta: consentimiento aparte, o avisos sin el nombre del estudio.
5. **No hay autoridad de control** para clínicas: el aviso de brecha no es obligatorio por ley hoy. Se propone como buena
   práctica en sl-6, y la reforma puede volverlo obligatorio.
6. La **firma del pad es firma electrónica simple** y no firma digital: hace falta el acuerdo de uso (Decreto 335-03).
7. La 172-13 da **5 días hábiles** para el acceso y **10** para rectificar o suprimir. La bandeja de sl-5 usa esos plazos.

## 5. Preguntas para el abogado
- **A1.** ¿El art. 78 basta para la atención o también hace falta el consentimiento escrito del art. 76? (§3.1)
- **A2.** ¿Alcanza el art. 88 a una clínica o solo al régimen de las SIC?
- **A3.** ¿Es el PDF leído el texto aprobado por la Resolución 0013-2023? ¿Hay una versión posterior?
- **A4.** Documentos administrativos del expediente: ¿5 años (reglamento) o 10 (DGII)?
- **A5.** ¿Pide algo la Ley 87-01 o la SISALRIL sobre los datos que se envían a las ARS?
- **A6.** ¿Hay norma vigente de telemedicina? ¿La Resolución 000032-2020 sigue vigente?
- **A7.** ¿Se puede mandar por WhatsApp el nombre del estudio o un enlace a un resultado? ¿Alcanza la Ley 310-14 a WhatsApp?
- **A8.** ¿Qué pide la Ley 136-03 para los datos de menores y quién firma por ellos?
- **A9.** ¿Hay que registrar en Pro Consumidor los términos del portal del paciente (Ley 358-05, art. 81)?
- **A10.** ¿Es la clínica «proveedor de servicio» de la Ley 53-07, art. 56 (90 días de registros)?
- **A11.** ¿Hace falta autorización para compartir con la empresa empleadora la evaluación del trabajador?
- **A12.** Cotejar con la Gaceta Oficial la Ley 172-13, la Ley 358-05 y la Constitución (arts. 44 y 70).
