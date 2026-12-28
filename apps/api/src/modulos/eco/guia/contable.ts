import type { Tema } from '../motor';

const ctb = { modulo: 'contabilidad', permiso: 'puede_ver_contabilidad' } as const;
const tes = { modulo: 'tesoreria', permiso: 'puede_ver_contabilidad' } as const;
const com = { modulo: 'compras', permiso: 'puede_ver_contabilidad' } as const;
const gas = { modulo: 'gasto_express', permiso: 'puede_usar_gasto_express' } as const;
const rep = { modulo: 'reportes', permiso: 'puede_ver_reportes' } as const;
const TES = { tipo: 'ir', ruta: '/tesoreria', txt: 'Abrir Tesorería' } as const;
const COM = { tipo: 'ir', ruta: '/compras', txt: 'Abrir Compras' } as const;
const GAS = { tipo: 'ir', ruta: '/gasto-express', txt: 'Abrir Gasto Express' } as const;
const REP = { tipo: 'ir', ruta: '/reportes', txt: 'Abrir Reportes' } as const;
const ctbEn = (tab: string, txt: string) => ({ tipo: 'ir', ruta: `/contabilidad?tab=${tab}`, txt }) as const;

/** eco-4 · Guía de Contabilidad, Tesorería, Compras, Gasto Express y Reportes. Las cifras son de finanzas.ts (eco-2). */
export const CONTABLE: Tema[] = [
  { ...ctb, id: 'contab.asiento', titulo: 'Hacer un asiento', permiso: 'puede_crear_contabilidad',
    frases: ['hacer un asiento', 'nuevo asiento contable', 'registrar un asiento', 'asientos contables', 'entrada de diario', 'libro diario'],
    texto: 'Las ventas, cobros, compras y nómina hacen el suyo solos. A mano solo van los ajustes.',
    pasos: ['En Contabilidad pulsa **Nuevo asiento** y pon la fecha y el concepto.', 'Agrega las líneas con su cuenta, hasta que el debe y el haber cuadren.', 'Pulsa **Confirmar asiento**, o **Guardar borrador** si falta algo.'],
    acciones: [ctbEn('asientos', 'Ver los asientos')], relacionadas: ['contab.corregir_asiento', 'contab.cuentas'] },
  { ...ctb, id: 'contab.corregir_asiento', titulo: 'Corregir un asiento', permiso: 'puede_editar_contabilidad',
    frases: ['corregir un asiento', 'cancelar un asiento', 'anular un asiento contable', 'me equivoque en un asiento', 'borrar un asiento'],
    texto: 'Un borrador se edita o se elimina. Uno confirmado se cancela con **Cancelar asiento**, y luego haces el correcto. Los automáticos se deshacen desde su documento: anulando la factura, el cobro o la compra.',
    acciones: [ctbEn('asientos', 'Ver los asientos')], relacionadas: ['contab.asiento'] },
  { ...ctb, id: 'contab.cuentas', titulo: 'Plan de cuentas',
    frases: ['plan de cuentas', 'catalogo de cuentas', 'agregar una cuenta contable', 'crear una cuenta contable', 'cargar el catalogo de cuentas'],
    texto: 'En Contabilidad › **Plan de cuentas** las ves en árbol, con su saldo. **Nueva cuenta** agrega una. Si está vacío, **Cargar catálogo base** trae las de una clínica dominicana.',
    acciones: [ctbEn('cuentas', 'Ver el plan de cuentas')], relacionadas: ['contab.mayor', 'contab.asiento'] },
  { ...ctb, id: 'contab.mayor', titulo: 'Movimientos de una cuenta contable',
    frases: ['mayor de una cuenta', 'libro mayor', 'movimientos de una cuenta contable', 'saldo de una cuenta contable'],
    texto: 'En Contabilidad › **Mayor** eliges la cuenta y las fechas, y sale cada movimiento con su saldo. También se abre tocando una cuenta en los reportes.',
    acciones: [ctbEn('mayor', 'Abrir el mayor')], relacionadas: ['contab.cuentas', 'contab.reportes'] },
  { ...ctb, id: 'contab.reportes', titulo: 'Balance y otros reportes contables',
    frases: ['balance general', 'balanza de comprobacion', 'flujo de efectivo', 'reportes contables', 'estados financieros', 'imprimir el balance'],
    texto: 'En Contabilidad › **Reportes** están la balanza, los resultados, el balance general, el flujo, el ITBIS y los centros de costo. Puedes comparar con otro período, imprimir y exportar.',
    acciones: [ctbEn('reportes', 'Ver los reportes')], relacionadas: ['finanzas.ganancia', 'finanzas.itbis'] },
  { ...ctb, id: 'contab.periodo', titulo: 'Cerrar el mes o el año contable', permiso: ['puede_cerrar_periodos', 'puede_reabrir_periodos'],
    frases: ['cerrar el mes contable', 'cerrar el mes de contabilidad', 'cerrar un periodo', 'cierre anual', 'cerrar el año contable', 'reabrir un periodo contable', 'crear un año fiscal', 'no hay un periodo contable para esa fecha'],
    texto: 'Un período cerrado ya no recibe asientos.',
    pasos: ['Entra a Contabilidad › **Períodos**. Si no hay año, créalo con **Nuevo año fiscal**.', 'Revisa que no queden borradores en ese mes y ciérralo.', 'Al final del año pulsa **Cerrar el año**: el sistema hace el asiento de cierre.', 'Si hay que corregir, quien tenga permiso puede reabrirlo.'],
    acciones: [ctbEn('periodos', 'Ver los períodos')], relacionadas: ['contab.reportes'] },

  { ...tes, id: 'tesoreria.cuenta', titulo: 'Agregar un banco o una caja chica', permiso: 'puede_crear_contabilidad',
    frases: ['agregar una cuenta de banco', 'crear una caja chica', 'abrir una caja chica', 'caja chica', 'registrar un banco', 'nueva cuenta bancaria'],
    texto: 'En Tesorería pulsa **Nueva cuenta** y elige si es banco o caja chica. Únela a su cuenta contable para que sus movimientos hagan el asiento.',
    acciones: [TES], relacionadas: ['tesoreria.transferir', 'tesoreria.conciliar'] },
  { ...tes, id: 'tesoreria.transferir', titulo: 'Transferir o depositar dinero', permiso: 'puede_editar_contabilidad',
    frases: ['transferir entre cuentas', 'transferencia entre cuentas de banco', 'depositar el efectivo en el banco', 'registrar un deposito', 'pasar dinero de la caja al banco', 'reponer la caja chica', 'registrar un retiro del banco'],
    texto: 'En Tesorería usa **Transferir**: de qué cuenta sale, a cuál entra y cuánto. Sirve para depositar el efectivo y para reponer la caja chica. Si el dinero entra o sale por otra razón, usa **Movimiento**.',
    acciones: [TES], relacionadas: ['tesoreria.cuenta', 'gasto.registrar'] },
  { ...tes, id: 'tesoreria.conciliar', titulo: 'Conciliar el banco', permiso: 'puede_editar_contabilidad',
    frases: ['conciliar el banco', 'conciliacion bancaria', 'importar el estado del banco', 'subir el extracto del banco', 'el banco no cuadra'],
    texto: 'Compara lo que dice tu banco con lo que hay en el sistema.',
    pasos: ['En Tesorería › **Conciliación** pulsa **Importar extracto** y sube el archivo CSV de tu banco.', 'Pulsa **Emparejar solas** y revisa a mano las que queden.', 'Lo que falte en el sistema, como un cargo del banco, regístralo ahí mismo.', 'Con la diferencia en cero, pulsa **Cerrar conciliación**.'],
    acciones: [{ tipo: 'ir', ruta: '/tesoreria?tab=conciliacion', txt: 'Abrir Conciliación' }], relacionadas: ['finanzas.disponible', 'tesoreria.transferir'] },
  { ...tes, id: 'tesoreria.tasa', titulo: 'Tasa del dólar', permiso: 'puede_ver_contabilidad',
    frases: ['tasa del dolar', 'registrar la tasa de cambio', 'cambiar la tasa del dolar', 'tasa del euro'],
    texto: 'Está en Tesorería › **Tasas de cambio**. Con **Registrar tasa** pones la del día para dólar o euro; las anteriores quedan en su historial.',
    acciones: [{ tipo: 'ir', ruta: '/tesoreria?tab=tasas', txt: 'Ver las tasas' }], relacionadas: ['finanzas.disponible'] },

  { ...com, id: 'compras.registrar', titulo: 'Registrar la factura de un proveedor', permiso: 'puede_crear_contabilidad',
    frases: ['registrar la factura de un proveedor', 'registrar una compra', 'anotar una factura de compra', 'factura de un suplidor', 'compre algo con comprobante'],
    texto: 'Queda por pagar y entra sola en el 606 del mes.',
    pasos: ['En Compras pulsa **Registrar factura**.', 'Escribe el RNC del proveedor, el NCF, la fecha y los montos con su ITBIS.', 'Elige el tipo de bienes y servicios, que es el que pide el 606, y guarda.'],
    acciones: [{ tipo: 'ir', ruta: '/compras?nuevo=1', txt: 'Registrar factura' }], relacionadas: ['compras.pagar', 'finanzas.606', 'gasto.registrar'] },
  { ...com, id: 'compras.pagar', titulo: 'Pagarle a un proveedor', permiso: 'puede_editar_contabilidad',
    frases: ['pagarle a un proveedor', 'registrar el pago de una compra', 'pagar una factura de proveedor', 'abonar a un suplidor', 'anular una compra'],
    texto: 'Abre la factura en Compras y pulsa **Registrar pago**: de qué banco o caja sale, la fecha y el monto. Puede ser completo o un abono. Si la compra está mal, ahí mismo se anula.',
    acciones: [COM], relacionadas: ['finanzas.por_pagar', 'compras.registrar'] },

  { ...gas, id: 'gasto.registrar', titulo: 'Registrar un gasto', permiso: 'puede_registrar_gasto_express',
    frases: ['registrar un gasto', 'anotar un gasto', 'subir la foto de una factura de gasto', 'dictar un gasto', 'gaste en gasolina', 'meter un gasto'],
    texto: 'Gasto Express lo hace en segundos.',
    pasos: ['Elige cómo: **Foto del comprobante**, **Dictar** o **Escribir** una línea, como «gasté 1,500 en gasolina».', 'Revisa el monto, el concepto y de dónde salió el dinero.', 'Pulsa **Guardar gasto**.'],
    acciones: [GAS], relacionadas: ['gasto.reglas', 'compras.registrar', 'finanzas.gastos'] },
  { ...gas, id: 'gasto.reglas', titulo: 'Que los gastos se clasifiquen solos', permiso: 'puede_editar_reglas_gasto',
    frases: ['reglas de clasificacion de gastos', 'que los gastos se clasifiquen solos', 'el gasto cae en el concepto equivocado', 'concepto de un gasto'],
    texto: 'En Gasto Express, en **Reglas de clasificación**, dices qué palabra va con qué concepto. Por ejemplo, «gasolina» con Combustible.',
    acciones: [GAS], relacionadas: ['gasto.registrar'] },

  { ...rep, id: 'reportes.ver', titulo: 'Sacar un reporte',
    frases: ['sacar un reporte', 'reportes en excel', 'exportar un reporte', 'reporte del mes', 'ver las estadisticas', 'reporte de ventas del mes', 'reporte de citas', 'reporte por medico', 'reporte de pacientes', 'reporte de ventas', 'reporte financiero', 'reporte de ingresos', 'hacer un reporte', 'sacar un informe del mes', 'reporte de cobros'],
    texto: 'Todos salen del mismo lugar; cambias las fechas y la sección.',
    pasos: ['En Reportes elige las fechas; con **Personalizado** pones las que quieras.', 'Cambia de sección: citas, pacientes, médicos, finanzas, comerciales, inventario y más.', 'Descárgalo con **Excel** o **Exportar PDF**.'],
    acciones: [REP], relacionadas: ['reportes.estudios', 'reportes.produccion', 'finanzas.ganancia'] },
  { ...rep, id: 'reportes.estudios', titulo: 'Qué estudios se piden más',
    frases: ['estudios mas pedidos', 'que estudio se vende mas', 'servicio que mas deja', 'margen por estudio', 'horas con mas citas'],
    texto: 'En Reportes, la sección **Citas** trae los estudios más pedidos y el mapa de calor con las horas de más movimiento. Lo que deja cada estudio está en **Comerciales**.',
    acciones: [{ tipo: 'ir', ruta: '/reportes?tab=citas', txt: 'Ver el reporte de citas' }], relacionadas: ['reportes.ver'] },
  { ...rep, id: 'reportes.produccion', titulo: 'Producción por médico y cierres de caja', permiso: ['puede_ver_facturas', 'puede_supervisar_caja'],
    frases: ['produccion por medico', 'cuanto produjo cada medico', 'reporte de cierres de caja', 'reporte de cobros por metodo', 'cuanto cobro cada cajera'],
    texto: 'En Reportes › **Producción y caja** están los cierres de turno, lo cobrado por método de pago y lo que produjo cada médico.',
    acciones: [{ tipo: 'ir', ruta: '/reportes?tab=produccion', txt: 'Ver Producción y caja' }], relacionadas: ['reportes.ver', 'ventas.cobrado'] },
];
