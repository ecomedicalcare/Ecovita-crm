import { z } from 'zod';
import { leerCodigo, TIPOS_CON_DESCARGA, type PaseValidacion, type TipoValidacion } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { uno } from '@/lib/pg';
import { anotarValidacion, crearPase } from '@/lib/validacion';

/**
 * «¿Es usted el paciente?» (qr-1, Q3): el paciente confirma su fecha de nacimiento y recibe un pase de 30 minutos para
 * descargar el documento desde la validación. 5 intentos cada 10 minutos por conexión. Lo reemplaza la clave del portal
 * en qr-2.
 */
const Entrada = z.object({ codigo: z.string().min(4).max(140), nacimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

/** Fecha de nacimiento del paciente del documento ('' si no la tiene; null si el documento no existe). */
const SQL: Partial<Record<TipoValidacion, string>> = {
  indicacion: `SELECT to_char(p.fecha_nacimiento, 'YYYY-MM-DD') AS f FROM documentos.indicaciones i JOIN clinico.pacientes p ON p.id = i.paciente_id
    WHERE i.qr_token = :t AND i.deleted_at IS NULL`,
  certificado: `SELECT to_char(p.fecha_nacimiento, 'YYYY-MM-DD') AS f FROM documentos.certificados c JOIN clinico.pacientes p ON p.id = c.paciente_id
    WHERE c.qr_token = :t AND c.deleted_at IS NULL`,
  pacs: `SELECT to_char(p.fecha_nacimiento, 'YYYY-MM-DD') AS f FROM pacs.informes pi JOIN pacs.estudios pe ON pe.id = pi.estudio_id
    JOIN clinico.pacientes p ON p.id = pe.paciente_id WHERE (pi.qr_token = :t OR pi.token_pub = :t) AND pi.deleted_at IS NULL ORDER BY pi.id DESC LIMIT 1`,
};

export async function pedirPase(cuerpo: unknown, ip: string): Promise<PaseValidacion> {
  const e = Entrada.safeParse(cuerpo);
  const c = leerCodigo(String((cuerpo as { codigo?: unknown } | null)?.codigo ?? ''));
  if (!c || !TIPOS_CON_DESCARGA.includes(c.tipo)) throw new HttpError(400, 'Este documento no se descarga desde la validación.', 'tipo');
  if (!e.success) throw new HttpError(400, 'Elija su fecha de nacimiento.', 'nacimiento');
  const token = c.token.toLowerCase();
  if (!(await permitir(`pase:${ip}`, 5, 600))) {
    await anotarValidacion(c.tipo, 'limite', ip, 'pase');
    throw new HttpError(429, 'Demasiados intentos. Espere unos minutos o pida el documento al centro médico.', 'limite');
  }
  const r = await uno<{ f: string | null }>(SQL[c.tipo]!, { t: token });
  if (!r) { await anotarValidacion(c.tipo, 'no_encontrado', ip, 'pase'); throw new HttpError(404, 'No encontramos este documento.', 'no_encontrado'); }
  if (!r.f) {
    await anotarValidacion(c.tipo, 'sin_nacimiento', ip, 'pase');
    throw new HttpError(409, 'Este documento no se puede descargar aquí. Pídalo al centro médico.', 'sin_nacimiento');
  }
  if (r.f !== e.data.nacimiento) {
    await anotarValidacion(c.tipo, 'no_coincide', ip, 'pase');
    throw new HttpError(403, 'La fecha de nacimiento no coincide con la del documento.', 'no_coincide');
  }
  await anotarValidacion(c.tipo, 'ok', ip, 'pase');
  return crearPase(c.tipo, token);
}
