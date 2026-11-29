# Marco legal del Email marketing (República Dominicana)

> Investigación técnica del 29-nov-2026 para [`../plan-email-marketing.md`](../plan-email-marketing.md). **No es asesoría
> legal:** la revisa un abogado antes de enviar la primera campaña. Alimenta `marco-legal.md` de sl-0
> ([`../plan-soporte-legal.md`](../plan-soporte-legal.md)).

## 0. Fuentes leídas y qué tan seguras son
| Norma | Texto leído | Confianza |
|---|---|---|
| **Ley 172-13**, Protección de Datos Personales (13-dic-2013) | Texto completo de los 91 artículos en [drlawyer.com](https://drlawyer.com/espanol/leyes/ley-172-13-sobre-proteccion-de-datos-de-caracter-personal/) | Alta en el contenido. Falta cotejarlo con la Gaceta Oficial |
| **Ley 310-14**, que regula el envío de correos electrónicos comerciales no solicitados (spam), promulgada el 8-ago-2014 | Texto del proyecto aprobado en el Senado ([memoria histórica del Senado](https://memoriahistorica.senadord.gob.do/bitstreams/359c7ea4-273b-4eba-8f6d-12870280f726/download)) y el resumen de la ley promulgada de [Pellerano & Herrera](https://phlaw.com/ley-310-14-que-prohibe-el-envio-de-mensajes-comerciales-no-solicitados/). La copia oficial de la [OGTIC](https://wp.ogtic.gob.do/wp-content/uploads/2019/02/Ley-310-14.pdf) no se pudo descargar | Media-alta. El resumen coincide con el proyecto en todo lo de abajo. **Los números de artículo salen del proyecto**: confirmarlos con la ley promulgada |
| **Ley 42-01**, General de Salud | Texto completo ([copia en la OMC](https://www.importlicensing.wto.org/sites/default/files/members/44/Ley%20No.42%20-%20Salud_08.03.2001.pdf)) | Alta. No regula la publicidad de **servicios** de salud |
| Ley 53-07 (delitos de alta tecnología), 126-02 (comercio electrónico), 358-05 (consumidor) | Solo por referencia de la Ley 310-14, art. 12 | Por revisar con el abogado |
| Reforma de la Ley 172-13 | Anuncio de noviembre de 2026 (ver `plan-soporte-legal.md`) | Puede cambiar los requisitos: el consentimiento guarda la versión del aviso |

## 1. Lo que dice cada ley y qué obliga a Ecognia
### Ley 310-14 (antispam): la que más pesa en este módulo
| Artículo (del proyecto) | Qué dice | Qué hace Ecognia |
|---|---|---|
| Art. 3 | Prohíbe enviar comunicaciones comerciales que no hayan sido «solicitada[s] o consentida[s] expresamente» | Solo se envía a quien tiene el consentimiento comercial vigente |
| Art. 4 | Excepciones: a) relación comercial previa sin que la persona haya pedido no recibir; b) consentimiento | Para **pacientes no se usa la excepción a)**: ser paciente es un dato de salud y la Ley 172-13 pide consentimiento expreso y escrito (art. 76). Para clientes y empresas sí se podría usar, pero solo si lo aprueba el abogado (decisión L2) |
| **Art. 5** | **Toda comunicación comercial lleva «publicidad» en el asunto.** Textos claros y sin errores. Del correo: razón social, domicilio completo y correo del remitente; que el titular del correo coincida con quien envía; un correo de respuesta válido o un mecanismo por internet para darse de baja, funcionando por lo menos 2 días hábiles después del envío | El asunto empieza siempre con «Publicidad:» y no se puede quitar. El pie legal lleva razón social, dirección, teléfono, correo y el enlace de baja, también fijos. El dominio de envío es de la clínica. El enlace de baja funciona siempre |
| Art. 6 | Es ilegal la comunicación sin consentimiento, con un asunto engañoso, que impida identificar al remitente o **enviada más de 5 días calendario después de la baja** | Asunto revisado contra el contenido. La baja corta al instante, y no a los 5 días |
| **Art. 7** | Derecho a rechazar y a revocar «en cualquier momento». **«El simple reenvío de la comunicación comercial al iniciador constituirá revocación expresa»** | **Responder el correo cuenta como baja.** Las respuestas llegan a un buzón que el sistema lee: una respuesta da de baja sola y se reenvía a Outlook para que alguien la lea |
| Art. 8 | Responsabilidad civil por daños y perjuicios | Evidencia de cada consentimiento y de cada baja |
| Art. 9 | Vigila el DICAT de la Policía Nacional (Ley 53-07), sin perjuicio de Pro Consumidor | — |
| **Art. 10** | **Delito**: prisión de 6 meses a 5 años y multa de 1 a 200 salarios mínimos para quien envíe comunicaciones ilegales «según el artículo 5», entre otras conductas. Si lo hace una empresa, la multa es solidaria con sus directivos | **Por eso «Publicidad» y la identificación no son opcionales.** La campaña no se puede confirmar si falta un dato del pie |
| Art. 10 f) y párrafo II | Vender bases de correos sin consentimiento; es agravante si lo hace quien custodia los correos de sus clientes | Exportar audiencias pide un permiso propio y queda en la bitácora. Nunca se cede la lista |
| Art. 12 | Se interpreta junto con las leyes 126-02, 358-05 y 53-07 | Por revisar con el abogado |

> **Corrección al plan:** «Publicidad» en el asunto **no viene de la Ley 172-13** (no lo dice) sino de la **Ley 310-14**,
> art. 5. Con el art. 10 en la mano, no se pone «mientras el abogado confirma»: es **obligatorio desde el primer envío**.

### Ley 172-13 (datos personales)
| Artículo | Qué dice | Qué hace Ecognia |
|---|---|---|
| Art. 5.3 | Antes de recoger datos que piden consentimiento, informar «en forma expresa y clara»: finalidad, destinatarios, identidad y domicilio del responsable, y los derechos | El formulario de suscripción y la casilla del paciente muestran ese texto (versión guardada) |
| **Art. 5.4** | Consentimiento «libre, expreso y consciente», por escrito «o por otro medio que permita que se le equipare». Si va con otras declaraciones, «en forma expresa y destacada» | Casilla aparte, **sin marcar**, nunca dentro del consentimiento clínico. Se guardan la fecha, el medio, el texto y la IP. La doble confirmación por correo sirve de evidencia electrónica (Ley 126-02) |
| Art. 6.7 | Consentimiento: manifestación «libre, inequívoca, específica e informada» | Una casilla por finalidad: comercial, aparte de los avisos de citas |
| Art. 6.10 y 6.31 | La salud es dato sensible: «cualquier información concerniente a la salud pasada, presente y futura» | Ser paciente de la clínica ya cuenta como dato de salud. Nada clínico en la segmentación (decisión 8) |
| Art. 8 | Rectificar o suprimir en un máximo de 10 días hábiles y sin costo | La baja y la corrección de datos son inmediatas |
| Art. 27 | Sin consentimiento, solo en casos tasados: fuentes públicas, «listas para fines mercadológicos» limitadas a nombre, cédula y datos biográficos, o lo **necesario** para una relación contractual | El correo y la condición de paciente no caben en esas excepciones: hace falta el consentimiento |
| **Art. 71** | Publicidad y prospección comercial: con datos de fuentes públicas, dados por el titular u «obtenidos con su consentimiento». El titular puede pedir «en cualquier momento, el retiro o bloqueo de su nombre» | Lista de supresión permanente. Una baja nunca se borra (se conserva para no volver a escribirle) |
| Art. 75 y **76** | Datos de salud: solo con consentimiento «expreso y por escrito» | Para pacientes, siempre consentimiento expreso, nunca la excepción de relación previa |
| Art. 78 | Los centros de salud tratan datos de salud para la atención, con secreto profesional | Esa base sirve para los avisos de citas, **no para la publicidad** |
| Art. 79 | Los datos de menores se rigen por el Código del Menor (Ley 136-03) | Los menores quedan fuera de toda campaña |
| **Art. 80** | Transferencia internacional solo con autorización libre del titular, cuando la ley lo permite o cuando es necesaria para un contrato con él | SES, Resend y Brevo procesan fuera del país: **el texto del consentimiento lo dice** («los correos se envían mediante un proveedor en EE. UU.»). Al proveedor solo le llegan el correo, el nombre y el contenido |
| Art. 5.5 y 5.6 | Seguridad y deber de secreto | Secretos cifrados, permisos, bitácora (`docs/seguridad.md`) |
| Art. 84 | Multa de 10 a 50 salarios mínimos a quien revele datos que debía guardar en secreto, además de los daños | Ningún dato clínico en campañas ni en el proveedor |

### Ley 42-01 (General de Salud)
- Art. 109: Salud Pública controla «la promoción y publicidad» de alimentos, bebidas, **medicamentos**, cosméticos y
  productos de higiene. No hay un artículo sobre publicidad de **servicios** médicos.
- Para Ecognia: una campaña de estudios o consultas no pide permiso de Salud Pública según esta ley. Una que **promocione
  medicamentos o productos** sí cae en su control. El editor muestra un aviso si la plantilla menciona medicamentos.
- Por revisar con el abogado: el Código de Ética del Colegio Médico y la Ley 358-05 (publicidad engañosa, precios y
  promociones).

## 2. Reglas que salen de aquí (se cumplen en el código)
1. Asunto con el prefijo **«Publicidad:»**, fijo y no editable. Lo comprueban el editor, la API y el despacho.
2. **Pie legal fijo**: razón social, domicilio completo, teléfono, correo de contacto y enlace de baja. Se toman de
   Configuraciones › Clínica; sin ellos la campaña no se puede confirmar.
3. **Consentimiento comercial aparte**, sin marcar, con texto versionado, finalidad, medio, fecha, IP y quién lo registró.
   La autosuscripción usa **doble confirmación**: el consentimiento vale cuando la persona toca el enlace del correo.
4. **Baja**: enlace (página + botón), cabeceras `List-Unsubscribe` en 1 clic y **responder el correo**. Las tres cortan al
   instante y para siempre; la ley da hasta 2 días hábiles (art. 5) o 5 calendario (art. 6).
5. Pacientes: solo con consentimiento expreso. Menores: nunca. Nada clínico para segmentar ni en el contenido personalizado.
6. Aviso de transferencia internacional dentro del texto del consentimiento y en el aviso de privacidad (sl-2).
7. Exportar audiencias pide un permiso propio y queda en la bitácora. Nunca se vende ni se cede la lista.
8. Evidencia guardada mientras dure la relación y 5 años más (plazo por confirmar con el abogado).

## 3. Preguntas para el abogado
- **L1.** Confirmar los números de artículo y el texto final de la Ley 310-14 con la Gaceta Oficial.
- **L2.** ¿Se puede usar la excepción de «relación comercial previa» (art. 4) con clientes y contactos de empresas
  (personas jurídicas)? Mientras no responda: consentimiento para todos.
- **L3.** ¿Es válida la doble confirmación por correo como consentimiento «por escrito» (Ley 172-13, art. 76, y Ley 126-02)?
- **L4.** ¿Cuánto tiempo se guarda la evidencia del consentimiento y de la baja?
- **L5.** ¿Pide algo más el Código de Ética del Colegio Médico Dominicano para anunciar servicios médicos?
- **L6.** ¿Cambia algo la reforma de la Ley 172-13 anunciada en noviembre de 2026?
