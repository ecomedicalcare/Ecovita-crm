/**
 * Ponche pon-3a · relojes de cualquier marca (aprobado por Carlos el 16-dic-2026, docs/propuesta-ponche.md §6, R1–R10).
 * Puro: esquemas del reloj y de los códigos, la hora del reloj en su zona, el tipo de marca (de la tecla o deducido) y la
 * lectura de archivos exportados por cualquier reloj. Ecognia no se ata a un modelo: solo a cómo llega la marca.
 */
import { z } from 'zod';
import { ultimaVigente, type TipoMarca } from './nomina-marcas.js';
import type { Jornada } from './nomina-ponche.js';

export const CONEXIONES_RELOJ = ['adms', 'http', 'archivo', 'api'] as const;
export type ConexionReloj = (typeof CONEXIONES_RELOJ)[number];
export const NOMBRE_CONEXION: Record<ConexionReloj, string> = {
  adms: 'En vivo · ADMS (ZKTeco y compatibles)',
  http: 'En vivo · eventos HTTP (Hikvision, Dahua y otros)',
  archivo: 'Archivo (TXT o CSV del reloj)',
  api: 'API de Ecognia (programa intermedio)',
};
export const ZONA_RELOJ = 'America/Santo_Domingo';

/** Un código del reloj: los ceros a la izquierda no cuentan («00012» es «12»), porque cada marca los rellena distinto. */
export function normalizarCodigo(c: string): string {
  const t = c.trim();
  return /^\d+$/.test(t) ? String(Number(t)) : t.toUpperCase();
}
const CODIGO = z.string().trim().regex(/^[A-Za-z0-9_-]{1,20}$/, 'El código lleva de 1 a 20 letras o números.').transform(normalizarCodigo);
const texto = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

export function zonaValida(zona: string): boolean {
  try { new Intl.DateTimeFormat('en-US', { timeZone: zona }); return true; } catch { return false; }
}

export const relojSchema = z.object({
  id: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2, 'Escribe el nombre del reloj.').max(60),
  sucursal_id: z.number({ message: 'Elige la sede.' }).int().positive('Elige la sede.'),
  conexion: z.enum(CONEXIONES_RELOJ),
  serie: texto(40),
  marca: texto(40),
  modelo: texto(40),
  zona: z.string().trim().default(ZONA_RELOJ).refine(zonaValida, 'Zona horaria desconocida: escríbela como America/Santo_Domingo.'),
  usa_teclas: z.boolean().default(false),
  ip_permitida: texto(45).refine((v) => !v || /^[0-9a-fA-F.:]+$/.test(v), 'Escribe una IP válida o déjala vacía.'),
  activo: z.boolean().default(true),
}).refine((r) => r.conexion !== 'adms' || !!r.serie, { path: ['serie'], message: 'En ADMS el número de serie es obligatorio: así se reconoce el reloj.' });
export type RelojEntrada = z.infer<typeof relojSchema>;

export const codigoRelojSchema = z.object({
  empleado_id: z.number().int().positive(),
  reloj_id: z.number().int().positive().nullable().default(null),
  codigo: z.union([CODIGO, z.literal('').transform(() => null), z.null()]),
});

/** Cómo leer el archivo de un reloj. Las columnas se cuentan desde 1, como las ve la persona. */
export const FORMATOS_FECHA = ['iso', 'dmy', 'mdy'] as const;
export const NOMBRE_FORMATO: Record<(typeof FORMATOS_FECHA)[number], string> = { iso: 'Año-mes-día (2026-12-15)', dmy: 'Día/mes/año (15/12/2026)', mdy: 'Mes/día/año (12/15/2026)' };
export const mapeoArchivoSchema = z.object({
  separador: z.enum(['auto', 'tab', 'coma', 'punto_coma']).default('auto'),
  encabezado: z.boolean().default(false),
  codigo: z.number().int().min(1).max(30),
  fecha: z.number().int().min(1).max(30),
  hora: z.number().int().min(1).max(30).nullable().default(null),
  tipo: z.number().int().min(1).max(30).nullable().default(null),
  formato: z.enum(FORMATOS_FECHA).default('iso'),
});
export type MapeoArchivo = z.infer<typeof mapeoArchivoSchema>;
/** El archivo «attlog.dat» que baja cualquier ZKTeco por USB: código, fecha y hora, estado. */
export const MAPEO_ZKTECO: MapeoArchivo = { separador: 'tab', encabezado: false, codigo: 1, fecha: 2, hora: null, tipo: 3, formato: 'iso' };

