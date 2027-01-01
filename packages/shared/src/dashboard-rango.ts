/**
 * Regla del período personalizado del panel.
 * Va aparte porque el marco de la app usa lo demás del archivo de al lado: así Zod no entra en la carga inicial.
 */
import { z } from 'zod';

/**
 * Período personalizado del panel (M3, FRM-001): las dos fechas, en orden y hasta 1,100 días, como recorta la API
 * (reportes/rango.ts). La pantalla avisa bajo el campo en vez de dejar que la API las invierta o recorte sin decir nada.
 */
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
export const DIAS_MAX_RANGO = 1100;
export const rangoPersonalizadoSchema = z.object({
  desde: z.string().regex(FECHA_ISO, 'Elige la fecha de inicio.'),
  hasta: z.string().regex(FECHA_ISO, 'Elige la fecha de fin.'),
}).superRefine((r, c) => {
  const dias = (Date.parse(`${r.hasta}T12:00:00Z`) - Date.parse(`${r.desde}T12:00:00Z`)) / 86_400_000;
  if (dias < 0) c.addIssue({ code: 'custom', path: ['hasta'], message: '«Hasta» no puede ser antes de «Desde».' });
  else if (dias > DIAS_MAX_RANGO) c.addIssue({ code: 'custom', path: ['hasta'], message: 'El período puede tener hasta 1,100 días: acorta las fechas.' });
});
