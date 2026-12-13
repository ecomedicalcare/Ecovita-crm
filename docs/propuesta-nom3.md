# Propuesta nom-3 · Cálculo de la quincena

Estado: **propuesta para Carlos (13-dic-2026)**. Nada de esto se construye hasta que Carlos lo apruebe. Plan:
[`plan-nomina.md`](plan-nomina.md) §2, §2a y §7; ficha: [`modulos/nomina.md`](modulos/nomina.md). Antes: nom-2 y nom-2b.

## 1. Qué entra en nom-3
- **El cálculo de cada quincena:** para cada empleado activo, lo que gana, lo que se le descuenta y el neto. Cada número
  lleva su explicación («AFP: 2.87 % de RD$ 30,000.00 = RD$ 861.00»).
- **Su flujo:** borrador → calculada → **aprobada por otra persona**. Al aprobar, las novedades quedan aplicadas y las
  cuotas de los préstamos, cobradas.
- **Lo que le cuesta a la clínica:** los aportes del empleador (AFP, SFS, SRL e INFOTEP), para el asiento de nom-4.
- **Vigilancia:** el salario mínimo de la categoría de la empresa y los parámetros marcados «Por confirmar».
- No entra todavía: el volante, el pago y su asiento (nom-4), los archivos de la TSS y la DGII (nom-5), la regalía, las
  vacaciones y la liquidación al salir (bloque D), ni los médicos por honorarios (hon-3).