const HORA_LOCAL = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/;
export const filaRelojSchema = z.object({
  codigo: CODIGO,
  hora: z.string().trim().refine((h) => HORA_LOCAL.test(h) || !Number.isNaN(Date.parse(h)), 'Hora inválida (AAAA-MM-DD HH:MM).'),
  estado: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null || v === '' ? null : String(v).trim().slice(0, 20))),
});
export type FilaReloj = z.infer<typeof filaRelojSchema>;
export const importarRelojSchema = z.object({
  reloj_id: z.number().int().positive(),
  filas: z.array(filaRelojSchema).min(1, 'El archivo no trae marcas.').max(20_000, 'Sube hasta 20,000 marcas por archivo.'),
  mapeo: mapeoArchivoSchema.optional(),
});
export const apiMarcasSchema = z.object({ marcas: z.array(filaRelojSchema).min(1).max(1000, 'Manda hasta 1000 marcas por llamada.') });

/** Cuánto se adelanta la zona sobre UTC en ese instante (ms). */
function desfaseZona(zona: string, ms: number): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour! % 24, +p.minute!, +p.second!) - Math.floor(ms / 1000) * 1000;
}
/** La hora que marca el reloj (su reloj de pared, en su zona) a milisegundos. Si trae zona propia (Z o ±hh:mm), se respeta. */
export function horaDeReloj(t: string, zona = ZONA_RELOJ): number {
  const s = t.trim().replace(' ', 'T');
  if (!HORA_LOCAL.test(t.trim())) return Date.parse(s);
  const [f, h] = s.split('T') as [string, string];
  const [a, m, d] = f.split('-').map(Number) as [number, number, number];
  const [hh, mm, ss = 0] = h.split(':').map(Number) as [number, number, number?];
  const pared = Date.UTC(a, m - 1, d, hh, mm, ss);
  const prueba = pared - desfaseZona(zona, pared);
  return pared - desfaseZona(zona, prueba);
}

/** La tecla del reloj (R3). ZKTeco y la mayoría: 0 entrada, 1 salida, 2 salida a almuerzo, 3 vuelta, 4/5 extra. */
export function tipoDeEstado(v: string | null): TipoMarca | null {
  if (v == null) return null;
  const s = v.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ\s/._-]/g, '');
  const num: Record<string, TipoMarca> = { 0: 'entrada', 1: 'salida', 2: 'almuerzo', 3: 'regreso', 4: 'entrada', 5: 'salida' };
  if (/^\d+$/.test(s)) return num[String(Number(s))] ?? null;
  if (['entrada', 'in', 'checkin', 'cin', 'i', 'e', 'otin', 'overtimein', 'entry', 'enter'].includes(s)) return 'entrada';
  if (['salida', 'out', 'checkout', 'cout', 'o', 's', 'otout', 'overtimeout', 'exit', 'leave'].includes(s)) return 'salida';
  if (['almuerzo', 'breakout', 'salidaalmuerzo', 'bout'].includes(s)) return 'almuerzo';
  if (['regreso', 'breakin', 'vuelta', 'bin'].includes(s)) return 'regreso';
  return null;
}

/**
 * Qué marca es cuando el reloj no lo dice (R3): sigue el orden de la jornada. Después de la entrada es la salida a almuerzo
 * si el turno tiene almuerzo y aún falta hora y media para terminar; si no, la salida. Si la última marca quedó muy atrás
 * (más que el turno y 4 horas), empieza otra jornada: la anterior queda incompleta y se corrige con un ajuste.
 */
export function deducirTipo(o: { ultima: TipoMarca | null; haceMin: number | null; jornada: Jornada | null }): TipoMarca {
  const ultima = ultimaVigente(o);
  const total = o.jornada?.trabaja ? o.jornada.minutos + o.jornada.almuerzo_min : 0;
  if (!ultima || ultima === 'salida') return 'entrada';
  if (ultima === 'almuerzo') return 'regreso';
  if (ultima === 'regreso') return 'salida';
  return o.jornada?.trabaja && o.jornada.almuerzo_min > 0 && o.haceMin! < total - 90 ? 'almuerzo' : 'salida';
}

