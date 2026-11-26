import { conAuth } from '@/lib/auth/guard';
import { avisarError } from '@/lib/alerta';
import { json } from '@/lib/http';
import { permitir } from '@/lib/limites';

export const runtime = 'nodejs';

/**
 * POST /api/marco/error — errores de la web (auditoría de carga #5, 26-nov-2026): una pantalla que se rompe (RedPantalla)
 * o un error global del navegador (`error`, `unhandledrejection`). Queda en el log y, como cualquier error de la API, llega
 * a ALERTA_ERRORES_A. Como mucho 10 por usuario cada 10 minutos. Solo texto técnico recortado: nada de datos de pacientes.
 */
const corto = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '');

export const POST = conAuth(null, async (req, { usuarioId }) => {
  if (!(await permitir(`error_web:${usuarioId}`, 10, 600))) return json({ ok: true });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const r = { tipo: corto(b.tipo, 20), ruta: corto(b.ruta, 120).replace(/\?.*/, ''), mensaje: corto(b.mensaje, 300), pila: corto(b.pila, 600), version: corto(b.version, 40), usuario: usuarioId };
  console.error('[web]', JSON.stringify(r));
  avisarError(`web ${r.ruta}`, r);
  return json({ ok: true });
});
