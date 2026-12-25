import {
  type BancoNomina,
  type CampoDetalle,
  type CampoLote,
  type ColumnaDetalle,
  type ColumnaLote,
  type ConfigBancoNomina,
  type FormatoBanco,
} from './nomina-banco.js';

/**
 * Formatos de fábrica del archivo de nómina (nom-6): Banreservas, Popular y BHD León. Los bancos no publican su plantilla,
 * así que son un punto de partida por confirmar: el centro los copia como formato propio y los ajusta a la del banco.
 */
const c = (campo: CampoDetalle, titulo: string, x: Partial<ColumnaDetalle> = {}): ColumnaDetalle => ({
  campo,
  titulo,
  ancho: 0,
  relleno: 'espacios',
  alinear: 'izquierda',
  valor: '',
  ...x,
});
const l = (campo: CampoLote, titulo: string, x: Partial<ColumnaLote> = {}): ColumnaLote => ({
  campo,
  titulo,
  ancho: 0,
  relleno: 'espacios',
  alinear: 'izquierda',
  valor: '',
  ...x,
});
const BASE = {
  separador: ',' as const,
  titulos: false,
  decimal: 'punto' as const,
  fecha: 'DDMMAAAA' as const,
  ahorro: 'AH',
  corriente: 'CC',
  sinTildes: true,
  extension: 'txt' as const,
  cuentaEmpresa: '',
  cabecera: [] as ColumnaLote[],
  pie: [] as ColumnaLote[],
};

/** Formatos de fábrica: plantillas iniciales, por confirmar con la plantilla que entregue cada banco. */
export const FORMATOS_FABRICA: Record<Exclude<BancoNomina, 'propio'>, FormatoBanco> = {
  banreservas: {
    ...BASE,
    nombre: 'Banreservas',
    tipo: 'separado',
    cabecera: [
      l('texto', 'Tipo', { valor: 'H' }),
      l('cuenta_empresa', 'Cuenta'),
      l('fecha', 'Fecha'),
      l('cantidad', 'Registros'),
      l('total', 'Total'),
    ],
    columnas: [
      c('texto', 'Tipo', { valor: 'D' }),
      c('cuenta', 'Cuenta'),
      c('tipo_cuenta', 'Tipo de cuenta'),
      c('documento_sin_guiones', 'Cédula'),
      c('nombre', 'Nombre'),
      c('monto', 'Monto'),
      c('referencia', 'Concepto'),
    ],
  },
  popular: {
    ...BASE,
    nombre: 'Banco Popular',
    tipo: 'fijo',
    ahorro: '1',
    corriente: '2',
    cabecera: [
      l('texto', 'Tipo', { valor: 'H', ancho: 1 }),
      l('rnc', 'RNC', { ancho: 11, relleno: 'ceros', alinear: 'derecha' }),
      l('cuenta_empresa', 'Cuenta', { ancho: 20, relleno: 'ceros', alinear: 'derecha' }),
      l('fecha', 'Fecha', { ancho: 8 }),
      l('cantidad', 'Registros', { ancho: 6, relleno: 'ceros', alinear: 'derecha' }),
      l('total_centavos', 'Total', { ancho: 15, relleno: 'ceros', alinear: 'derecha' }),
    ],
    columnas: [
      c('texto', 'Tipo', { valor: 'D', ancho: 1 }),
      c('secuencia', 'Línea', { ancho: 6, relleno: 'ceros', alinear: 'derecha' }),
      c('cuenta', 'Cuenta', { ancho: 20, relleno: 'ceros', alinear: 'derecha' }),
      c('tipo_cuenta', 'Tipo', { ancho: 1 }),
      c('documento_sin_guiones', 'Cédula', { ancho: 11, relleno: 'ceros', alinear: 'derecha' }),
      c('nombre', 'Nombre', { ancho: 40 }),
      c('monto_centavos', 'Monto', { ancho: 13, relleno: 'ceros', alinear: 'derecha' }),
      c('referencia', 'Concepto', { ancho: 30 }),
    ],
  },
  bhd: {
    ...BASE,
    nombre: 'BHD León',
    tipo: 'separado',
    separador: ';',
    titulos: true,
    extension: 'csv',
    ahorro: 'CA',
    corriente: 'CC',
    fecha: 'DD/MM/AAAA',
    columnas: [
      c('documento', 'Cedula'),
      c('nombre', 'Nombre'),
      c('cuenta', 'Cuenta'),
      c('tipo_cuenta', 'Tipo'),
      c('monto', 'Monto'),
      c('correo', 'Correo'),
      c('referencia', 'Concepto'),
    ],
  },
};

/** El formato que usa el centro, con la cuenta de la empresa puesta. */
export const formatoDe = (cfg: ConfigBancoNomina): FormatoBanco => {
  const f =
    cfg.banco === 'propio' && cfg.propio
      ? cfg.propio
      : FORMATOS_FABRICA[cfg.banco === 'propio' ? 'banreservas' : cfg.banco];
  return { ...f, cuentaEmpresa: cfg.cuentaEmpresa || f.cuentaEmpresa };
};
