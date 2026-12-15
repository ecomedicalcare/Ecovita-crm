import type { FormatoDecl } from './nomina-declaraciones.js';
import { cols, type Catalogo, type Plantilla, type Valores } from './nomina-plantilla.js';

/**
 * Catálogos de campos y formatos de fábrica de las declaraciones (nom-7d, D1 y D5). Los de la TSS siguen la forma
 * conocida del SUIR+ (encabezado E, detalle D y sumario S, de ancho fijo); los del SIRLA van separados por «;» para
 * abrirlos en Excel. Todos están «por confirmar» con el instructivo vigente que entregue la TSS o el Ministerio.
 */
export const CAMPOS_LOTE_DECL: Catalogo = {
  rnc: ['RNC de la empresa', 'texto'],
  empresa: ['Nombre de la empresa', 'texto'],
  periodo: ['Período (mes y año)', 'periodo'],
  fecha: ['Fecha del archivo', 'fecha'],
  cantidad: ['Cantidad de empleados', 'entero'],
  registros: ['Cantidad de líneas (con encabezado y sumario)', 'entero'],
  total_ss: ['Total del salario cotizable', 'monto'],
  total_isr: ['Total del ISR retenido', 'monto'],
};
const PERSONA: Catalogo = {
  tipo_documento: ['Tipo de documento (código)', 'texto'],
  documento: ['Cédula o pasaporte (con guiones)', 'texto'],
  documento_sin_guiones: ['Cédula o pasaporte (sin guiones)', 'texto'],
  nss: ['Número de seguridad social', 'texto'],
  nombres: ['Nombres', 'texto'],
  apellido1: ['Primer apellido', 'texto'],
  apellido2: ['Segundo apellido', 'texto'],
  apellidos: ['Apellidos', 'texto'],
  sexo: ['Sexo (M o F)', 'texto'],
  nacimiento: ['Fecha de nacimiento', 'fecha'],
  codigo: ['Código del empleado', 'texto'],
  secuencia: ['Número de línea', 'entero'],
};
export const CAMPOS_DECL: Record<FormatoDecl, Catalogo> = {
  tss_am: {
    ...PERSONA,
    salario_ss: ['Salario cotizable del mes', 'monto'],
    aporte_voluntario: ['Aporte voluntario', 'monto'],
    salario_isr: ['Salario gravado con ISR', 'monto'],
    otras: ['Otras remuneraciones', 'monto'],
    exento: ['Ingresos exentos', 'monto'],
    saldo_favor: ['Saldo a favor', 'monto'],
    salario_infotep: ['Salario para INFOTEP', 'monto'],
    isr: ['ISR retenido', 'monto'],
  },
  tss_nv: {
    ...PERSONA,
    tipo_novedad: ['Tipo de novedad (código)', 'texto'],
    fecha_novedad: ['Fecha de la novedad', 'fecha'],
    salario: ['Salario mensual', 'monto'],
  },
  dgt3: {
    ...PERSONA,
    cargo: ['Cargo', 'texto'],
    departamento: ['Departamento', 'texto'],
    ingreso: ['Fecha de ingreso', 'fecha'],
    salario: ['Salario mensual', 'monto'],
    tipo_empleado: ['Tipo de empleado', 'texto'],
  },
  dgt4: {
    ...PERSONA,
    tipo_novedad: ['Tipo de cambio (código)', 'texto'],
    fecha_novedad: ['Fecha del cambio', 'fecha'],
    cargo: ['Cargo', 'texto'],
    salario: ['Salario mensual', 'monto'],
  },
};
/** Los códigos que cambian según el instructivo; se editan en el formato. */
export const CODIGOS_DECL: Record<FormatoDecl, Record<string, string>> = {
  tss_am: { cedula: 'C', pasaporte: 'P' },
  tss_nv: { cedula: 'C', pasaporte: 'P', ingreso: 'IN', salida: 'SA', salario: 'AS', licencia: 'LM' }, // LM ◐ por confirmar con la TSS
  dgt3: { cedula: 'C', pasaporte: 'P' },
  dgt4: { cedula: 'C', pasaporte: 'P', ingreso: 'Ingreso', salida: 'Salida', salario: 'Salario', licencia: 'Licencia' },
};
export const NOMBRE_CODIGO: Record<string, string> = {
  cedula: 'Cédula', pasaporte: 'Pasaporte', ingreso: 'Ingreso', salida: 'Salida', salario: 'Cambio de salario', licencia: 'Licencia (enfermedad o maternidad)',
};