## 2. Lo que dice la ley (revisado el 13-dic-2026)
| Tema | Regla | Fuente |
|---|---|---|
| Topes de la TSS | Siguen los del 1-feb-2026: salario de referencia RD$ 23,223; AFP hasta 464,460, SFS hasta 232,230 y SRL hasta 92,892 al **mes**. No hay resolución posterior | ✓ [TSS](https://tss.gob.do/tss-informa-nuevos-topes-de-cotizacion-del-regimen-contributivo-del-sdss/) |
| Aportes | Empleado: AFP 2.87 %, SFS 3.04 %. Empleador: AFP 7.10 %, SFS 7.09 %, SRL 1.10 % (según la factura de la TSS), INFOTEP 1 % | ◐ Ley 87-01 y 188-07 (ya en `nomina.parametros`) |
| ISR del asalariado | Se resta lo cotizado a la TSS, se lleva el sueldo del mes al año (× 12), se aplica la escala anual y se divide entre 12 | ✓ DGII, [Guía 11 de retenciones](https://dgii.gov.do/publicacionesOficiales/bibliotecaVirtual/GuiasContribuyente/Impuestos%20y%20Contribuciones/2-Guia-11-Retenciones%20del%20Impuesto%20Sobre%20la%20Renta.pdf) e IR-4 |
| Escala 2026 | Exento hasta 416,220; 15 %, 20 % y 25 % | ✓ DGII |
| Escala 2027 | Exento hasta 480,000 y un tramo nuevo del 27 % (Ley 30-26). **La DGII aún no publica la tabla oficial**; los tramos medios son de la prensa | ◐ cargada como «Por confirmar» |
| Salario diario | Mensual ÷ 23.83 | ✓ Código de Trabajo |
| Salario mínimo | Por la categoría de la empresa (micro 16,993.20 … grande 29,988.00) | ◐ CNS-01-2025 |

La DGII y la TSS trabajan **por mes**. En una nómina quincenal, la práctica es retener la mitad en la 1.ª quincena y
**ajustar en la 2.ª** para que el mes cuadre con el cálculo mensual (decisión D2).

## 3. Diseño

### 3.1 Datos (migración 102)
- `nomina.periodos`: una fila por quincena (`AAAA-MM-01` o `-16`), estado `borrador | calculada | aprobada | pagada`
  (`pagada` llega en nom-4). Guarda quién calculó, quién aprobó y cuándo, y los totales.
- `nomina.recibos`: una fila por empleado y quincena, con bruto, cotizable, gravable, descuentos, neto y el costo del
  empleador.
- `nomina.recibo_lineas`: cada concepto del recibo, con base, cantidad, tasa, monto y el texto que lo explica. Lleva su
  origen: la novedad o la cuota de préstamo que lo produjo.
- Una vez aprobada, la quincena **no se cambia**. Para corregir, se reabre (decisión D5).

### 3.2 El cálculo, paso a paso (en `packages/shared`, con prueba)
1. **Salario de la quincena:** el mensual ÷ 2. Si la persona entró o salió dentro de la quincena, se paga por día
   trabajado (decisión D1).
2. **Novedades aprobadas** de esa quincena (únicas y fijas vigentes): se suman los ingresos y se apartan los descuentos.
3. **TSS del empleado:** AFP y SFS sobre lo que cotiza (salario, comisión, vacaciones), con los topes del mes. Se suman
   los **dependientes adicionales del SFS** (decisión D7).
4. **ISR:** el gravable del mes menos la TSS, × 12, por la escala vigente en la fecha de la quincena, ÷ 12, con el ajuste
   de la 2.ª quincena (D2).
5. **Descuentos, en este orden:** los de ley (TSS, ISR) → embargo → cuota del préstamo o avance → los demás del
   art. 201. **El neto nunca queda negativo** (decisión D4).
6. **Costo del empleador:** AFP 7.10 %, SFS 7.09 %, SRL e INFOTEP sobre la misma base, con sus topes.
7. **Avisos:** salario mensual por debajo del mínimo de la categoría (D6), parámetro «Por confirmar» (D3), empleado sin
   salario, y novedad pendiente de aprobar en esa quincena (no entra hasta que se apruebe).

### 3.3 Flujo y permisos
| Paso | Quién | Qué pasa |
|---|---|---|
| Calcular o recalcular | `puede_calcular_nomina` | Borra y rehace los recibos del borrador. Se puede repetir hasta aprobar |
| Aprobar | `puede_aprobar_nomina`, **otra persona** | Congela la quincena; aplica las novedades y cobra las cuotas |
| Reabrir | `puede_aprobar_nomina`, con nota | Solo antes del pago (nom-4); devuelve novedades y cuotas a pendientes |
| Ver | `puede_ver_nomina` | Lista y detalle; exportar a Excel queda en la bitácora |

Nadie aprueba una quincena en la que él mismo cobra (regla de nom-2b).

### 3.4 Pantalla (pestaña nueva «Quincenas», entre Empleados y Novedades)
- **Lista de quincenas** con la tabla del kit: quincena, estado, empleados, bruto, descuentos, neto y costo total.
  Acción principal: «Calcular la 1.ª quincena de enero» (la siguiente sin aprobar).
- **Detalle de una quincena:**
  - franja de cifras: bruto, descuentos, neto y costo de la clínica;
  - avisos arriba;
  - la tabla por empleado (bruto, TSS, ISR, otros descuentos, neto);
  - acciones Recalcular, Aprobar, Reabrir y Exportar.
- **Recibo de un empleado** (panel lateral): cada línea con su explicación y el enlace a la novedad o al préstamo que la
  originó. Es la vista previa del volante de nom-4.
- En la ficha del empleado, «Préstamos y novedades» suma sus quincenas calculadas.

## 4. Decisiones para Carlos (con la propuesta por defecto)
| # | Pregunta | Propuesta |
|---|---|---|
| D1 | Entrada o salida a mitad de quincena | **Salario diario (mensual ÷ 23.83) × días laborables trabajados**, con tope en la media quincena. Es la regla del Código; la alternativa (÷ 30 por día de calendario) paga distinto en meses de 28 o 31 días |
| D2 | TSS e ISR en quincenas | **Mitad en la 1.ª y ajuste en la 2.ª**, para que el mes cuadre con la TSS y con el IR-3. Si la 1.ª quincena aún no está aprobada, la 2.ª no se aprueba |
| D3 | Escala 2027 sin la tabla oficial de la DGII | Calcular con la cargada, mostrar «Por confirmar» y **no dejar aprobar la 1.ª quincena de enero de 2027** hasta confirmar la tabla (se carga en Parámetros en un minuto cuando la DGII la publique) |
| D4 | Neto insuficiente | Ley y embargo siempre. **La cuota del préstamo que no cabe pasa al final de su tabla** (como «Pausar»), con aviso. Un descuento del art. 201 que no cabe se aplica en parte y el resto queda para la próxima quincena |
| D5 | Corregir una quincena aprobada | **Reabrir con nota, solo antes de pagarla.** Después del pago, la corrección va en la quincena siguiente como novedad (no se toca lo pagado) |
| D6 | Salario por debajo del mínimo | **No deja aprobar** sin una nota que lo justifique (por ejemplo, media jornada), y la nota queda en la bitácora |
| D7 | Costo del dependiente adicional del SFS | Un parámetro con vigencia (monto por dependiente al mes) que Carlos copia de la factura de la TSS; mientras falte, la línea sale en 0 con aviso |
| D8 | Frecuencia | **Solo quincenal**, como se decidió el 9-dic. La mensual queda en el diseño (los datos lo permiten) para cuando haga falta |

## 5. Cómo se prueba
- En shared: casos hechos a mano para salario con tope, ISR exento y con cada tramo, 2.ª quincena con ajuste, entrada a
  mitad de quincena, neto insuficiente y la escala 2027. Cada caso se compara con la calculadora de la DGII.
- En la API: dos usuarios ficticios; calcular, aprobar lo propio da 403, aprobar, ver las cuotas cobradas y las
  novedades aplicadas, reabrir y recalcular.
- En la pantalla: capturas a 1440 y 390 px, claro y oscuro; el guardián de espaciado y los auditores de seguridad y
  finanzas antes de cerrar.
