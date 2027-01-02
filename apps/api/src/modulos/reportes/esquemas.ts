import { z } from 'zod';
import { texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/reportes: solo lo que se anota en la bitácora. */
const exportado = z.object({ vista: texto(100), etiqueta: texto(500) });
export const esquemasReportes = { pdf: z.object({ etiqueta: texto(500) }), csv: exportado, csv_inventario: z.object({ corte: texto(40) }), csv_produccion: exportado };
