import { z } from 'zod';

/**
 * Archivo de la nómina para el banco (nom-6, Carlos 15-dic-2026): Ecognia será de varios centros, así que cada uno elige
 * su banco. Hay tres formatos de fábrica (Banreservas, Popular y BHD León) y uno que el centro confecciona columna por
 * columna. Los bancos no publican su plantilla: los de fábrica son un punto de partida («por confirmar») y se copian para
 * ajustarlos a la plantilla que entregue el banco. Un formato = línea de cabecera (opcional), una línea por empleado y
 * línea de totales (opcional), separadas o de ancho fijo.
 */
export const CAMPOS_DETALLE = {
  documento: 'Cédula o pasaporte (con guiones)',
  documento_sin_guiones: 'Cédula o pasaporte (sin guiones)',
  nombre: 'Nombre completo',
  cuenta: 'Número de cuenta',
  tipo_cuenta: 'Tipo de cuenta (código)',
  monto: 'Monto neto',
  monto_centavos: 'Monto neto en centavos',
  referencia: 'Referencia o concepto',
  fecha: 'Fecha de pago',
  correo: 'Correo del empleado',
  codigo: 'Código del empleado',
  secuencia: 'Número de línea',
  texto: 'Texto fijo',
} as const;
export const CAMPOS_LOTE = {
  cuenta_empresa: 'Cuenta de la empresa (débito)',
  rnc: 'RNC de la empresa',
  empresa: 'Nombre de la empresa',
  fecha: 'Fecha de pago',
  cantidad: 'Cantidad de empleados',
  total: 'Total a pagar',
  total_centavos: 'Total en centavos',
  referencia: 'Referencia o concepto',
  texto: 'Texto fijo',
} as const;
export type CampoDetalle = keyof typeof CAMPOS_DETALLE;
export type CampoLote = keyof typeof CAMPOS_LOTE;

const columna = <T extends readonly [string, ...string[]]>(campos: T) =>
  z.object({
    campo: z.enum(campos),
    titulo: z.string().trim().max(40).default(''),
    ancho: z.coerce.number().int().min(0).max(200).default(0), // 0 = sin ancho fijo
    relleno: z.enum(['espacios', 'ceros']).default('espacios'),
    alinear: z.enum(['izquierda', 'derecha']).default('izquierda'),
    valor: z.string().max(60).default(''), // solo para «Texto fijo»
  });
const DET = Object.keys(CAMPOS_DETALLE) as [CampoDetalle, ...CampoDetalle[]];
const LOT = Object.keys(CAMPOS_LOTE) as [CampoLote, ...CampoLote[]];

export const formatoBancoSchema = z.object({
  nombre: z.string().trim().min(2, 'Ponle un nombre al formato.').max(60),
  tipo: z.enum(['separado', 'fijo']),
  separador: z.enum([',', ';', '|', 'tab']).default(','),
  titulos: z.boolean().default(false), // primera línea con los títulos de las columnas (solo «separado»)
  decimal: z.enum(['punto', 'coma']).default('punto'),
  fecha: z.enum(['DDMMAAAA', 'AAAAMMDD', 'DD/MM/AAAA', 'AAAA-MM-DD']).default('DDMMAAAA'),
  ahorro: z.string().trim().max(10).default('AH'),
  corriente: z.string().trim().max(10).default('CC'),
  sinTildes: z.boolean().default(true),
  extension: z.enum(['txt', 'csv']).default('txt'),
  cuentaEmpresa: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9-]*$/, 'La cuenta lleva solo números y guiones.')
    .default(''),
  cabecera: z.array(columna(LOT)).max(20).default([]),
  columnas: z.array(columna(DET)).min(1, 'El formato necesita al menos una columna.').max(30),
  pie: z.array(columna(LOT)).max(20).default([]),
});
export type FormatoBanco = z.infer<typeof formatoBancoSchema>;
export type ColumnaDetalle = FormatoBanco['columnas'][number];
export type ColumnaLote = FormatoBanco['cabecera'][number];

export const BANCOS = ['banreservas', 'popular', 'bhd', 'propio'] as const;
export type BancoNomina = (typeof BANCOS)[number];
export const NOMBRE_BANCO: Record<BancoNomina, string> = {
  banreservas: 'Banreservas',
  popular: 'Banco Popular',
  bhd: 'BHD León',
  propio: 'Personalizado',
};

/** Un empleado del archivo, ya con la cuenta descifrada. */
export interface FilaBanco {
  documento: string;
  nombre: string;
  cuenta: string;
  tipoCuenta: 'ahorro' | 'corriente' | null;
  monto: number;
  correo: string;
  codigo: string;
}
export interface LoteBanco {
  fecha: string;
  referencia: string;
  rnc: string;
  empresa: string;
}

