import { z } from 'zod';
import { leerCodigo, TIPOS_CON_DESCARGA, type PaseValidacion, type TipoValidacion } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { intentos, permitir } from '@/lib/limites';
import { uno } from '@/lib/pg';
import { anotarValidacion, crearPase } from '@/lib/validacion';

/**
 * «¿Es usted el paciente?» (qr-1, Q3): el paciente confirma su fecha de nacimiento y recibe un pase de 30 minutos para
 * descargar el documento desde la validación. 5 intentos cada 10 minutos por conexión y 10 fechas erradas al día por documento.
 * qr-2b (V6, Carlos, 18-dic-2026): si la visita del documento ya tiene ticket de acceso, se descarga solo en el portal
 * con la clave; los documentos de antes del ticket conservan este pase.
 */
const MAX_DOC = 10;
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

/** Día y paciente del documento, para saber si su visita ya tiene ticket (V6). */
const DIA: Partial<Record<TipoValidacion, string>> = {
  indicacion: `SELECT i.paciente_id AS p, i.fecha_emision::date AS d FROM documentos.indicaciones i WHERE i.qr_token = :t AND i.deleted_at IS NULL`,
  certificado: `SELECT c.paciente_id AS p, c.fecha_emision::date AS d FROM documentos.certificados c WHERE c.qr_token = :t AND c.deleted_at IS NULL`,
  pacs: `SELECT pe.paciente_id AS p, coalesce(ci.fecha, pe.fecha_realizacion, pe.fecha_solicitud, pe.creado_en)::date AS d FROM pacs.informes pi
    JOIN pacs.estudios pe ON pe.id = pi.estudio_id LEFT JOIN agenda.citas ci ON ci.id = pe.cita_id
    WHERE (pi.qr_token = :t OR pi.token_pub = :t) AND pi.deleted_at IS NULL ORDER BY pi.id DESC LIMIT 1`,
};

/** ¿La visita del documento tiene ticket de acceso? Entonces se descarga en el portal, no aquí (V6). */
export async function enPortal(tipo: TipoValidacion, token: string): Promise<boolean> {
  if (!DIA[tipo]) return false;
  const r = await uno<{ si: boolean }>(`SELECT EXISTS (SELECT 1 FROM (${DIA[tipo]}) x JOIN documentos.visitas v ON v.paciente_id = x.p AND v.dia = x.d
    WHERE v.deleted_at IS NULL AND v.clave_huella IS NOT NULL) AS si`, { t: token.toLowerCase() }).catch(() => null);
  return !!r?.si;
}

/** GET /api/publico/pase?codigo=… → si el documento se descarga en el portal (la página muestra el aviso en lugar del formulario). */
export async function consultarPase(codigo: string) {
  const c = leerCodigo(codigo);
  return { portal: !!c && TIPOS_CON_DESCARGA.includes(c.tipo) && (await enPortal(c.tipo, c.token)) };
}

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
  if (await enPortal(c.tipo, token)) {
    await anotarValidacion(c.tipo, 'portal', ip, 'pase');
    throw new HttpError(409, 'Este documento se descarga en el portal del paciente con la clave de su ticket de acceso.', 'portal');
  }
  // Auditoría de seguridad (1-ene-2027): también por documento, para que no se prueben fechas desde varias conexiones
  const doc = `pase-doc:${c.tipo}:${token}`;
  if ((await intentos(doc, 86_400)) >= MAX_DOC) {
    await anotarValidacion(c.tipo, 'limite', ip, 'pase');
    throw new HttpError(429, 'Demasiados intentos con este documento. Pídalo al centro médico o inténtelo mañana.', 'limite');
  }
  const r = await uno<{ f: string | null }>(SQL[c.tipo]!, { t: token });
  if (!r) { await anotarValidacion(c.tipo, 'no_encontrado', ip, 'pase'); throw new HttpError(404, 'No encontramos este documento.', 'no_encontrado'); }
  if (!r.f) {
    await anotarValidacion(c.tipo, 'sin_nacimiento', ip, 'pase');
    throw new HttpError(409, 'Este documento no se puede descargar aquí. Pídalo al centro médico.', 'sin_nacimiento');
  }
  if (r.f !== e.data.nacimiento) {
    await permitir(doc, MAX_DOC, 86_400);
    await anotarValidacion(c.tipo, 'no_coincide', ip, 'pase');
    throw new HttpError(403, 'La fecha de nacimiento no coincide con la del documento.', 'no_coincide');
  }
  await anotarValidacion(c.tipo, 'ok', ip, 'pase');
  return crearPase(c.tipo, token);
}
