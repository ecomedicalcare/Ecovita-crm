import { conAuth } from '@/lib/auth/guard';
import { avisarError } from '@/lib/alerta';
import { leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { errorWebSchema } from '@/modulos/marco/esquemas';

export const runtime = 'nodejs';

/**
 * POST /api/marco/error — errores de la web (auditoría de carga #5, 26-nov-2026): una pantalla que se rompe (RedPantalla)
 * o un error global del navegador (`error`, `unhandledrejection`). Queda en el log y, como cualquier error de la API, llega
 * a ALERTA_ERRORES_A. Como mucho 10 por usuario cada 10 minutos. Solo texto técnico recortado: nada de datos de pacientes.
 */
export const POST = conAuth(null, async (req, { usuarioId }) => {
  if (!(await permitir(`error_web:${usuarioId}`, 10, 600))) return json({ ok: true });
  const r = { ...(await leerCon(req, errorWebSchema, 60_000)), usuario: usuarioId };
  console.error('[web]', JSON.stringify(r));
  avisarError(`web ${r.ruta}`, r);
  return json({ ok: true });
});
