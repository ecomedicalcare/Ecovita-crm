import { z } from 'zod';

/**
 * pacs-d6 · visor avanzado en la nube (Orthanc + OHIF; opción A elegida por Carlos el 24-dic-2026).
 * Ecognia crea una clave de 30 minutos que abre UN estudio y solo sirve para mirar; el servidor de la nube le pregunta
 * a Ecognia por cada pedido si esa clave vale (plugin de autorización de Orthanc).
 */

/** Minutos que dura la clave del visor. */
export const MINUTOS_CLAVE_VISOR = 30;

/** Lo que el plugin de autorización de Orthanc manda a POST /api/pacs/visor/validar (probado con Orthanc 26.11.1). */
export const pedidoValidarVisorSchema = z.object({
  level: z.enum(['system', 'patient', 'study', 'series', 'instance']),
  method: z.enum(['get', 'post', 'put', 'delete']),
  'dicom-uid': z.string().max(64).optional(),
  'orthanc-id': z.string().max(64).optional(),
  uri: z.string().max(2000).optional(),
  'token-key': z.string().max(64).optional(),
  'token-value': z.string().max(512).optional().default(''),
  'server-id': z.string().max(64).nullable().optional(),
});
export type PedidoValidarVisor = z.infer<typeof pedidoValidarVisorSchema>;

/** Respuesta que el plugin espera: si se concede y cuántos segundos puede guardar la respuesta. */
export interface RespuestaValidarVisor { granted: boolean; validity: number }

/** Lo que recibe la pantalla al tocar «Abrir en visor avanzado». */
export interface SesionVisor { url: string; vence_en: string; msg: string }
