import type { Datos } from './datos';

/**
 * «Recordar mis datos en este equipo» (tanda L de la auditoría de la Agenda, 29-dic-2026): el paciente que vuelve no
 * escribe todo otra vez. Solo si lo marca, solo en su navegador (nada viaja a otro lado) y solo nombre, nacimiento,
 * sexo y contacto: nunca el documento, el seguro ni el mensaje. «Olvidar mis datos» lo borra.
 */
const CLAVE = 'ecognia:reserva:mis-datos';
const CAMPOS = ['nombres', 'apellidos', 'nacimiento', 'sexo', 'telefono', 'whatsapp', 'email'] as const;
type Guardado = Pick<Datos, (typeof CAMPOS)[number]>;

export function leerDatos(): Partial<Guardado> | null {
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Record<string, unknown> | null;
    if (!o || typeof o !== 'object') return null;
    const d: Record<string, unknown> = {};
    for (const k of CAMPOS) if (typeof o[k] === (k === 'whatsapp' ? 'boolean' : 'string')) d[k] = o[k];
    return Object.keys(d).length ? (d as Partial<Guardado>) : null;
  } catch {
    return null;
  }
}

export function guardarDatos(d: Datos) {
  if (d.para !== 'mi') return; // los datos de otra persona no se recuerdan
  try {
    localStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(CAMPOS.map((k) => [k, d[k]]))));
  } catch {
    /* sin espacio o en modo privado: no pasa nada */
  }
}

export function olvidarDatos() {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    /* nada */
  }
}
