import { z } from 'zod';
import { DATOS_INVALIDOS } from '@/lib/esquema';

/** N3-03 · El grupo de preferencias; cada valor lo limpia `sanearPreferencias` (packages/shared), la misma regla de la pantalla. */
export const preferenciasSchema = z.object({ prefs: z.record(z.string(), z.unknown(), { error: DATOS_INVALIDOS }).nullish() });
