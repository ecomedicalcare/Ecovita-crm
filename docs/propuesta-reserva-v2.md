# Propuesta · Reserva en línea v2 (`/reservar`): visual, formulario, flujo y celular

> 14-dic-2026, pedido de Carlos: profundizar el diseño de la reserva en las 4 áreas. Parte de lo construido en res-1…4
> (`plan-reservar.md`). **No se construye hasta que Carlos apruebe las decisiones (§6).** Capturas hechas en local con
> datos ficticios (390, 768 oscuro y 1440 px), en el scratchpad; no se suben.

## 1. Lo que funciona bien (se conserva)
- Avance de 4 tramos con «Paso N de 4», buscador, «Más pedidos» y grupos con ícono por categoría.
- «Tu cita» fija a la derecha en escritorio, con la preparación del estudio destacada.
- Semana con horas libres por día, «Mañana / Tarde» y el atajo «El primer hueco libre es… · Elegirlo».
- URL por paso, «Atrás» del navegador, barra fija abajo en el celular, boleto, .ics y «Mi cita».

## 2. Diagnóstico (lo que se ve hoy)
**Visual**
1. Dos cajas separadas en escritorio: la cabecera de la clínica y el formulario (cajas apiladas; regla «sin cajas
   dentro de cajas» y una sola superficie).
2. El fondo con la red neuronal animada compite con el contenido en una página para pacientes (muchos llegan con prisa
   o nervios) y gasta batería en el celular.
3. Paso 1 en escritorio: la columna derecha muestra «Sin elegir / Sin elegir»; es espacio vacío en el momento en que
   el paciente más necesita confianza (dirección, horario, teléfono).
4. El botón deshabilitado conserva el degradado y parece activo (celular paso 1, escritorio paso 2).
5. En las tarjetas de servicio el precio va pegado a la duración con el mismo peso: cuesta compararlos.

**Formulario (paso 3)**
6. El ejemplo del teléfono («809 555 1234») tiene casi el color de un dato real: parece que ya está lleno, incluso
   con el error en rojo encima.
7. Al pulsar «Continuar» vacío, todo se pone rojo a la vez (cuatro errores juntos).
8. Faltan datos que la clínica necesita después: **fecha de nacimiento y sexo** (ficha, informes y la lista de trabajo
   del ecógrafo de `plan-pacs-equipos.md`), **seguro médico (ARS)** y **para quién es la cita** (menores o familiares).
9. **No hay casilla de consentimiento** del aviso de privacidad (Ley 172-13) ni permiso para recordatorios por
   WhatsApp. Es un dato de salud: P0.
10. La nota de 2000 caracteres ocupa mucho y muestra «2000 caracteres restantes» desde el inicio.
11. El correo es obligatorio, pero en RD el canal principal es WhatsApp; mucha gente no revisa el correo.

**Flujo**
12. Paso 2: hay que tocar un día para ver sus horas, aunque ya sabemos cuál es el primero con horas libres.
13. «21 horas» confunde: son 21 **turnos** libres, no horas.
14. El paso 4 repite el paso 3 (paciente, teléfono, correo) y dice dos veces «La cita queda pendiente…».
15. Sin opción de médico, de varios estudios en una cita ni de abono en línea (para después; §5).

**Celular**
16. «Tu cita» se repite debajo del contenido en cada paso, aunque la barra fija de abajo ya lleva el resumen.
17. La barra de arriba no lleva el logo de la clínica: el paciente no ve dónde está reservando.
18. La semana corta el último día sin indicar que se desliza.
19. El teléfono sale sin formato en la confirmación (8095550000).

## 3. Cómo lo hacen los referentes (patrones, no se copia nada)
- **Calendly / Cal.com:** día y horas en la misma vista (el primer día disponible ya abierto), y datos + confirmar en
  una sola pantalla con el resumen al lado: 3 pasos.
- **Zocdoc / Doctoralia:** «¿Para quién es la cita?» y el seguro arriba; «¿Primera visita?»; confirmación inmediata
  cuando el turno está libre; recordatorios y cambio o cancelación en un toque.
- Las guías de conversión coinciden: formulario corto, sin pedir historia clínica ni datos de más antes de confirmar;
  lo demás se completa en la clínica o en un formulario previo a la cita.

## 4. Propuesta
**Visual (V)**
- V1 Una sola superficie: la clínica (logo, nombre, teléfono, WhatsApp, dirección) arriba dentro de la misma tarjeta.
- V2 Fondo sereno y fijo (el degradado suave de Ecognia) en la página pública; la red queda como sello en el pie.
- V3 Paso 1 en escritorio: la columna derecha muestra la clínica (horario de hoy, dirección con «Cómo llegar»,
  teléfono) y se convierte en «Tu cita» al elegir.
