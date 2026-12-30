import { idioma } from './idioma';
import { erroresCruzados, ReservaV2Schema } from '@ecovita/shared';

/**
 * res-6 (Carlos 14-dic-2026, R2–R6): los datos del paso «Sus datos» de /reservar y sus reglas, que son las de
 * `ReservaV2Schema` (las mismas que revisa la API). Puro, sin React: se prueba aparte.
 */
export interface Datos {
  para: 'mi' | 'otro';
  nombres: string;
  apellidos: string;
  nacimiento: string;
  sexo: '' | 'F' | 'M';
  documento_tipo: 'cedula' | 'pasaporte';
  documento: string;
  telefono: string;
  whatsapp: boolean;
  email: string;
  seguro: boolean;
  ars_id: string;
  ars_afiliado: string;
  por_nombre: string;
  parentesco: string;
  mensaje: string;
  acepta_privacidad: boolean;
  recordatorios: boolean;
}
export const VACIO: Datos = {
  para: 'mi',
  nombres: '',
  apellidos: '',
  nacimiento: '',
  sexo: '',
  documento_tipo: 'cedula',
  documento: '',
  telefono: '',
  whatsapp: true,
  email: '',
  seguro: false,
  ars_id: '',
  ars_afiliado: '',
  por_nombre: '',
  parentesco: '',
  mensaje: '',
  acepta_privacidad: false,
  recordatorios: false,
};
export type CampoDatos = keyof Datos;
export type Errores = Partial<Record<CampoDatos | 'estudio' | 'envio', string>>;

/** Orden de los campos en pantalla: el foco va al primero con error. */
export const ORDEN: CampoDatos[] = [
  'por_nombre',
  'parentesco',
  'nombres',
  'apellidos',
  'nacimiento',
  'sexo',
  'documento',
  'telefono',
  'email',
  'ars_id',
  'acepta_privacidad',
];

export interface Eleccion {
  item: number;
  /** Hasta 2 estudios más en la misma cita. */
  extras?: number[];
  estudio: string;
  fecha: string;
  hora: string;
}

/** Lo que se manda a la API (`v: 2`). */
export const cuerpoV2 = (d: Datos, e: Eleccion) => ({
  ...d,
  v: 2 as const,
  item_id: e.item,
  extras: e.extras ?? [],
  idioma: idioma(),
  estudio: e.estudio,
  fecha: e.fecha,
  hora: e.hora,
});

/** Errores de los campos pedidos (el primero de cada uno), con las reglas compartidas. */
export function erroresDe(d: Datos, e: Eleccion, campos: readonly (CampoDatos | 'estudio')[]): Errores {
  const c = cuerpoV2(d, e);
  const r = ReservaV2Schema.safeParse(c);
  const todos: [string, string][] = r.success ? [] : r.error.issues.map((i) => [String(i.path[0]), i.message]);
  const out: Errores = {};
  // Las reglas cruzadas se suman siempre: Zod las salta mientras otro campo tenga error
  for (const [k, m] of [...todos, ...erroresCruzados(c)])
    if ((campos as readonly string[]).includes(k) && !out[k as CampoDatos]) out[k as CampoDatos] = m;
  return out;
}

/** Nombre completo del paciente. */
export const paciente = (d: Datos) => `${d.nombres} ${d.apellidos}`.trim();

/**
 * Avance del paso «Sus datos» (0 a 1) para la barra por tramos: la parte de los campos obligatorios que ya están llenos
 * y bien. Los de quien reserva por otro, el seguro y el correo (sin WhatsApp) cuentan solo cuando se piden.
 */
export function avanceDatos(d: Datos, e: Eleccion): number {
  const pedidos: CampoDatos[] = ['nombres', 'apellidos', 'nacimiento', 'sexo', 'documento', 'telefono'];
  if (d.para === 'otro') pedidos.unshift('por_nombre', 'parentesco');
  if (!d.whatsapp) pedidos.push('email');
  if (d.seguro) pedidos.push('ars_id');
  pedidos.push('acepta_privacidad');
  const mal = erroresDe(d, e, pedidos);
  const listos = pedidos.filter((k) => {
    const v = d[k];
    return !mal[k] && (typeof v === 'boolean' ? v : String(v).trim() !== '');
  }).length;
  return listos / pedidos.length;
}
