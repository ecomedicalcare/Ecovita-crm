# Honorarios: cómo se hace en la vida real (investigación para hon-2)

> **Aprobada por Carlos el 16-dic-2026** («Apruebo A1 a A6»). hon-2a construida (A1, A2, A4, A6); hon-2b construida (A3).
> Ajuste al construir A2: el reclamo se crea solo al completar la cita, así que la señal es si la clínica lo **envió**.
>
> 16-dic-2026. Carlos pidió investigar «como se haría realmente» los dos datos que faltaban: qué médicos le facturan
> directo a la ARS y la tabla de acuerdos. Fuentes al final. **No es asesoría legal ni fiscal:** la tasa de retención y
> su base se confirman con su contador antes de hon-3.

## 1. Lo que dice la norma y la práctica en RD
1. **Quien tiene contrato con la ARS le factura a la ARS.** El médico que firma contrato con la ARS le factura a la
   ARS, no al afiliado, y no puede cobrarle extras al paciente por lo cubierto (Sisalril, sep-2026). Al afiliado solo le
   toca la cuota moderadora (copago) y las diferencias autorizadas.
2. **La ARS paga en 10 días** los honorarios de médicos y prestadores (Ley 87-01, art. 171, según la DIDA). En la
   práctica hay atrasos y **glosas** (partes que la ARS no paga).
3. **Dos caminos reales por cada médico y cada ARS:**
   - **Lo factura la clínica** con su código de prestador. La ARS le paga a la clínica y la clínica le paga al médico
     su parte. Es lo normal en estudios hechos con equipos de la clínica (sonografía, rayos X).
   - **Lo factura el médico** con su propio código de prestador de esa ARS. La ARS le paga a él directo, y la clínica
     solo le liquida lo que cobró al paciente (o nada). Es común en consultas y en médicos con contrato propio.
   Un mismo médico puede ir por un camino con una ARS y por el otro con otra. **Por eso el dato es «médico × ARS», no
   «médico».**
4. **El dato real sale de los contratos**, no de una lista que alguien recuerde. Cada ARS le da al médico un **código de
   prestador** (y la autorización se pide con el código de quien factura). Si el médico tiene código propio en esa ARS
   y la autorización sale con su código, la factura es suya.
5. **Impuestos del pago al médico (para hon-3):**
   - Persona física: la clínica retiene ISR. **Desde el 1-jul-2026 la retención sobre honorarios pasó de 10 % a 15 %**
     (Ley 30-26, art. 17, que modifica el 309 del Código), como pago a cuenta, y se declara en el IR-17. Las fuentes no
     coinciden en la base exacta: **se confirma con el contador.**
   - Sociedad con RNC: no se le retiene ese ISR; emite su propio comprobante fiscal.
   - Persona física sin comprobante propio: la clínica emite el comprobante de compras.

## 2. Lo que Ecognia ya sabe (y puede usar)
- Cada cita con seguro guarda la ARS, el afiliado, **la autorización** y la cobertura por estudio (migración 069).
- Cada cita con cobertura que factura la clínica crea un **reclamo** a la ARS con su estado: por reclamar, reclamado,
  pagado, glosado o anulado. **Si la clínica no le reclamó a la ARS una cita con cobertura, lo más probable es que la
  haya facturado el médico.**
- Lo que falta: el **código de prestador** del médico en cada ARS y **quién factura** en cada par médico × ARS.

## 3. Propuesta (decisiones agrupadas)
| # | Decisión | Recomendado |
|---|---|---|
| A1 | Dónde se anota quién factura | En la ficha del médico, una tabla **«ARS y códigos»**: por ARS, su código de prestador y «Factura: la clínica / el médico». Reemplaza la lista «ARS que factura él mismo» del acuerdo (se migra sola). |
| A2 | Cómo se llena la primera vez, sin que usted lo recuerde | Un reporte **«¿Quién le factura a la ARS?»**: por médico × ARS, en los últimos 6 meses, cuántas citas con cobertura tuvieron reclamo de la clínica y cuántas no. Si casi todas tienen reclamo → «la clínica»; si casi ninguna → «el médico». Ecognia lo **sugiere** y usted lo confirma con un clic, médico por médico. Nada se cambia solo. |
| A3 | Qué se le liquida (hon-2) | Si factura la clínica: la regla del médico sobre todo lo cobrado (paciente + ARS), y la parte de la ARS **solo cuando la ARS paga**; si hay glosa, baja la base. Si factura el médico: la regla solo sobre lo que pagó el paciente, y la parte de la ARS no se le liquida. |
| A4 | Aviso de cobro doble | Si una cita de un médico que «factura él» tiene reclamo de la clínica (o al revés), sale en la campana y en el reporte, antes de liquidar. |
| A5 | La tabla de acuerdos | No hace falta esperarla para construir: hon-2 se prueba con datos ficticios y la tabla real se carga en Nómina › Honorarios cuando la tenga (o la escribe su contador ahí mismo, con su historial). |
| A6 | Retención (hon-3) | 15 % para persona física desde el 1-jul-2026 como valor inicial **editable** en Configuraciones › Nómina y personal, con su fecha «desde», y nada se paga hasta que su contador la confirme. |

## 4. Fuentes
- Sisalril sobre cobros extra de médicos contratados por ARS: https://n.com.do/2026/09/03/cesareas-medicos-y-clinicas-contratados-por-ars-no-pueden-hacer-cobros-extras-advierte-sisalril/
- Ley 87-01 y honorarios: https://n.com.do/2026/09/02/cesareas-y-pagos-adicionales-esto-establece-la-ley-87-01-sobre-los-honorarios-medicos/
- Copago y facturación a la ARS: https://www.diariolibre.com/actualidad/salud/2024/05/24/copago-medico-y-su-legalidad-en-el-sistema-juridico-dominicano/2732234
- DIDA, plazo de pago de las ARS: https://www.dida.gob.do/noticias/dida-llama-a-las-ars-a-cumplir-con-el-pago-puntual-a-medicos-y-prestadores-de-salud/
- Retención 10 % → 15 % desde el 1-jul-2026: https://acento.com.do/economia/aumento-de-retencion-del-isr-entra-en-vigor-este-miercoles-1-de-julio-pasara-de-10-a-15-9709675
- PwC, cambios de la Ley 30-26: https://www.pwc.com/ia/es/publicaciones/Noticias-Tax-Legal/Tax-and-legal-2026/modificaciones-Ley-30-26.pdf