const SIN_TILDES = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ñ/g, 'n').replace(/Ñ/g, 'N');
const fechaCon = (f: string, m: FormatoBanco['fecha']) => {
  const [a, mm, d] = [f.slice(0, 4), f.slice(5, 7), f.slice(8, 10)];
  return m === 'DDMMAAAA'
    ? `${d}${mm}${a}`
    : m === 'AAAAMMDD'
      ? `${a}${mm}${d}`
      : m === 'DD/MM/AAAA'
        ? `${d}/${mm}/${a}`
        : `${a}-${mm}-${d}`;
};
const cifra = (n: number, f: FormatoBanco) => {
  const t = n.toFixed(2);
  return f.decimal === 'coma' ? t.replace('.', ',') : t;
};
const centavos = (n: number) => String(Math.round(n * 100));
const SEP = { ',': ',', ';': ';', '|': '|', tab: '\t' } as const;

/** Ajusta una celda a su ancho fijo (recorta o rellena) o, si va separada, quita el separador y los saltos. */
function celda(v: string, col: ColumnaDetalle | ColumnaLote, f: FormatoBanco): string {
  let t = (f.sinTildes ? SIN_TILDES(v) : v).replace(/[\r\n]+/g, ' ');
  if (f.tipo === 'separado') return t.split(SEP[f.separador]).join(' ');
  if (!col.ancho) return t;
  t = t.slice(0, col.ancho);
  const r = col.relleno === 'ceros' ? '0' : ' ';
  return col.alinear === 'derecha' ? t.padStart(col.ancho, r) : t.padEnd(col.ancho, r);
}
const unir = (celdas: string[], f: FormatoBanco) => celdas.join(f.tipo === 'fijo' ? '' : SEP[f.separador]);

/** El archivo completo (texto con saltos CRLF). */
export function archivoBanco(f: FormatoBanco, filas: readonly FilaBanco[], lote: LoteBanco): string {
  const total = Math.round(filas.reduce((s, x) => s + x.monto, 0) * 100) / 100;
  const deLote = (col: ColumnaLote): string => {
    switch (col.campo) {
      case 'cuenta_empresa':
        return f.cuentaEmpresa.replace(/-/g, '');
      case 'rnc':
        return lote.rnc.replace(/\D/g, '');
      case 'empresa':
        return lote.empresa;
      case 'fecha':
        return fechaCon(lote.fecha, f.fecha);
      case 'cantidad':
        return String(filas.length);
      case 'total':
        return cifra(total, f);
      case 'total_centavos':
        return centavos(total);
      case 'referencia':
        return lote.referencia;
      case 'texto':
        return col.valor;
    }
  };
  const deFila = (x: FilaBanco, i: number, col: ColumnaDetalle): string => {
    switch (col.campo) {
      case 'documento':
        return x.documento;
      case 'documento_sin_guiones':
        return x.documento.replace(/[^0-9A-Za-z]/g, '');
      case 'nombre':
        return x.nombre;
      case 'cuenta':
        return x.cuenta.replace(/[^0-9A-Za-z]/g, '');
      case 'tipo_cuenta':
        return x.tipoCuenta === 'corriente' ? f.corriente : x.tipoCuenta === 'ahorro' ? f.ahorro : '';
      case 'monto':
        return cifra(x.monto, f);
      case 'monto_centavos':
        return centavos(x.monto);
      case 'referencia':
        return lote.referencia;
      case 'fecha':
        return fechaCon(lote.fecha, f.fecha);
      case 'correo':
        return x.correo;
      case 'codigo':
        return x.codigo;
      case 'secuencia':
        return String(i + 1);
      case 'texto':
        return col.valor;
    }
  };
  const lineas: string[] = [];
  if (f.tipo === 'separado' && f.titulos)
    lineas.push(
      unir(
        f.columnas.map((k) => celda(k.titulo || CAMPOS_DETALLE[k.campo], k, f)),
        f,
      ),
    );
  if (f.cabecera.length)
    lineas.push(
      unir(
        f.cabecera.map((k) => celda(deLote(k), k, f)),
        f,
      ),
    );
  filas.forEach((x, i) =>
    lineas.push(
      unir(
        f.columnas.map((k) => celda(deFila(x, i, k), k, f)),
        f,
      ),
    ),
  );
  if (f.pie.length)
    lineas.push(
      unir(
        f.pie.map((k) => celda(deLote(k), k, f)),
        f,
      ),
    );
  return `${lineas.join('\r\n')}\r\n`;
}

/** Lo que guarda cada centro: el banco elegido y, si lo confeccionó, su formato propio. */
export interface ConfigBancoNomina {
  banco: BancoNomina;
  propio: FormatoBanco | null;
  cuentaEmpresa: string;
}
export const configBancoSchema = z
  .object({
    banco: z.enum(BANCOS),
    propio: formatoBancoSchema.nullable().default(null),
    cuentaEmpresa: z
      .string()
      .trim()
      .max(30)
      .regex(/^[0-9-]*$/, 'La cuenta lleva solo números y guiones.')
      .default(''),
  })
  .refine((d) => d.banco !== 'propio' || d.propio, {
    path: ['propio'],
    message: 'Confecciona el formato antes de elegir «Personalizado».',
  });
