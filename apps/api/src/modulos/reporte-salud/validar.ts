import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { uno } from '@/lib/pg';
import { centroVal } from '../certificados/validar';

/**
 * Validación pública del QR del Reporte de salud (M6; no existe en el CRM). Sin sesión: confirma que el reporte es
 * auténtico, si está vigente o anulado, la empresa, la fecha, el médico y el resultado agregado (evaluados e índice).
 * Ningún nombre de trabajador ni dato clínico individual. 20 intentos cada 10 minutos por IP.
 */
const s = (v: unknown) => (v == null ? '' : String(v));
const dmy = (f: string) => f.slice(0, 10).split('-').reverse().join('/') + f.slice(10);

export async function validarRs(token: string, ip: string) {
  if (!(await permitir(`rs:${ip}`, 20, 600))) throw new HttpError(429, 'Demasiados intentos de validación desde su conexión. Espere unos minutos.', 'limite');
  if (!/^[a-f0-9]{32}$/.test(token)) throw new HttpError(400, 'El código de verificación no es válido.', 'token');
  const r = await uno<Record<string, unknown>>(`SELECT r.codigo, r.modo, r.resumen, r.anulado_en IS NOT NULL AS anulado,
      to_char(r.emitido_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      coalesce(nullif(emp.nombre_comercial, ''), emp.nombre) AS empresa, trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) AS mn,
      coalesce(m.sexo, 'M') AS ms, coalesce(m.exequatur, '') AS mexe
    FROM ocupacional.reportes_salud r LEFT JOIN ocupacional.empresas emp ON emp.id = r.empresa_id LEFT JOIN clinico.medicos m ON m.id = r.medico_id
    WHERE r.qr_token = :t AND r.deleted_at IS NULL`, { t: token });
  if (!r) throw new HttpError(404, 'No se encontró ningún reporte de salud con este código.', 'no_encontrado');
  const res = (r.resumen ?? {}) as { total?: number; indice?: { valor: number; nivel: string } | null };
  return {
    estado: r.anulado ? 'anulado' : 'vigente', codigo: s(r.codigo), fecha: dmy(s(r.fecha)), empresa: s(r.empresa) || 'Varias empresas',
    total: Number(res.total ?? 0), indice: res.indice ?? null,
    medico: r.mn ? { nombre: `${r.ms === 'F' ? 'Dra.' : 'Dr.'} ${s(r.mn)}`, exequatur: s(r.mexe) } : null, centro: await centroVal(),
  };
}
