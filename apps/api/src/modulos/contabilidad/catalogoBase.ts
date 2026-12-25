/**
 * Catálogo base de cuentas para una clínica en República Dominicana (fin-8a). Estructura por niveles: 1 dígito = grupo,
 * 2 = subgrupo, 4 = cuenta, 6 = subcuenta; solo las de 6 dígitos (o marcadas «m») reciben movimientos. El tipo sale del
 * primer dígito (1 activo, 2 pasivo, 3 patrimonio, 4 ingreso, 5 costo, 6 gasto) y la naturaleza del tipo, salvo las
 * cuentas «contra» (depreciación acumulada, descuentos sobre ventas). Se carga solo si se pide y nunca pisa un código
 * que ya exista. Revísalo con el contador: es un punto de partida, no un catálogo oficial.
 */
export const CATALOGO_RD: [string, string][] = [
  ['1', 'Activos'], ['11', 'Activos corrientes'],
  ['1101', 'Efectivo y equivalentes'], ['110101', 'Caja general'], ['110102', 'Caja chica'], ['110103', 'Bancos — cuentas corrientes'], ['110104', 'Bancos — cuentas de ahorro'],
  ['1102', 'Cuentas por cobrar'], ['110201', 'Clientes y pacientes'], ['110202', 'ARS y aseguradoras por cobrar'], ['110203', 'Empresas por cobrar (salud ocupacional)'],
  ['110204', 'Tarjetas por liquidar'], ['110205', 'Otras cuentas por cobrar'], ['110206', 'Estimación de cuentas incobrables'],
  ['110207', 'Cuentas por cobrar a empleados'],
  ['1103', 'Inventarios'], ['110301', 'Insumos médicos'], ['110302', 'Medicamentos'], ['110303', 'Reactivos y material de laboratorio'], ['110304', 'Material de imágenes (placas, contraste)'],
  ['1104', 'Impuestos y pagos anticipados'], ['110401', 'ITBIS pagado en compras (adelantable)'], ['110402', 'Anticipo del ISR'], ['110403', 'ISR retenido por terceros'], ['110404', 'Seguros pagados por anticipado'],
  ['12', 'Activos no corrientes'],
  ['1201', 'Propiedad, planta y equipo'], ['120101', 'Equipos médicos'], ['120102', 'Equipos de imágenes'], ['120103', 'Mobiliario y equipo de oficina'], ['120104', 'Equipos de cómputo'],
  ['120105', 'Vehículos'], ['120106', 'Mejoras a propiedad arrendada'],
  ['1202', 'Depreciación acumulada'], ['120201', 'Depreciación acumulada — equipos'], ['120202', 'Depreciación acumulada — mobiliario y cómputo'], ['120203', 'Depreciación acumulada — vehículos'],
  ['1203', 'Otros activos'], ['120301', 'Depósitos en garantía'], ['120302', 'Licencias y software'],
  ['2', 'Pasivos'], ['21', 'Pasivos corrientes'],
  ['2101', 'Cuentas por pagar'], ['210101', 'Proveedores'], ['210102', 'Honorarios médicos por pagar'], ['210103', 'Tarjetas de crédito corporativas'], ['210104', 'Otras cuentas por pagar'],
  ['2102', 'Retenciones por pagar'], ['210201', 'ITBIS retenido por pagar'], ['210202', 'ISR retenido por pagar (IR-17)'], ['210203', 'Retenciones de empleados (IR-3)'], ['210204', 'TSS por pagar'], ['210205', 'INFOTEP por pagar'],
  ['210206', 'Descuentos de empleados por pagar (embargos, sindicato, pensión, créditos)'],
  ['2103', 'Impuestos por pagar'], ['210301', 'ITBIS por pagar'], ['210302', 'ISR por pagar'], ['210303', 'Otros impuestos por pagar'],
  ['2104', 'Nómina y beneficios por pagar'], ['210401', 'Sueldos por pagar'], ['210402', 'Regalía pascual por pagar'], ['210403', 'Vacaciones y prestaciones por pagar'],
  ['2105', 'Anticipos y depósitos de clientes'], ['210501', 'Anticipos de pacientes'], ['210502', 'Anticipos de empresas'],
  ['22', 'Pasivos no corrientes'], ['2201', 'Préstamos por pagar'], ['220101', 'Préstamos bancarios a largo plazo'], ['220102', 'Arrendamientos financieros'],
  ['3', 'Patrimonio'], ['31', 'Capital'], ['3101', 'Capital social'], ['310101', 'Capital pagado'], ['310102', 'Aportes de socios'],
  ['32', 'Reservas y resultados'], ['3201', 'Reservas'], ['320101', 'Reserva legal'], ['3202', 'Resultados'], ['320201', 'Resultados acumulados'], ['320202', 'Resultado del ejercicio'],
  ['4', 'Ingresos'], ['41', 'Ingresos por servicios de salud'],
  ['4101', 'Servicios médicos'], ['410101', 'Consultas'], ['410102', 'Procedimientos'], ['410103', 'Estudios de imágenes'], ['410104', 'Laboratorio clínico'],
  ['410105', 'Evaluaciones y salud ocupacional'], ['410106', 'Certificados médicos'],
  ['4102', 'Ventas'], ['410201', 'Venta de medicamentos e insumos'],
  ['4109', 'Descuentos y devoluciones'], ['410901', 'Descuentos concedidos'], ['410902', 'Devoluciones y notas de crédito'],
  ['42', 'Otros ingresos'], ['4201', 'Otros ingresos'], ['420101', 'Intereses ganados'], ['420102', 'Diferencia cambiaria (ganancia)'], ['420103', 'Otros ingresos varios'],
  ['5', 'Costos'], ['51', 'Costo de los servicios'], ['5101', 'Costo de los servicios'], ['510101', 'Insumos médicos consumidos'], ['510102', 'Medicamentos consumidos'],
  ['510103', 'Reactivos de laboratorio'], ['510104', 'Material de imágenes'], ['510105', 'Honorarios médicos'], ['510106', 'Servicios de terceros (referidos)'],
  ['6', 'Gastos'], ['61', 'Gastos de personal'], ['6101', 'Gastos de personal'], ['610101', 'Sueldos y salarios'], ['610102', 'Regalía pascual'], ['610103', 'Bonificaciones'],
  ['610104', 'TSS — aporte patronal'], ['610105', 'INFOTEP'], ['610106', 'Prestaciones laborales'], ['610107', 'Uniformes y capacitación'],
  ['62', 'Gastos generales y administrativos'], ['6201', 'Gastos de operación'], ['620101', 'Alquiler del local'], ['620102', 'Energía eléctrica'], ['620103', 'Agua'],
  ['620104', 'Teléfono e internet'], ['620105', 'Mantenimiento y reparaciones'], ['620106', 'Limpieza e higiene'], ['620107', 'Combustible y transporte'],
  ['620108', 'Papelería y útiles de oficina'], ['620109', 'Publicidad y mercadeo'], ['620110', 'Seguros'], ['620111', 'Software, licencias y hosting'],
  ['620112', 'Honorarios profesionales (contador, legal)'], ['620113', 'Alimentación y refrigerios'], ['620114', 'Mensajería'], ['620115', 'Gastos de representación'],
  ['620116', 'ITBIS llevado al costo'], ['620117', 'Otros impuestos y tasas'], ['620199', 'Gastos varios'],
  ['63', 'Gastos financieros'], ['6301', 'Gastos financieros'], ['630101', 'Comisiones bancarias'], ['630102', 'Intereses pagados'], ['630103', 'Comisiones de tarjetas (POS)'],
  ['630104', 'Diferencia cambiaria (pérdida)'],
  ['64', 'Depreciaciones y provisiones'], ['6401', 'Depreciaciones y provisiones'], ['640101', 'Depreciación de activos'], ['640102', 'Cuentas incobrables'],
];
const CONTRA = new Set(['1202', '120201', '120202', '120203', '110206', '4109', '410901', '410902']);
const TIPO: Record<string, string> = { 1: 'activo', 2: 'pasivo', 3: 'patrimonio', 4: 'ingreso', 5: 'costo', 6: 'gasto' };
export function datosCuenta(codigo: string) {
  const tipo = TIPO[codigo[0]!]!, acreedora = ['pasivo', 'patrimonio', 'ingreso'].includes(tipo);
  return { tipo, naturaleza: CONTRA.has(codigo) ? (acreedora ? 'deudora' : 'acreedora') : acreedora ? 'acreedora' : 'deudora',
    nivel: codigo.length <= 2 ? codigo.length : codigo.length <= 4 ? 3 : 4, movimiento: codigo.length >= 6, padre: codigo.length <= 1 ? null : codigo.length === 2 ? codigo[0]! : codigo.slice(0, codigo.length === 4 ? 2 : 4) };
}
/** Diarios base: código (prefijo del número de asiento) y nombre. */
export const DIARIOS_BASE: [string, string, string][] = [
  ['DG', 'Diario general', 'general'], ['DI', 'Diario de ingresos', 'ingresos'], ['DE', 'Diario de gastos', 'egresos'], ['DC', 'Diario de compras', 'compras'],
  ['DB', 'Diario de caja y bancos', 'tesoreria'], ['DV', 'Diario de ventas', 'ventas'], ['CI', 'Diario de cierre', 'cierre'],
];
/** Qué cuenta / diario base llena cada ajuste automático si está vacío. */
export const AJUSTES_BASE: [string, string][] = [
  ['diario_gastos_id', 'd:DE'], ['diario_movimientos_id', 'd:DB'], ['diario_ingresos_caja_id', 'd:DI'], ['diario_ingresos_banco_id', 'd:DI'], ['diario_cierre_id', 'd:CI'],
  ['cmp_diario_id', 'd:DC'], ['vta_diario_id', 'd:DV'], ['cuenta_gastos_defecto_id', 'c:620199'], ['cuenta_itbis_compras_id', 'c:110401'],
  ['cuenta_resultado_ejercicio_id', 'c:320202'], ['cmp_cuenta_cxp_id', 'c:210101'], ['cmp_cuenta_ret_itbis_id', 'c:210201'], ['cmp_cuenta_ret_isr_id', 'c:210202'],
  ['vta_cuenta_cxc_id', 'c:110201'], ['vta_cuenta_ingresos_id', 'c:410101'], ['vta_cuenta_itbis_id', 'c:210301'], ['vta_cuenta_descuentos_id', 'c:410901'], ['vta_cuenta_itbis_nc_id', 'c:620199'],
  ['vta_cuenta_cobro_efectivo_id', 'c:110101'], ['vta_cuenta_cobro_tarjeta_id', 'c:110204'], ['vta_cuenta_cobro_banco_id', 'c:110103'], ['vta_cuenta_cobro_seguro_id', 'c:110202'],
  ['nom_cuenta_cxc_empleados_id', 'c:110207'],
  // nom-4 (Carlos 14-dic-2026, D1): asiento de la quincena al aprobar y del pago al pagar
  ['nom_diario_id', 'd:DG'], ['nom_cuenta_sueldos_id', 'c:610101'], ['nom_cuenta_aportes_id', 'c:610104'], ['nom_cuenta_infotep_gasto_id', 'c:610105'],
  ['nom_cuenta_tss_id', 'c:210204'], ['nom_cuenta_isr_id', 'c:210203'], ['nom_cuenta_infotep_id', 'c:210205'], ['nom_cuenta_otros_id', 'c:210206'],
  ['nom_cuenta_por_pagar_id', 'c:210401'], ['nom_cuenta_gastos_bancarios_id', 'c:630101'],
  ['nom_cuenta_regalia_id', 'c:610102'], ['nom_cuenta_bonificacion_id', 'c:610103'], // nom-7: corridas especiales
  ['nom_cuenta_prestaciones_id', 'c:610106'], // nom-8: preaviso, cesantía y lo pactado
];
