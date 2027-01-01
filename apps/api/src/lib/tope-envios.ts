import { HttpError } from './http';
import { permitir } from './limites';

/**
 * Nivel 4 de la auditoría de seguridad (Carlos, 1-ene-2027): cuántos documentos clínicos envía una persona por hora desde cada
 * módulo. Deja trabajar a una recepción ocupada y frena a una cuenta robada. Certificados tiene más porque envía en lote.
 */
export const ENVIOS_HORA = { docmed: 60, pacs: 60, evaluaciones: 60, certificados: 200 } as const;

export async function topeEnvios(uid: number, modulo: keyof typeof ENVIOS_HORA) {
  const max = ENVIOS_HORA[modulo];
  if (!(await permitir(`envio_${modulo}:${uid}`, max, 3600)))
    throw new HttpError(429, `Hiciste ${max} envíos en la última hora. Espera un poco antes de seguir.`, 'limite');
}
