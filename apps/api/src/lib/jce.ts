import { documentoFiscal } from '@ecovita/shared';
import { HttpError } from './http';
import { permitir } from './limites';
import { cfgBool, cfgTexto } from '@/modulos/acceso/config';

/**
 * Consulta de cédula en la Junta Central Electoral (docs/plan-jce.md). La JCE no tiene API pública: el acceso llega por
 * convenio con la clínica. Mientras tanto queda todo preparado y apagado: la configuración (Configuraciones › Contactos ›
 * «Junta Central Electoral») y este adaptador, que se completa (jce-3) con la especificación que entregue la JCE.
 */
export interface DatosJce { cedula: string; nombre: string; apellido: string; fecha_nacimiento: string | null; sexo: 'M' | 'F' | null }
export type RespJce = { estado: 'encontrado'; datos: DatosJce } | { estado: 'no_encontrado' | 'no_conectado'; mensaje: string };

/** La cédula con su dígito verificador, sin guiones; error si no es una cédula válida. */
export function cedulaJce(v: string): string {
  const d = documentoFiscal(v);
  if (!d.ok || d.tipo !== 'cedula') throw new HttpError(400, 'Escribe una cédula válida (11 dígitos con su dígito verificador).', 'cedula');
  return v.replace(/\D/g, '');
}
export const enmascarar = (c: string) => `${c.slice(0, 3)}-•••••${c.slice(8, 10)}-${c.slice(10)}`;

export async function consultarJce(uid: number, cedula: string): Promise<RespJce> {
  if (!(await permitir(`jce:${uid}`, 30, 600))) throw new HttpError(429, 'Demasiadas consultas a la JCE seguidas. Espera unos minutos.', 'limite');
  const [activo, url] = [await cfgBool('jce_activo', false), (await cfgTexto('jce_url', '')).trim()];
  if (!activo || !url) return { estado: 'no_conectado', mensaje: 'La consulta a la JCE no está conectada: hace falta el convenio con la JCE (Configuraciones › Contactos).' };
  // jce-3: aquí va la llamada real con el formato que defina la JCE (usuario `jce_usuario`, clave secreta `jce_clave`).
  void cedula;
  return { estado: 'no_conectado', mensaje: 'La dirección de la JCE está guardada, pero falta adaptar la consulta a la especificación del convenio.' };
}
