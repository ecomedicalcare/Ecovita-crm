import { z } from 'zod';
import { texto } from '@/lib/esquema';

/** N3-03 · Lo que se acepta en /api/marco y al exportar el Dashboard. */
export const legalSchema = z.object({ documento: z.enum(['terminos', 'cookies'], { error: 'Documento no válido' }), version: texto(40) });

/** Aviso de error de la web: se recorta en vez de rechazarse, para no perder el aviso. */
const recorte = (n: number) => z.unknown().optional().transform((v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : ''));
export const errorWebSchema = z.object({ tipo: recorte(20), ruta: recorte(120).transform((v) => v.replace(/\?.*/, '')), mensaje: recorte(300), pila: recorte(600), version: recorte(40) });

/** Solo va a la bitácora: una fecha que no lo es queda como «?». */
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).catch('?');
export const exportarPanelSchema = z.object({ desde: fecha, hasta: fecha, tipo: z.enum(['instantanea', 'impresion']).optional().catch(undefined) });
