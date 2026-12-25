# Propuesta nom-8 · Salidas y liquidación

Estado: **aprobada por Carlos el 15-dic-2026 («Apruebo lo recomendado», D1–D9) y construida** (migración 109). Al construir:
la marca «entra en prestaciones» es la misma «Entra en la regalía» del concepto (el mismo salario ordinario); la cuenta de
prestaciones es la 610106 «Prestaciones laborales» del catálogo; la dimisión la comunica el trabajador (art. 100), así que
solo desahucio y despido llevan la carta a Trabajo. Plan: [`plan-nomina.md`](plan-nomina.md), fila «nom-8
Salidas». Antes: nom-7 (regalía y bonificación, #440).

## 1. Qué entra
- **Registrar la salida** de un empleado con su causa: renuncia, desahucio, despido, dimisión o mutuo acuerdo.
- **Liquidación calculada por Ecognia:** salario pendiente, vacaciones no disfrutadas, regalía proporcional, preaviso y
  cesantía cuando tocan, menos lo que se le pueda descontar. Cada número lleva su explicación y su artículo.
- Se paga en una **corrida aparte** (como la regalía), con su volante, su archivo del banco, su pago y su asiento.
- **Documentos en PDF:** la comunicación a Trabajo (DGT) y el **recibo de descargo** que firma el empleado.
- **Avisos de plazo:** comunicarlo a Trabajo y pagar dentro de los 10 días.
- La **novedad de salida en la TSS** ya sale sola de la ficha (nom-5): aquí solo se comprueba que aparezca.
- **No entra:**
  - la indemnización del art. 95 (hasta 6 meses de salario), que la fija un tribunal;
  - la provisión mensual de prestaciones, que va en nom-9.

## 2. Reglas de ley (Código de Trabajo, Ley 16-92; lo «◐» está por confirmar en el texto oficial)
La reforma del Código pasó el Senado, pero sigue pendiente en la Cámara de Diputados (prensa, abril de 2026). Por eso
cada cifra va en `parametros` con vigencia: si la ley cambia, se agrega una fila y no se toca el código.

| Tema | Regla | Fuente |
|---|---|---|
| Salario diario | Promedio mensual del último año ÷ 23.83 | Práctica del Ministerio de Trabajo ◐ |
| Preaviso | 7 días (de 3 a 6 meses), 14 días (de 6 a 12 meses) o 28 días (más de 1 año) | CT art. 76 |
| Cesantía | 6 días (de 3 a 6 meses), 13 días (de 6 a 12 meses), 21 días por año (de 1 a 5 años) o 23 días por año (más de 5 años) | CT art. 80 ◐ fracciones |
| Vacaciones | Lo que quede sin disfrutar, más la proporción del año en curso | CT arts. 177, 180 y 182 |
| Regalía | La proporción del año, sin tope de meses | CT art. 220 |
| Plazo de pago | 10 días. Si se pasa, un día de salario por cada día de atraso | CT art. 86 |
| Aviso a Trabajo | 48 horas si es despido o dimisión; 3 días si es desahucio | CT arts. 77, 91 y 100 |
| Impuestos | Preaviso y cesantía no pagan ISR ni TSS. El salario pendiente y las vacaciones sí | Código Tributario art. 299 ◐ |

**Qué paga cada causa:**
| Causa | Derechos adquiridos (salario, vacaciones, regalía) | Preaviso | Cesantía |
|---|---|---|---|
| Desahucio del empleador | Sí | Sí, si no se dio el aviso | Sí |
| Renuncia (desahucio del trabajador) | Sí | No (D3) | No |
| Despido justificado | Sí | No | No |
| Dimisión justificada | Sí | Sí | Sí |
| Mutuo acuerdo | Sí | Lo que se pacte | Lo que se pacte |

## 3. Decisiones para Carlos (lo recomendado va primero)
| # | Pregunta | Recomendado | Otra opción |
|---|---|---|---|
| D1 | ¿Dónde se registra la salida? | **En la ficha del empleado.** «Dar de baja» pasa a ser «Registrar salida»: pide la causa, la fecha del aviso y la del último día, y crea la liquidación en borrador. La ficha queda «de baja» cuando la liquidación se aprueba | Un apartado aparte, «Salidas», con su propia lista |
| D2 | ¿Con qué salario se calcula? | **El promedio de los últimos 12 meses** de las quincenas aprobadas (salario y conceptos «entra en prestaciones»), ÷ 23.83. Los meses de antes de Ecognia se estiman con el salario de entonces, como en la regalía | El salario vigente ÷ 23.83 |
| D3 | Renuncia sin el preaviso al empleador | **No se le descuenta:** se anota en la liquidación que no avisó, y el cobro queda a decisión de la clínica | Descontarle los días de preaviso que no dio |
| D4 | Préstamos y avances pendientes | **Se descuentan solo de los derechos adquiridos**, con la nota «saldo del préstamo n.º X». El preaviso y la cesantía se pagan completos. Si no alcanza, el resto queda como saldo pendiente del préstamo | No descontar nada y cobrarlo aparte |
| D5 | Mutuo acuerdo | **Los derechos adquiridos más un monto pactado**, escrito a mano con una nota. El preaviso y la cesantía de ley se muestran como referencia | Pagar siempre las prestaciones completas |
| D6 | Bonificación del año | **Se muestra como pendiente:** se paga después, en la corrida de bonificación del año, si hubo utilidad, en proporción a los días trabajados | Estimarla y pagarla en la liquidación |
| D7 | Documentos | **Dos PDF media carta:** la comunicación a la DGT (desahucio, despido o dimisión) y el recibo de descargo con el desglose y la línea de firma. La copia firmada se sube a la ficha y queda privada | Además, la carta al empleado |
| D8 | Contabilidad | **Un asiento al aprobar:** gasto de sueldos para el salario y las vacaciones, gasto de prestaciones laborales para el preaviso y la cesantía (cuenta nueva), y regalía contra «por pagar». El pago sale de Tesorería como la quincena | Todo a gasto de sueldos |
| D9 | Aprobación | **La misma de la quincena:** uno calcula y otro aprueba (`puede_aprobar_nomina`). Paga quien tenga `puede_pagar_nomina`. Si la liquidación se anula antes del pago, el empleado vuelve a «activo» | Sin aprobación aparte |

## 4. Datos (migración 109)
- **`nomina.periodos`:** gana el tipo `liquidacion`. Cada liquidación es una corrida de un solo recibo y reusa el
  volante, el banco, el pago y el asiento. El índice único de las corridas especiales queda solo para regalía y
  bonificación.
- **`nomina.liquidaciones`:**
  - el empleado y la corrida;
  - la causa, la fecha del aviso y el último día;
  - si se dio el preaviso y si se comunicó a la DGT (con su fecha);
  - el salario promedio y el diario;
  - el monto pactado y su nota;
  - quién la registró y el borrado lógico.
- **Parámetros con vigencia:**
  - `prestaciones_divisor` (23.83);
  - las escalas de preaviso y de cesantía (arts. 76 y 80);
  - `liquidacion_plazo_dias` (10).
- **Concepto y cuenta:**
  - la bandera «entra en prestaciones»;
  - la cuenta `nom_cuenta_prestaciones_id` en los ajustes.

## 5. Pantallas
- **Ficha › «Registrar salida»:** un modal con la causa, las fechas y si se dio el preaviso. Al guardar, abre la liquidación.
- **Detalle de la liquidación** (en Quincenas, con el tipo «Liquidación de Ana Pérez»):
  - la antigüedad, el salario promedio y el diario;
  - cada renglón con sus días, su base y su artículo;
  - los descuentos y lo pendiente (bonificación);
  - el plazo de 10 días con su cuenta atrás;
  - imprimir la comunicación a la DGT y el descargo;
  - aprobar, pagar, el volante y el archivo del banco, como una quincena.
- **Lista de Quincenas:** las liquidaciones se ven con su tipo. Un aviso señala las que están por vencer el plazo.

## 6. Pruebas
- **shared:**
  - las escalas de preaviso y cesantía en cada tramo (2 meses, 5 meses, 11 meses, 3 años y 7 años);
  - el salario diario con el promedio;
  - las vacaciones pendientes y proporcionales;
  - la regalía proporcional;
  - qué paga cada causa;
  - el préstamo que no alcanza.
- **API:**
  - no se aprueba lo que uno calculó;
  - preaviso y cesantía no llevan ISR ni TSS;
  - el asiento cuadra;
  - anular devuelve al empleado a «activo»;
  - no hay dos liquidaciones abiertas del mismo empleado.
- **Antes de cerrar:** `guardian-espaciado`, `probador-botones` y `escritor-pruebas-modulo`.

## 7. Fuentes consultadas
- [Liquidación laboral en RD 2026, Ley 16-92 (FiniquitoJusto)](https://finiquitojusto.com/guias-de-finiquito-y-liquidacion/dominicana/liquidacion-laboral-republica-dominicana/)
- [Prestaciones si renuncias o te despiden en 2026 (Revista Mercado)](https://revistamercado.do/market-brief/finanzas/cuanto-te-toca-de-prestaciones-si-renuncias-o-te-despiden-en-2026-lo-que-dice-el-codigo-de-trabajo/)
- [Desahucio en RD: qué es y cómo se calcula (Siempre al día)](https://siemprealdia.co/republica-dominicana/derecho-laboral/desahucio-en-republica-dominicana/)
- [Prestaciones laborales en RD (Alegra)](https://blog.alegra.com/republica-dominicana/prestaciones-laborales-rd/)
- [La reforma laboral sigue pendiente en el Congreso (Acento)](https://acento.com.do/economia/reforma-al-codigo-de-trabajo-sigue-pendiente-en-el-congreso-tras-mas-de-un-ano-de-debates-9640361.html)
- ◐ Por verificar en el texto oficial y en la calculadora del Ministerio de Trabajo: las fracciones de la cesantía, el
  divisor 23.83 y la exención de ISR.
