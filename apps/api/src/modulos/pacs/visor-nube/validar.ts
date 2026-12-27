import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { ej, uno } from '@/lib/pg';
import type { BuscadorClaves } from './decidir';

/**
 * pacs-d6 · las búsquedas reales de `decidir` y la clave de servicio con la que el servidor de la nube se presenta
 * (usuario «visor», clave VISOR_CLAVE_SERVICIO del .env, por HTTP Basic: es lo que manda el plugin de Orthanc).
 */
export const buscadorPg: BuscadorClaves = {
  async sesion(hash) {
    const r = await uno<{ uid: string; segundos: number }>(`UPDATE pacs.visor_sesiones SET usos = usos + 1, ultimo_uso = now()
      WHERE token_hash = :h AND vence_en > now() RETURNING study_instance_uid AS uid, extract(epoch FROM vence_en - now())::float AS segundos`, { h: hash });
    return r ?? null;
  },
  async puente(hash) {
    const n = await ej(`UPDATE pacs.puentes SET ultima_conexion = now() WHERE token_hash = :h AND estado = 'activo'
      AND deleted_at IS NULL AND (vence_el IS NULL OR vence_el >= current_date)`, { h: hash });
    return n > 0;
  },
};

const resumen = (t: string) => createHash('sha256').update(t).digest();

/** ¿La llamada trae la clave de servicio? Comparación en tiempo constante. Sin clave configurada, nadie entra. */
export function servicioValido(req: Request): boolean {
  const clave = env().VISOR_CLAVE_SERVICIO;
  if (clave.length < 32) return false;
  const esperado = `Basic ${Buffer.from(`visor:${clave}`).toString('base64')}`;
  return timingSafeEqual(resumen(req.headers.get('authorization') ?? ''), resumen(esperado));
}
