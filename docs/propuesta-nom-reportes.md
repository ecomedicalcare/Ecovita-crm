# Propuesta nom-9 · Reportes y cierre de Nómina

Estado: **aprobada por Carlos el 15-dic-2026 («Apruebo lo recomendado», D1–D8) y construida.** Al construir: el módulo de
honorarios (hon-1 a hon-4) todavía no existe, así que la columna de honorarios por médico (D3) y la consulta 7 del cuadre
quedan para cuando exista; los documentos de la ficha no tienen fecha de vencimiento, así que los vencimientos salen de la
formación (exequátur, colegiatura y certificaciones); el aviso de 60 días ya estaba en el Resumen (nom-1). Plan: [`plan-nomina.md`](plan-nomina.md), fila «nom-9»,
y el grupo «RR. HH. y Nómina» de [`plan-reportes.md`](plan-reportes.md). Antes: nom-8 (salidas y liquidación, #442).

## 1. Qué entra
- **Costo de la nómina** por departamento, centro de costo, médico y empleado, mes por mes, con lo que paga el empleado
  y lo que pone la clínica (AFP, SFS, SRL e INFOTEP).
- **Provisiones:** lo que la clínica ya debe aunque todavía no lo pague (regalía acumulada, vacaciones ganadas y, como
  referencia, las prestaciones si todos salieran hoy).
- **Vacaciones:** días ganados, tomados y por tomar de cada empleado.
- **Vencimientos:** exequátur, colegiatura, certificaciones y documentos de la ficha que vencen o ya vencieron.
- **Cuadre del bloque «N»** en `tools/cuadre.sql` y la **auditoría de cierre** del módulo.
- **No entra:**
  - la asistencia y las horas extra, que dependen del ponche (pon-1 a pon-4, todavía sin construir);
  - el envío programado por correo, que es de rep-7.

## 2. Decisiones para Carlos (lo recomendado va primero)
| # | Decisión | Recomendado | Otra opción |
|---|---|---|---|
| D1 | Dónde se ven | Una pestaña **«Reportes»** en Nómina, y la misma vista en el módulo Reportes, grupo «RR. HH.» (rep-6) | Solo en el módulo Reportes |
| D2 | De dónde sale el costo | De los **recibos aprobados** de todas las corridas (quincenas, regalía, bonificación y liquidaciones), por el mes de cada corrida | Incluir también las corridas calculadas sin aprobar, marcadas «por aprobar» |
| D3 | Por médico | Los médicos asalariados con su costo de nómina y, en otra columna, sus **honorarios pagados** en el mes, para ver el costo total por médico | Solo la nómina, sin honorarios |
| D4 | Provisiones | **Solo reporte**: el gasto se sigue registrando al aprobar cada corrida, así no se cuenta dos veces | Asiento mensual de provisión (gasto contra pasivo) y que la regalía y las vacaciones descarguen ese pasivo al pagarse; cambia los asientos de nom-4 y nom-7 |
| D5 | Quién ve qué | `puede_ver_nomina` ve los totales por grupo; el detalle **por empleado** (salario de cada persona) solo quien calcula o aprueba la nómina | Todos los que ven Nómina ven el detalle |
| D6 | Vencimientos | Avisar **60 días** antes, en el reporte y como aviso en el Resumen de Nómina | 30 días |
| D7 | Salida | Tabla del kit con su gráfica de barras **2D · 3D** y burbuja; «Exportar a Excel» e «Imprimir» (carta), los dos a la bitácora | Solo Excel |
| D8 | Cierre del módulo | Correr `auditor-finanzas`, `auditor-seguridad`, `auditor-roles`, `auditor-responsive`, `probador-botones` y `escritor-pruebas-modulo`; lo **Crítico** se arregla en esta ronda y lo demás se le lista a Carlos para decidir | Arreglar todo lo que encuentren en esta ronda |

## 3. Cada reporte
**Costo de la nómina (D2, D3).**
- Filtros: rango de meses (por defecto el año en curso) y «agrupar por»: departamento, centro de costo, médico o empleado.
- Columnas: personas, salario bruto, otros ingresos, regalía y bonificación, prestaciones, aportes de la clínica (AFP,
  SFS, SRL e INFOTEP), costo total y su parte del total.
- La gráfica muestra el costo total por grupo.
- Cada grupo abre su detalle mes por mes. Cada empleado abre sus recibos, con «Ver recibo».

**Provisiones (D4)**, al cierre del mes elegido:
- **Regalía acumulada:** lo devengado en el año ÷ 12, con el tope de 5 salarios mínimos; usa el mismo cálculo que la
  regalía.
- **Vacaciones ganadas y no tomadas:** días por el salario diario; usa el saldo de nom-8v.
- **Prestaciones de referencia:** preaviso y cesantía si se desahuciara hoy a cada empleado; usa el motor de nom-8. Es
  solo para saber el riesgo, no se registra.

**Vacaciones:** por empleado, el año de servicio, los días que le tocan, los tomados, el saldo y los vencidos (más de un
año sin disfrutar, art. 177).

**Vencimientos (D6):** formación y documentos de la ficha con su fecha de vencimiento, vencidos primero, con «Abrir la
ficha».

## 4. Cuadre del bloque «N» (`tools/cuadre.sql`)
Cada consulta debe devolver cero filas:
1. Recibos cuyas líneas no suman el neto.
2. Corridas aprobadas o pagadas sin su asiento confirmado, o con un asiento que no cuadra.
3. Recibos pagados cuyo pago no coincide con el neto.
4. Liquidaciones aprobadas con el empleado todavía activo, o anuladas con el empleado de baja.
5. Lo retenido de ISR y TSS en el mes que no coincide con lo declarado (IR-3 y la TSS de nom-7d).
6. Recibos de salario bajo el mínimo sin su aviso aprobado.
7. Un honorario liquidado dos veces.

## 5. Datos y pantallas
- **Sin migración:** todo sale de lo que ya está guardado (recibos, líneas, asientos, ausencias, formación y documentos).
- API: acciones de lectura `reporte-costo`, `reporte-provisiones`, `reporte-vacaciones` y `reporte-vencimientos` en
  `/api/nomina`, con `puede_ver_nomina` y el detalle por persona según D5. Las exportaciones van a la bitácora.
- Web: carpeta `nomina/reportes/` con `Alternar` o un selector para los cuatro reportes, filtros, la tabla de Órdenes y la
  gráfica del kit. La misma pieza se usa en el módulo Reportes.

## 6. Pruebas
- shared: agrupar el costo, las provisiones y el reparto del aporte de la clínica (vitest, datos ficticios).
- API: permisos de D5, rango de meses y que solo cuenten las corridas aprobadas.
- El cuadre «N» corrido sobre la base de pruebas sin filas.

## 7. Auditoría de cierre (D8, 15-dic-2026)
**Arreglado en esta ronda** (fallas sin cambio de permisos):
- Roles: «Reabrir» se oculta a quien cobra en la corrida; «Editar» se oculta en la novedad o ausencia propia (nuevo
  campo `suya` en ausencias); «Pagar» una declaración se oculta a quien la presentó (campo `propia`). Antes la API
  respondía 403 después del clic.
- SEG-1: el CSV de los reportes escapa `= + - @` como el de las quincenas (`nomina/csv.ts`, con prueba).
- SEG-2: `ausencia-citas` (nombres de pacientes) exige `puede_aprobar_nomina`; la pantalla solo la usa al aprobar.
- FIN-5: C103 suma el INFOTEP en la TSS, como la exportación (ya no da falsas alarmas).

**Aprobado por Carlos el 15-dic-2026 («Apruebo lo recomendado») y construido en esta misma ronda** (FIN-6 y FIN-7 se hicieron en nom-9b):
- ROL/SEG-3: con solo `puede_ver_nomina` se ven salarios por persona en Empleados, la quincena, el recibo, el CSV de la
  quincena, el volante y los vencimientos del Resumen. Choca con D5 (nom-1 aprobó la ficha con ver). Propuesta: mismo
  corte que los reportes (detalle solo con calcular o aprobar).
- SEG-4: un departamento o centro de una sola persona deja ver su costo; propuesta: juntar en «Otros» los grupos de
  menos de 3 personas para quien solo ve.
- ROL: un empleado puede pausar la cuota de su propio préstamo y quitar su propio descuento; y el archivo del banco se
  ofrece a quien aprobó la corrida. Propuesta: bloquear lo propio y que el banco lo baje solo quien paga.
- FIN-1: se puede declarar el mes con solo la 1.ª quincena aprobada, y aprobar o reabrir después descuadra lo declarado.
  Propuesta: exigir el mes completo, recalcular al presentar y bloquear aprobar o reabrir un mes ya declarado.
- FIN-2: el INFOTEP del 0,5 % de la bonificación queda en «INFOTEP por pagar» y ninguna declaración lo salda. Propuesta:
  guardarlo en el recibo y sumarlo a la TSS.
- FIN-3 y FIN-4: reabrir la regalía o la 1.ª quincena después de una liquidación aprobada deja sin regalía o descuadra
  los topes del mes. Propuesta: rechazar ese reabrir con 409.
- FIN-6 (Mejora): reabrir no regresa la cuota que pasó al final del préstamo. FIN-7 (Mejora): los pagos de regalía,
  bonificación y quincena del mismo día comparten referencia.

**Cómo quedó lo aprobado:**
- D5 en toda Nómina (`veDetalle`/`veRecibos` en `nomina/comun.ts`): con solo ver, la lista no trae el salario, la ficha no
  muestra «Salario», la corrida trae los totales sin recibos ni Excel, y el recibo, el volante y la regalía estimada dan
  403. Los recibos los ve también quien paga, porque paga uno por uno. El Resumen dice cuántas habilitaciones vencen, sin
  nombres. Departamentos o centros de menos de 3 personas van a «Otros» para quien solo ve.
- Préstamo y novedad propios: no se pausa la cuota ni se quita la novedad a tu nombre. El archivo del banco no lo baja
  quien aprobó la corrida.
- FIN-1: el mes se declara con sus dos quincenas aprobadas; al presentar la TSS se recalcula y, si cambió, pide bajar el
  archivo de nuevo; con el IR-3 o la TSS del mes presentados no se aprueba ni se reabre ninguna corrida de ese mes
  (`quincenas-cierre.ts`).
- FIN-2: el 0,5 % de INFOTEP de la bonificación entra en la TSS del mes (y en C103), así «INFOTEP por pagar» se salda.
- FIN-3/FIN-4: no se reabre la regalía ni la quincena que una liquidación aprobada ya usó.
- Reportes › RR. HH. y nómina ya no muestra la tarjeta «Este mes» (tiene su propio rango).
- ESP-3, RES-001/003/005, BTN-004/005, FIN-6 y FIN-7: aprobados aparte y construidos en nom-9b (ver la ficha).
