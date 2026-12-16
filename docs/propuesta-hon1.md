# Propuesta hon-1 · Honorarios médicos: acuerdos por médico y simulador (16-dic-2026)

> **Aprobada por Carlos el 16-dic-2026** («Apruebo lo recomendado», H1–H12). hon-1a construida; hon-1b en curso.

Estado: **propuesta, espera la aprobación de Carlos.** No se construye nada hasta que la apruebe.

Es lo siguiente de Nómina: el módulo no se cierra hasta terminar honorarios (hon-1 a hon-4). Ya están aprobadas las bases
del plan (`plan-nomina.md` §4 y §8a):
- se paga sobre **lo cobrado**, sin ITBIS, y el descuento al paciente se reparte en proporción;
- los insumos se descuentan solo en los estudios que Carlos marque;
- hay una regla por familia o especialidad, con excepciones por médico;
- la parte de la ARS se paga cuando la ARS paga, y la glosa baja la base;
- **no hay comisión por referir**.

hon-1 solo arma **las reglas**: quién cobra cuánto por cada servicio. El cálculo de cada parte (hon-2) y la liquidación con
retención y pago (hon-3) vienen después, cada uno con su propuesta.

## Lo que ya existe y se usa
- **Catálogo de servicios** (`finanzas.items`), con categoría y subcategoría. La categoría es la «familia»: Consultas,
  Sonografías, Rayos X…
- **Médicos** (`clinico.medicos`), con su especialidad.
- **Producción por médico** (`agenda/dinero.ts`): cada cobro dice cuánto es de cada médico y de cada estudio. Es la misma
  cifra del recibo de cierre. El simulador la usa tal cual.

## Decisiones (con la recomendada)

| # | Decisión | Recomendada |
|---|---|---|
| H1 | **Dónde vive** | Nómina › pestaña nueva **«Honorarios»** con `Alternar` **Acuerdos · Simulador**. En hon-2 y hon-3 se le suman Producción y Liquidaciones. La ficha del médico (módulo Médicos) muestra su acuerdo en solo lectura, con un enlace. |
| H2 | **Reglas de la clínica y excepciones** | Una **tabla de la clínica** con una regla por familia (categoría), por servicio o por especialidad. Cada médico puede tener **excepciones**. Gana la regla más precisa: médico + servicio → médico + familia → médico (todo) → clínica + servicio → clínica + familia → clínica + especialidad del médico → clínica (todo). La pantalla dice siempre qué regla se aplicó y por qué. |
| H3 | **Modelos de una regla** | **Porcentaje** (por defecto), **monto fijo por estudio**, o **fijo + porcentaje**. A nivel del acuerdo, opcionales: **escalonado por volumen** (por ejemplo, 50 % hasta 100 estudios en el período y 55 % después) y **mínimo garantizado al mes**. «Salario más % sobre una meta» no va aquí: va por Nómina como el concepto «comisión por producción», que cotiza TSS. |
| H4 | **Rol en el estudio** | Cada regla es de un rol: **realiza** (el médico de la línea o del estudio, por defecto), **informa** (quien firma el informe en PACS) o **asiste**. Si un rol no tiene regla, no cobra nada. Así dos médicos del mismo estudio cobran cada uno su parte. |
| H5 | **Insumos** | La regla tiene la casilla «Descontar insumos». Apagada por defecto; se enciende solo en los estudios que Carlos marque (§8a). |
| H6 | **Vigencia** | Cambiar un acuerdo crea una versión nueva **desde una fecha**, y la anterior queda en el historial. Lo que ya se liquidó nunca se recalcula. No se puede poner una fecha anterior a una liquidación aprobada. |
| H7 | **Médico sin acuerdo propio** | Usa la tabla de la clínica. El médico que es empleado y no cobra honorarios se marca **«No cobra honorarios»**, y en la lista se ve así, para que no quede ninguno en el aire. |
| H8 | **Cómo cobra el médico** | En el acuerdo se anota si cobra como **persona física** o por **sociedad** (con su RNC), y si emite su propio comprobante. Se guarda ahora y se usa en hon-3 (retención y comprobante). La tasa de retención se verifica con la norma vigente y con su contador antes de hon-3: no se fija aquí. |
| H9 | **Médicos que facturan directo a la ARS** | En el acuerdo, la lista de ARS a las que el médico les factura él mismo. Esas partes no se le liquidan (hon-2) y salen en un reporte, para que nadie cobre dos veces. |
| H10 | **Simulador** | Se elige un médico y un período ya pasado (por defecto, la quincena anterior). Muestra, estudio por estudio, cuánto cobraría con su regla actual y con una regla de prueba, lado a lado, con el total y la diferencia. No guarda nada. Sirve para negociar un acuerdo antes de firmarlo. |
| H11 | **Permisos** | Permiso nuevo **«Honorarios médicos» (`puede_gestionar_honorarios`)** para ver y cambiar acuerdos y usar el simulador. Las cifras de honorarios son sensibles: no las ve quien solo ve Nómina. Aprobar liquidaciones (hon-3) pedirá además `puede_aprobar_nomina`, y no puede aprobar quien calculó. |
| H12 | **Bitácora** | Cada cambio de acuerdo o de regla va a la bitácora con el antes y el después. |

## Maqueta (texto)

**Nómina › Honorarios › Acuerdos**
1. Tarjetas de arriba: médicos con acuerdo propio · médicos con la tabla de la clínica · «No cobra honorarios» · reglas
   vigentes.
2. Bloque **«Tabla de la clínica»**: lista (la de Órdenes) con Familia o servicio · Rol · Modelo · Valor · Insumos ·
   Acciones. Botón «Nueva regla».
3. Bloque **«Médicos»**: lista con Médico · Especialidad · Acuerdo (propio, de la clínica o no cobra) · Excepciones ·
   Vigente desde · Acciones (editar, historial).
4. **Ventana del acuerdo** de un médico, con cuatro partes:
   - cómo cobra (persona física o sociedad, RNC y comprobante);
   - escalonado y mínimo, si tiene;
   - ARS a las que factura directo;
   - sus excepciones, con «Agregar excepción».

   Arriba, «Vigente desde» con la fecha. Al guardar, pide confirmar si crea una versión nueva.

**Nómina › Honorarios › Simulador**
- Filtros: médico, período y «Regla de prueba» (porcentaje o fijo por familia).
- Lista: Fecha · Servicio · Base cobrada · Regla actual → monto · Regla de prueba → monto · Diferencia.
- Totales arriba en tarjetas, con la diferencia en verde o rojo.
- Exportar a Excel, con registro en la bitácora.

## Lo que necesito de Carlos
1. Que apruebe H1–H12, o que me diga qué cambia.
2. **La tabla actual de acuerdos** (aunque sea a mano): por médico, cuánto cobra por cada familia o estudio. Si todavía
   no la tiene lista, construyo con **datos ficticios** y él la carga después desde la pantalla.
3. Qué médicos le facturan directo a qué ARS (se puede cargar después; hace falta antes de hon-2).

## Partes de la ronda
- **hon-1a:** migración (acuerdos, versiones, reglas, ARS directas), permiso nuevo, API con bitácora, pestaña Honorarios ›
  Acuerdos y la ficha del médico en solo lectura.
- **hon-1b:** el simulador, el resolvedor de «qué regla se aplica» (puro, en shared y con pruebas) y la exportación.
