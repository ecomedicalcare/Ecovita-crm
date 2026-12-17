# Propuesta hon-4 · IR-17, constancias, portal del médico y reportes de honorarios (17-dic-2026)

> **Estado: propuesta, esperando la aprobación de Carlos.** No se construye nada hasta que la apruebe.

hon-4 es la última parte de Honorarios (plan `plan-nomina.md`, bloque C). Cuando termine, el módulo Nómina queda
cerrado. hon-3 ya deja la liquidación aprobada como una compra a nombre del médico, con su retención de ISR (tipo
«02 · Honorarios»), su comprobante, su pago y su asiento. A hon-4 le queda **declarar lo retenido**, darle al médico su
**constancia anual** y su **portal**, y sacar los **reportes**.

## Lo que ya existe y se usa (nada se duplica)
- **El 606 de Compras** (`compras/r606.ts`) ya incluye cada liquidación aprobada, porque es una compra. Sale con el NCF
  (el del médico o el B11), el tipo de retención 02, el ISR retenido y la fecha de pago. Además marca lo que le falta a
  cada fila.
- **Declaraciones de la nómina** (nom-7d, `nomina.declaraciones`):
  - exportar, marcar «presentada» con el número de confirmación y pagar con Tesorería y asiento;
  - vencimientos configurables con aviso en la campana;
  - permiso `puede_declarar_nomina` para el contador.
- **La cuenta 210202 «ISR retenido por pagar (IR-17)»** ya está en el catálogo. Allí cae lo que se retiene al pagar la
  compra del médico.
- **El enlace privado de un solo uso** (hon-3b2), para mandar documentos al médico.
- **La ficha del médico** (`clinico.medicos.usuario_id`) ya puede estar ligada a un usuario de Ecognia.
- **Reportes › Producción** ya tiene «Margen por estudio» y «Producción por médico». La columna de honorarios del margen
  está vacía y espera esta ronda.

## Decisiones (con la recomendada)

| # | Decisión | Recomendada | Otra opción |
|---|---|---|---|
| P1 | **¿Qué cubre el IR-17?** | **Todas las retenciones de ISR del mes**, no solo las de honorarios: también alquileres y otros servicios que retienen en Compras. La DGII recibe un solo IR-17 por mes; si cubre solo honorarios, el contador tendría que sumar a mano el resto. Se agrupa por tipo de retención, con su base y lo retenido, y cuenta lo **pagado en el mes**, que es cuando nace la retención. | Solo los honorarios |
| P2 | **¿Dónde vive el IR-17?** | **En Nómina › Declaraciones**, junto al IR-3: allí ya están el estado (lista, presentada, pagada), el número de confirmación, el pago con asiento y el aviso. Reportes › Contables enlaza ahí (hoy dice «llega con fin-10»). | Una pantalla fiscal aparte en Contabilidad |
| P3 | **¿Archivo o resumen?** | **Resumen para copiar en la Oficina Virtual**: casilla, concepto y monto, más el detalle por compra en Excel. El IR-17 se llena en línea y la DGII no publica un archivo de carga para él. Las casillas van marcadas «por confirmar con su contador», como en nom-7d. | Esperar una guía técnica oficial |
| P4 | **Pago del IR-17** | **Con Tesorería y asiento**: Debe 210202 ISR retenido por pagar · Haber Banco (o Caja). Salda exactamente lo que dejaron las compras del mes. Quien aprobó una liquidación de ese mes no puede pagar la declaración (la misma regla de nom-4 y nom-7d). | Solo marcar «pagada», sin asiento |
| P5 | **El 606** | **Sin 606 nuevo.** Las liquidaciones ya salen en el de Compras. Se agrega una prueba y un aviso en su lista de faltas: «liquidación aprobada sin pagar en el mes» (sin pago no hay fecha de pago ni retención declarada). | Un 606 aparte de honorarios |
| P6 | **Constancia anual de retención** | **Una por médico y año**, en PDF media carta. Va mes por mes con lo bruto, el ISR retenido, el neto y los NCF, firmada por quien la emite. Cuenta lo **pagado en el año**. Se imprime o se manda por el enlace de un solo uso, y queda en la bitácora. En enero aparece un aviso para emitir las del año anterior. | Solo el comprobante de cada pago (ya existe) |
| P7 | **Portal del médico** | **«Mis honorarios», dentro de Ecognia**, para el médico que tiene usuario ligado a su ficha. Muestra: <br>• sus liquidaciones y el detalle con los pacientes **solo con iniciales**; <br>• los PDF de liquidación y de pago; <br>• su constancia anual; <br>• lo que lleva producido en el mes en curso (marcado «estimado»). <br>El servidor solo le entrega lo suyo, por su `usuario_id`. Permiso nuevo **`puede_ver_mis_honorarios`**. El médico sin usuario sigue recibiendo el enlace por correo. | Un portal público con su propio inicio de sesión |
| P8 | **Respuesta del médico desde el portal** | Mientras la liquidación no está aprobada, el médico puede: <br>• **objetar una línea** con su motivo; queda como objeción pendiente, la misma de hon-3a, y avisa en la campana a quien gestiona; <br>• o marcarla **«Conforme»**, que se ve en la lista. <br>Aprobar sigue sin permitir objeciones pendientes (ya es así). La conformidad no es obligatoria para aprobar. | Que la conformidad sea obligatoria |
| P9 | **Dar acceso al portal** | En la ficha del médico, el campo **«Usuario de Ecognia»** para ligarlo a un usuario que ya existe. El usuario se crea en Usuarios, como siempre, y no hay alta automática. Al ligarlo, se le suma `puede_ver_mis_honorarios`. | Crear el usuario desde la ficha |
| P10 | **Reportes** | Todos en Reportes, con Excel y bitácora: <br>• **Honorarios por médico** (rango de meses): bruto, retención, neto, pagado y saldo, en lista y en barras 2D · 3D. <br>• **Honorarios por estudio**: veces, cobrado, honorario y % del cobrado. <br>• **Margen clínica / médico**: cobrado − insumos − honorario = lo que queda a la clínica, por estudio y por médico. <br>El margen y «Producción por médico» que ya existen **toman los honorarios de las liquidaciones**; lo que no está liquidado sale como «estimado» con la regla vigente. | Reportes solo dentro de Nómina › Honorarios |