- V4 Botón deshabilitado apagado de verdad (sin degradado) con una línea de lo que falta («Elige un servicio»).
- V5 Tarjeta de servicio: nombre, debajo duración y preparación; **precio a la derecha** en negrita y cifras tabulares.

**Formulario (F)**
- F1 Primera pregunta: «¿Para quién es la cita?» **Para mí · Para otra persona** (si es otra: datos del paciente y de
  quien reserva, con parentesco).
- F2 Campos: nombres · apellidos · fecha de nacimiento · sexo · cédula o pasaporte (con tipo y máscara
  000-0000000-0) · teléfono con máscara y «¿Es WhatsApp?» · correo (opcional si tiene WhatsApp) · nota corta.
- F3 Seguro: «¿Usarás seguro médico?» No · Sí → ARS (lista) y número de afiliado. El precio dice «sin seguro».
- F4 Paciente que vuelve: la cita se une a su ficha por cédula + fecha de nacimiento **en la clínica**, sin mostrarle
  nada en la página pública (no se revelan datos a quien teclee una cédula ajena).
- F5 Consentimiento obligatorio: «Acepto el aviso de privacidad» (enlace) y casilla aparte, opcional, «Recibir
  recordatorios por WhatsApp». Quedan guardados con fecha e IP.
- F6 Errores al salir de cada campo, el foco al primero al enviar; ejemplos en gris claro o como ayuda debajo.

**Flujo (L)**
- L1 Tres pasos: **Servicio → Día y hora → Tus datos y confirmar** (la revisión va en «Tu cita» al lado o en la barra
  de abajo; un toque menos).
- L2 Paso 2 abre con el primer día con turnos ya elegido y sus horas a la vista; «N turnos» en vez de «N horas».
- L3 Confirmación: hoy queda «pendiente hasta que la clínica confirme». Opción: **confirmada al instante** si el turno
  está libre (como los referentes), con la clínica pudiendo moverla.

**Celular (C)**
- C1 Sin el resumen repetido abajo: la barra fija lo lleva y al tocarla abre una hoja con el detalle.
- C2 Barra de arriba con el logo pequeño de la clínica.
- C3 Semana con el desvanecido del kit (`Deslizable`) para indicar que sigue.
- C4 Teclado correcto por campo (numérico en cédula y teléfono), botón fijo de 56 px sobre la zona segura.

## 5. Para después (no entra en esta ronda)
Elegir médico («Cualquiera» por defecto), varios estudios en una cita, abono en línea (Azul/CardNet,
`plan-integraciones.md`), lista de espera («Avísame si se libera antes») y formulario previo a la cita.

## 6. Decisiones para Carlos
| # | Decisión | Recomendado |
|---|---|---|
| R1 | V1–V5 (una superficie, fondo sereno, clínica en la columna derecha, botón apagado, precio a la derecha) | Sí, todo |
| R2 | ¿Pedir fecha de nacimiento y sexo? | Sí, ambos obligatorios (ficha, informes y equipos) |
| R3 | ¿Pedir seguro (ARS) en la reserva? | Sí, opcional |
| R4 | «¿Para quién es la cita?» | Sí |
| R5 | Correo obligatorio o WhatsApp como canal principal | WhatsApp obligatorio; correo opcional |
| R6 | Consentimiento de privacidad obligatorio + recordatorios opcionales | Sí (P0, Ley 172-13) |
| R7 | 3 pasos (datos y confirmar juntos) | Sí |
| R8 | Paso 2 con el primer día ya abierto y «turnos» | Sí |
| R9 | Cita confirmada al instante o pendiente de la clínica | Confirmada al instante si el turno está libre |
| R10 | C1–C4 en el celular | Sí, todo |

## 7. Rondas (al aprobar)
| Ronda | Contenido |
|---|---|
| res-5 | Visual y celular (R1, R10): una superficie, fondo, columna de la clínica, botón, tarjetas, barra y hoja |
| res-6 | Formulario (R2–R6): migración de campos (nacimiento, sexo, ARS, para quién, consentimientos), esquema en shared, máscaras, aviso de privacidad |
| res-7 | Flujo (R7–R9): 3 pasos, paso 2 abierto, confirmación al instante; pruebas `probador-botones` + `escritor-pruebas-modulo` |
| Antes de construir | Maqueta HTML antes/después de las 3 pantallas en celular y escritorio para que Carlos la vea |
