# Propuesta nom-7 · Regalía pascual y bonificación

Estado: **aprobada por Carlos el 15-dic-2026 («Apruebo lo recomendado», D1–D8) y construida** en `modulo/nom-reg` (migración 108). Plan:
[`plan-nomina.md`](plan-nomina.md), fila «nom-7 Regalía pascual y bonificación». Antes: nom-8v (vacaciones y licencias).

## 1. Qué entra
- **Regalía pascual (salario de Navidad):** Ecognia la calcula por empleado con lo que cobró en el año. Se paga en una
  **corrida aparte**, con su volante, su archivo del banco, su pago y su asiento, igual que una quincena.
- **Bonificación (participación en los beneficios):** una calculadora del 10 % de la utilidad del año, repartida con los
  topes de la ley. Se paga en su propia corrida.
- **Reporte** de la regalía y de la bonificación por empleado, en Excel y PDF, con su bitácora.
- **No entra:** la liquidación al salir (nom-8). Allí se paga la regalía proporcional de quien sale; aquí solo se muestra.

## 2. Reglas de ley (con su fuente; lo «◐» está por confirmar en el texto oficial)
| Tema | Regla | Fuente |
|---|---|---|
| Regalía | 1/12 del salario ordinario devengado en el año calendario | CT art. 219 |
| Tope | No más de 5 salarios mínimos | CT art. 219 |
| Plazo | A más tardar el 20 de diciembre | CT art. 220 |
| Base | No entran las horas extra ni la bonificación | CT art. 219 |
| Protección | No se embarga, no se cede y no paga impuestos | CT art. 222 |
| ISR | Exenta hasta el límite legal | Código Tributario art. 299; ◐ Ley 30-26 |
| TSS | No es salario cotizable | ◐ Ley 87-01 |
| Bonificación | El 10 % de la utilidad neta del año | CT art. 223 |
| Tope por persona | 45 días de salario con menos de 3 años; 60 días con 3 años o más | CT art. 223 |
| Plazo | Entre 90 y 120 días después del cierre del año fiscal | CT art. 224 |

## 3. Decisiones para Carlos (lo recomendado va primero)
| # | Pregunta | Recomendado | Otra opción |
|---|---|---|---|
| D1 | ¿Con qué base se calcula la regalía? | **Lo devengado en las quincenas aprobadas del año.** Entra el salario y los conceptos marcados «entra en regalía» (las comisiones, si usted las marca). Los meses de antes de Ecognia se estiman con el salario de entonces, y quien prepara la nómina puede corregir ese monto con una nota | El salario vigente × los meses trabajados |
| D2 | ¿Cómo se paga? | **Una corrida «Regalía 2026», aparte de la quincena.** Tiene su volante, su archivo del banco y su pago, y avisa si se acerca el 20 de diciembre | Una línea más en la 1.ª quincena de diciembre |
| D3 | ¿Se le descuenta algo? | **Nada:** ni préstamos ni otros descuentos (art. 222). Se paga completa, sin ISR ni TSS, hasta el tope de 5 salarios mínimos | Permitir descuentos con autorización escrita |
| D4 | ¿Quién la recibe? | **Todos los empleados de nómina que trabajaron en el año.** Los honorarios no. Quien entró en el año recibe la proporción. Quien salió aparece como «se paga en la liquidación» | Solo los activos el 1 de diciembre |
| D5 | Bonificación: ¿de dónde sale la utilidad? | **Del estado de resultados de Contabilidad del año fiscal.** Se puede corregir a mano con una nota, porque la cifra final la da el contador | Siempre a mano |
| D6 | Bonificación: ¿cómo se reparte? | **Según la ley:** el 10 % se reparte en proporción al salario y a los días trabajados. Nadie recibe más de su tope de 45 o 60 días. Lo que sobre del tope no se reparte | Partes iguales |
| D7 | Contabilidad | **Un asiento al aprobar** cada corrida: gasto de regalía o de bonificación contra «por pagar». Al pagar, sale del banco o de la caja, igual que la quincena | Además, la provisión de 1/12 cada mes |
| D8 | Aprobación | **La misma de la quincena:** uno calcula, otro aprueba (`puede_aprobar_nomina`) y paga quien tiene `puede_pagar_nomina` | Sin aprobación aparte |

## 4. Datos (migración 108)
- `nomina.periodos` gana un **tipo** (`quincena`, `regalia`, `bonificacion`) y el año. Así la corrida especial reusa los
  recibos, las líneas, el volante, el banco, el pago y el asiento que ya existen.
- `nomina.ajustes_regalia`: la corrección a mano de la base de un empleado, con su nota y quién la hizo (D1).
- Parámetros con vigencia: `bonificacion_pct` (10), `bonificacion_dias_menos_3` (45), `bonificacion_dias_3_mas` (60)
  y `regalia_tope_minimos` (5).

## 5. Pantallas
- **Pestaña Quincenas:** el botón «Regalía 2026» (y «Bonificación 2026» cuando se abra) crea la corrida. La lista de
  corridas muestra su tipo.
- **Detalle de la corrida regalía:** por empleado, la base del año mes por mes, ÷ 12, el tope y lo que se paga, con su
  explicación. «Corregir base» pide una nota. Después: aprobar, pagar, volantes y archivo del banco, como una quincena.
- **Bonificación:** la utilidad del año (traída de Contabilidad o escrita), el 10 %, el tope de cada uno y el reparto.
- **Ficha del empleado › Salario:** la regalía estimada del año en curso.

## 6. Pruebas
- **shared:**
  - regalía de un año completo, de quien entró en marzo y de quien pasa el tope;
  - qué conceptos entran en la base;
  - reparto de la bonificación con topes de 45 y 60 días;
  - días proporcionales.
- **API:**
  - no se aprueba lo que uno calculó;
  - la corrida no lleva ISR, TSS ni cuotas;
  - el asiento cuadra;
  - no se crea dos veces la del mismo año.
- **Antes de cerrar:** `guardian-espaciado`, `probador-botones` y `escritor-pruebas-modulo`.

## 7. Fuentes consultadas
- [Regalía y bonificación, arts. 219 y 223 (Hacecuentas)](https://hacecuentas.com/do/trabajo/regalia-y-bonificacion)
- [El salario de Navidad (Pellerano & Herrera)](https://phlaw.com/es/el-salario-navidad/)
- [Regalía pascual 2026: cuándo se paga y cómo calcularla (Revista Mercado)](https://revistamercado.do/market-brief/finanzas/regalia-pascual-2026-rd-cuando-se-paga-como-calcular/)
- [Exención de ISR de la regalía con la Ley 30-26 (Siempre al día)](https://siemprealdia.co/republica-dominicana/impuestos/exencion-de-isr-sobre-la-regalia-pascual/)
- [¿Te pueden descontar el doble sueldo? (Revista Mercado)](https://revistamercado.do/money-invest/daily-news/te-pueden-descontar-el-doble-sueldo-lo-que-dice-el-codigo-de-trabajo-sobre-lo-que-pueden-retenerte/)
- [Consulta técnica 28-2024 de la DGII sobre comisiones](https://dgii.gov.do/legislacion/consultas/Consultas%20Tecnicas%202024/Noviembre/Consulta%2028-Retenci%C3%B3n%20ISR%20comisiones%20adicionales%20a%20salarios.pdf) (◐ por leer completa: si las comisiones entran en la base)