const SEP: Record<string, string> = { tab: '\t', coma: ',', punto_coma: ';' };
/** Parte cada línea en columnas (con comillas de CSV) y quita las vacías. */
export function partirArchivo(textoArchivo: string, separador: MapeoArchivo['separador'] = 'auto'): string[][] {
  const lineas = textoArchivo.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const sep = separador !== 'auto' ? SEP[separador]! : lineas[0]?.includes('\t') ? '\t' : lineas[0]?.includes(';') ? ';' : ',';
  return lineas.map((l) => {
    const celdas: string[] = []; let c = ''; let q = false;
    for (const ch of l) {
      if (ch === '"') q = !q; else if (ch === sep && !q) { celdas.push(c.trim()); c = ''; } else c += ch;
    }
    celdas.push(c.trim());
    return celdas;
  });
}

/** «15/12/2026», «2026-12-15 8:03 p. m.», etc. → «2026-12-15 20:03:00». null si no se entiende. */
export function fechaHoraDe(fecha: string, hora: string | null, formato: MapeoArchivo['formato']): string | null {
  const todo = `${fecha} ${hora ?? ''}`.trim();
  const f = todo.match(/(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})/);
  const h = todo.slice(f ? f.index! + f[0].length : 0).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])?\.?\s*m?/i);
  if (!f || !h) return null;
  const [x, y, z2] = [f[1]!, f[2]!, f[3]!];
  const [a, m, d] = formato === 'iso' ? [x, y, z2] : formato === 'dmy' ? [z2, y, x] : [z2, x, y];
  let hh = Number(h[1]);
  const ap = h[4]?.toLowerCase();
  if (ap === 'p' && hh < 12) hh += 12;
  if (ap === 'a' && hh === 12) hh = 0;
  const anio = a.length === 2 ? `20${a}` : a;
  if (anio.length !== 4 || +m < 1 || +m > 12 || +d < 1 || +d > 31 || hh > 23) return null;
  const p2 = (n: string | number) => String(n).padStart(2, '0');
  return `${anio}-${p2(m)}-${p2(d)} ${p2(hh)}:${h[2]}:${h[3] ?? '00'}`;
}

/** Lee el archivo de cualquier reloj con su mapeo de columnas. Las líneas que no se entienden se cuentan aparte. */
export function leerArchivoReloj(textoArchivo: string, mapeo: MapeoArchivo): { filas: FilaReloj[]; errores: number[] } {
  const filas: FilaReloj[] = []; const errores: number[] = [];
  partirArchivo(textoArchivo, mapeo.separador).forEach((c, i) => {
    if (i === 0 && mapeo.encabezado) return;
    const hora = fechaHoraDe(c[mapeo.fecha - 1] ?? '', mapeo.hora ? c[mapeo.hora - 1] ?? '' : null, mapeo.formato);
    const r = filaRelojSchema.safeParse({ codigo: c[mapeo.codigo - 1] ?? '', hora, estado: mapeo.tipo ? c[mapeo.tipo - 1] : null });
    if (hora && r.success) filas.push(r.data); else errores.push(i + 1);
  });
  return { filas, errores };
}

export interface RelojFila {
  id: number; nombre: string; sucursal_id: number; sucursal: string; conexion: ConexionReloj; serie: string | null; marca: string | null;
  modelo: string | null; zona: string; usa_teclas: boolean; ip_permitida: string | null; activo: boolean; ultima_conexion: string | null;
  ultima_ip: string | null; desfase_seg: number | null; marcas_hoy: number; tiene_llave: boolean; columnas: MapeoArchivo | null;
}
export interface CodigoFila { empleado_id: number; nombre: string; general: string | null; propios: Record<string, string> }
export interface SinDuenoFila { reloj_id: number; reloj: string; codigo: string; marcas: number; primera: string; ultima: string }
export interface DatosRelojes { relojes: RelojFila[]; codigos: CodigoFila[]; sin_dueno: SinDuenoFila[]; editar: boolean }
export interface ResultadoIngreso { guardadas: number; repetidas: number; sin_dueno: number; cerradas: number; mensaje: string }
