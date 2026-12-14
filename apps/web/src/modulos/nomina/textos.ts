import type { ParametroNomina } from '@ecovita/shared';
import { money, nf } from '@/kit';

/** Cómo se lee cada parámetro y en qué grupo sale (plan-nomina §2a). Una clave sin entrada sale en «Otros». */
export const GRUPOS: [string, string, string[]][] = [
  ['tss', 'Seguridad social (TSS)', ['tss_salario_referencia', 'tss_tope_afp_salarios', 'tss_tope_sfs_salarios', 'tss_tope_srl_salarios',
    'afp_empleado', 'afp_empleador', 'sfs_empleado', 'sfs_empleador', 'srl_empleador', 'infotep_empleador', 'infotep_empleado_bonificacion', 'sfs_dependiente_adicional']],
  ['dgii', 'Impuestos (DGII)', ['retencion_honorarios_pf', 'impuesto_transferencias']],
  ['minimo', 'Salario mínimo y tamaño de la empresa', ['salario_minimo_micro', 'salario_minimo_pequena', 'salario_minimo_mediana', 'salario_minimo_grande',
    'mipyme_micro_max_trabajadores', 'mipyme_pequena_max_trabajadores', 'mipyme_mediana_max_trabajadores',
    'mipyme_micro_max_ventas', 'mipyme_pequena_max_ventas', 'mipyme_mediana_max_ventas']],
  ['trabajo', 'Código de Trabajo', ['salario_diario_divisor', 'jornada_semanal_horas']],
];

export const NOMBRES: Record<string, string> = {
  tss_salario_referencia: 'Salario de referencia para los topes', tss_tope_afp_salarios: 'Tope de AFP',
  tss_tope_sfs_salarios: 'Tope de SFS', tss_tope_srl_salarios: 'Tope de riesgos laborales',
  sfs_dependiente_adicional: 'SFS por dependiente adicional (al mes)',
  afp_empleado: 'AFP del empleado', afp_empleador: 'AFP del empleador', sfs_empleado: 'SFS del empleado', sfs_empleador: 'SFS del empleador',
  srl_empleador: 'Riesgos laborales del empleador', infotep_empleador: 'INFOTEP del empleador', infotep_empleado_bonificacion: 'INFOTEP del empleado (bonificación)',
  retencion_honorarios_pf: 'Retención a honorarios de persona física', impuesto_transferencias: 'Impuesto a cheques y transferencias',
  salario_minimo_micro: 'Mínimo en microempresa', salario_minimo_pequena: 'Mínimo en pequeña empresa',
  salario_minimo_mediana: 'Mínimo en mediana empresa', salario_minimo_grande: 'Mínimo en gran empresa',
  mipyme_micro_max_trabajadores: 'Microempresa: máximo de trabajadores', mipyme_pequena_max_trabajadores: 'Pequeña: máximo de trabajadores',
  mipyme_mediana_max_trabajadores: 'Mediana: máximo de trabajadores', mipyme_micro_max_ventas: 'Microempresa: máximo de ventas al año',
  mipyme_pequena_max_ventas: 'Pequeña: máximo de ventas al año', mipyme_mediana_max_ventas: 'Mediana: máximo de ventas al año',
  salario_diario_divisor: 'Divisor del salario diario', jornada_semanal_horas: 'Jornada semanal (horas)',
};

/** Los topes de la TSS se guardan en salarios de referencia; en pantalla sale el dinero, que es lo que importa. */
const TOPES = new Set(['tss_tope_afp_salarios', 'tss_tope_sfs_salarios', 'tss_tope_srl_salarios']);

export function valorLegible(p: ParametroNomina, vigentes: readonly ParametroNomina[]): string {
  const ref = vigentes.find((x) => x.clave === 'tss_salario_referencia')?.valor;
  if (TOPES.has(p.clave) && ref) return money(p.valor * ref);
  if (p.unidad === 'pct') return `${nf(p.valor, 2)} %`;
  if (p.unidad === 'rd') return money(p.valor);
  return nf(p.valor, p.unidad === 'factor' ? 2 : 0);
}

/** AAAA-MM-DD → DD/MM/AAAA, sin pasar por Date (no se corre de día por la zona horaria). */
export const dia = (f: string) => f.split('-').reverse().join('/');