const base = { titulos: false, decimal: 'punto', fecha: 'DDMMAAAA', periodo: 'MMAAAA', sinTildes: true } as const;
const sumario = cols(['texto', 1, false, 'S'], ['registros', 6, true]);
export const FABRICA_DECL: Record<FormatoDecl, Plantilla> = {
  tss_am: {
    ...base, nombre: 'TSS · Autodeterminación (por confirmar)', tipo: 'fijo', separador: ',', extension: 'txt',
    codigos: CODIGOS_DECL.tss_am,
    cabecera: cols(['texto', 1, false, 'E'], ['texto', 2, false, 'AM'], ['rnc', 11], ['periodo', 6]),
    columnas: cols(
      ['texto', 1, false, 'D'], ['texto', 3, false, '001'], ['tipo_documento', 1], ['documento_sin_guiones', 25],
      ['nombres', 50], ['apellido1', 40], ['apellido2', 40], ['sexo', 1], ['nacimiento', 8],
      ['salario_ss', 16, true], ['aporte_voluntario', 16, true], ['salario_isr', 16, true], ['otras', 16, true],
      ['texto', 11, false, ''], ['texto', 16, true, '0.00'], ['exento', 16, true], ['saldo_favor', 16, true],
      ['salario_infotep', 16, true], ['texto', 4, false, '0001'],
    ),
    pie: sumario,
  },
  tss_nv: {
    ...base, nombre: 'TSS · Novedades (por confirmar)', tipo: 'fijo', separador: ',', extension: 'txt',
    codigos: CODIGOS_DECL.tss_nv,
    cabecera: cols(['texto', 1, false, 'E'], ['texto', 2, false, 'NV'], ['rnc', 11], ['periodo', 6]),
    columnas: cols(
      ['texto', 1, false, 'D'], ['tipo_novedad', 2], ['fecha_novedad', 8], ['tipo_documento', 1], ['documento_sin_guiones', 25],
      ['nombres', 50], ['apellido1', 40], ['apellido2', 40], ['sexo', 1], ['nacimiento', 8], ['salario', 16, true],
    ),
    pie: sumario,
  },
  dgt3: {
    ...base, nombre: 'DGT-3 · Planilla (por confirmar)', tipo: 'separado', separador: ';', titulos: true,
    fecha: 'DD/MM/AAAA', extension: 'csv', codigos: CODIGOS_DECL.dgt3, cabecera: [], pie: [],
    columnas: cols(['documento'], ['nombres'], ['apellidos'], ['sexo'], ['nacimiento'], ['cargo'], ['departamento'],
      ['ingreso'], ['salario'], ['tipo_empleado']),
  },
  dgt4: {
    ...base, nombre: 'DGT-4 · Cambios (por confirmar)', tipo: 'separado', separador: ';', titulos: true,
    fecha: 'DD/MM/AAAA', extension: 'csv', codigos: CODIGOS_DECL.dgt4, cabecera: [], pie: [],
    columnas: cols(['tipo_novedad'], ['fecha_novedad'], ['documento'], ['nombres'], ['apellidos'], ['cargo'], ['salario']),
  },
};

/** Lo que la API junta de cada empleado (montos ya sumados del mes cuando aplica). */
export interface EmpleadoDecl {
  codigo: string;
  documento: string;
  nss: string | null;
  nombres: string;
  apellidos: string;
  sexo: string | null;
  nacimiento: string | null;
  cargo?: string | null;
  departamento?: string | null;
  tipo?: string | null;
  ingreso?: string | null;
  salario?: number;
  cotizable?: number;
  gravable?: number;
  bruto?: number;
  isr?: number;
  novedad?: { tipo: 'ingreso' | 'salida' | 'salario' | 'licencia'; fecha: string };
}

const TIPO_EMP: Record<string, string> = {
  fijo: 'Fijo', temporal: 'Temporal', por_obra: 'Por obra', medico_asalariado: 'Médico asalariado', honorarios: 'Honorarios',
};
/** Los valores de una línea del archivo para un empleado, con los códigos del formato. */
export function valoresEmpleado(e: EmpleadoDecl, p: Plantilla, i: number): Valores {
  const limpio = e.documento.replace(/[^0-9A-Za-z]/g, '');
  const [a1 = '', ...resto] = e.apellidos.trim().split(/\s+/);
  const cod = (k: string) => p.codigos[k] ?? '';
  const cotizable = e.cotizable ?? 0;
  return {
    tipo_documento: /^\d{11}$/.test(limpio) ? cod('cedula') : cod('pasaporte'),
    documento: e.documento, documento_sin_guiones: limpio, nss: e.nss ?? '',
    nombres: e.nombres, apellido1: a1, apellido2: resto.join(' '), apellidos: e.apellidos,
    sexo: e.sexo ?? '', nacimiento: e.nacimiento ?? '', codigo: e.codigo, secuencia: i + 1,
    salario_ss: cotizable, aporte_voluntario: 0, salario_isr: e.gravable ?? 0, otras: 0,
    exento: Math.max(0, Math.round(((e.bruto ?? 0) - cotizable) * 100) / 100), saldo_favor: 0,
    salario_infotep: cotizable, isr: e.isr ?? 0,
    tipo_novedad: e.novedad ? cod(e.novedad.tipo) : '', fecha_novedad: e.novedad?.fecha ?? '',
    cargo: e.cargo ?? '', departamento: e.departamento ?? '', ingreso: e.ingreso ?? '',
    salario: e.salario ?? 0, tipo_empleado: TIPO_EMP[e.tipo ?? ''] ?? '',
  };
}
