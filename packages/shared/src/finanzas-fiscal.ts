/**
 * Finanzas · fin-1 (docs/plan-finanzas.md): perfil tributario e impuestos de República Dominicana. El perfil decide qué
 * obligaciones fiscales tiene la clínica (lo usa el calendario fiscal de fin-10) y los impuestos los usan Ventas y Compras.
 */
export type TipoContribuyente = 'juridica' | 'fisica' | 'rst_ingresos' | 'rst_compras';
export const TIPOS_CONTRIBUYENTE: [TipoContribuyente, string, string][] = [
  ['juridica', 'Persona jurídica', 'Empresa (SRL, SA…): declara IR-2 cada año e ITBIS (IT-1) cada mes'],
  ['fisica', 'Persona física', 'Profesional o negocio a su nombre: declara IR-1 cada año e IT-1 cada mes'],
  ['rst_ingresos', 'RST por ingresos', 'Régimen Simplificado de Tributación sobre los ingresos (declaración anual)'],
  ['rst_compras', 'RST por compras', 'Régimen Simplificado de Tributación sobre las compras (declaración anual)'],
];
export const REGIMENES_ITBIS: [string, string][] = [['normal', 'Normal (cobra ITBIS en lo gravado)'], ['exento', 'Todo exento (solo servicios de salud)'], ['proporcional', 'Mixto: exento y gravado (proporcionalidad)']];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export interface PerfilTributario {
  fis_tipo_contribuyente: TipoContribuyente; fis_mes_cierre: number; fis_tiene_empleados: boolean; fis_agente_retencion: boolean;
  fis_anticipos_isr: boolean; fis_itbis_regimen: string; fis_paga_exterior: boolean; fis_actividad: string;
}

/** Una obligación con la DGII o la TSS según el perfil. `dia`: día del mes en que vence (mensuales). */
export interface Obligacion { k: string; t: string; d: string; frecuencia: 'mensual' | 'anual'; vence: string; aplica: boolean; porque: string }

const rst = (t: TipoContribuyente) => t === 'rst_ingresos' || t === 'rst_compras';

export function obligaciones(p: PerfilTributario): Obligacion[] {
  const t = p.fis_tipo_contribuyente, cierre = MESES[(p.fis_mes_cierre || 12) - 1] ?? 'diciembre', normal = !rst(t);
  const o = (k: string, tt: string, d: string, frecuencia: 'mensual' | 'anual', vence: string, aplica: boolean, porque: string): Obligacion => ({ k, t: tt, d, frecuencia, vence, aplica, porque });
  return [
    o('606', 'Formato 606', 'Compras de bienes y servicios', 'mensual', 'el día 15', normal, normal ? 'Todo contribuyente del régimen ordinario' : 'El RST no lo envía'),
    o('607', 'Formato 607', 'Ventas de bienes y servicios', 'mensual', 'el día 15', normal, normal ? 'Todo contribuyente del régimen ordinario' : 'El RST no lo envía'),
    o('608', 'Formato 608', 'Comprobantes anulados', 'mensual', 'el día 15', normal, normal ? 'Si se anula algún comprobante en el mes' : 'El RST no lo envía'),
    o('609', 'Formato 609', 'Pagos al exterior', 'mensual', 'el día 15', normal && p.fis_paga_exterior, p.fis_paga_exterior ? 'Hace pagos a proveedores del exterior' : 'No hace pagos al exterior'),
    o('IT-1', 'IT-1 (ITBIS)', 'Declaración y pago del ITBIS', 'mensual', 'el día 20', normal, normal ? (p.fis_itbis_regimen === 'exento' ? 'Se presenta aunque todo sea exento' : 'Cobra o paga ITBIS') : 'El RST no lo presenta'),
    o('IR-17', 'IR-17', 'Retenciones y retribuciones complementarias', 'mensual', 'el día 10', p.fis_agente_retencion, p.fis_agente_retencion ? 'Es agente de retención' : 'No retiene a terceros'),
    o('IR-3', 'IR-3', 'Retenciones de asalariados', 'mensual', 'el día 10', p.fis_tiene_empleados, p.fis_tiene_empleados ? 'Tiene empleados' : 'No tiene empleados'),
    o('TSS', 'TSS', 'Seguridad social (AFP, SFS, riesgos laborales)', 'mensual', 'el 3.er día hábil', p.fis_tiene_empleados, p.fis_tiene_empleados ? 'Tiene empleados' : 'No tiene empleados'),
    o('ANT', 'Anticipo ISR', 'Pago a cuenta del impuesto sobre la renta', 'mensual', 'el día 15', normal && p.fis_anticipos_isr, p.fis_anticipos_isr ? 'Paga anticipos' : 'Exento de anticipos'),
    o('IR-13', 'IR-13', 'Resumen anual de retenciones a asalariados', 'anual', 'el último día de febrero', p.fis_tiene_empleados, p.fis_tiene_empleados ? 'Tiene empleados' : 'No tiene empleados'),
    o('IR-2', 'IR-2', 'Renta anual de personas jurídicas', 'anual', `120 días después del cierre (${cierre})`, t === 'juridica', t === 'juridica' ? 'Persona jurídica' : 'No es persona jurídica'),
    o('IR-1', 'IR-1', 'Renta anual de personas físicas', 'anual', 'el 31 de marzo', t === 'fisica', t === 'fisica' ? 'Persona física' : 'No es persona física'),
    o('RST', 'Declaración RST', 'Declaración jurada anual del Régimen Simplificado', 'anual', 'según su categoría (cuotas mensuales)', rst(t), rst(t) ? 'Está en el RST' : 'No está en el RST'),
  ];
}

export type TipoImpuesto = 'itbis' | 'isc' | 'propina' | 'ret_itbis' | 'ret_isr' | 'otro';
export const TIPOS_IMPUESTO: [TipoImpuesto, string, string][] = [['itbis', 'ITBIS', 'receipt'], ['isc', 'ISC (selectivo)', 'wine'], ['propina', 'Propina legal', 'hand-coins'],
  ['ret_itbis', 'Retención de ITBIS', 'arrow-down-to-line'], ['ret_isr', 'Retención de ISR', 'arrow-down-to-line'], ['otro', 'Otro', 'percent']];
export interface Impuesto { id: number; codigo: string; nombre: string; tipo: TipoImpuesto; tasa: number; aplica_a: 'ventas' | 'compras' | 'ambos';
  predeterminado_ventas: boolean; predeterminado_compras: boolean; activo: boolean; orden: number; nota: string }