## Cómo se verá
- **Nómina › Declaraciones:** una fila más, **IR-17 · Retenciones de ISR**, con sus mismas acciones (ver resumen, Excel,
  presentar, pagar). El aviso sale el día 10, cinco días antes, como el IR-3.
- **Nómina › Honorarios › Liquidaciones:**
  - la lista marca «Conforme» u «Objetada por el médico»;
  - el menú ⋯ suma **«Constancia anual»**, que se elige por médico y año.
- **«Mis honorarios»:** una entrada en el menú, solo para quien tiene el permiso. Tiene pestañas *Este mes · Liquidaciones
  · Constancias*, con la lista de Órdenes y una sola acción principal por fila.
- **Reportes › Producción:** el margen ya trae los honorarios. **Reportes › RR. HH.** suma «Honorarios por médico» y
  «Por estudio».

## Rondas
- **hon-4a:** IR-17 (resumen, Excel, presentar, pagar con asiento y aviso), el aviso nuevo del 606 y la constancia anual
  (PDF, envío y aviso de enero). Migración: `ir17` en `nomina.declaraciones`.
- **hon-4b:** portal «Mis honorarios»: permiso, menú, las tres pestañas, objetar y «Conforme», y el usuario en la ficha
  del médico. Migración: `conforme_en` en la liquidación.
- **hon-4c:** reportes de honorarios y el margen con los honorarios reales. Después, el cierre del módulo Nómina:
  `probador-botones`, `escritor-pruebas-modulo`, `auditor-contratos`, guardian-espaciado y la ficha al día.

## Lo que no entra
- El e-CF 41 (comprobante electrónico de compras). Sigue el B11 hasta que exista el envío del e-CF 41 en Finanzas.
- Los TXT oficiales del 606 al 609 y el IT-1: son de fin-10 (Finanzas). El IR-17 de esta ronda queda allí como hecho.
- Que el médico cobre o cambie sus datos bancarios desde el portal: solo consulta y responde.
