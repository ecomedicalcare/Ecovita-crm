import { sel } from '@/lib/pg';
import { tiposDoc } from '../docmed/tipos';
import { FECHA_TXT, codigoDoc, numDoc } from '../medicolegal/comun';
import { fechaSql } from './util';

/**
 * Documentos del paciente en los demás módulos (pestaña Documentos del expediente, paso 6 del plan de Documentos médicos):
 * recetas e indicaciones, órdenes y referimientos (con el tipo, color e ícono de Plantillas), certificados, documentos
 * médico-legales, citas (con su consulta), estudios de PACS, evaluaciones médicas y notas de evolución.
 */
const V = 'deleted_at IS NULL';
type Fila = Record<string, unknown>;

export async function documentosPaciente(pid: number): Promise<Record<string, Fila[]>> {
  const docs: Record<string, Fila[]> = {};
  const p = { pid };
  const prueba = async (k: string, sql: string) => {
    try { docs[k] = await sel(sql, p); } catch { docs[k] = []; }
  };
  await Promise.all([
    prueba('indicaciones', `SELECT id, numero_indicacion AS numero, coalesce(tipo, 'general') AS tipo, ${fechaSql('fecha_emision')} AS fecha, estado, diagnostico FROM documentos.indicaciones
                             WHERE paciente_id = :pid AND ${V} ORDER BY fecha_emision DESC, id DESC LIMIT 80`),
    prueba('certificados', `SELECT id, numero_certificado AS numero, tipo_certificado AS tipo, ${fechaSql('fecha_emision')} AS fecha, estado FROM documentos.certificados
                             WHERE paciente_id = :pid AND ${V} ORDER BY fecha_emision DESC, id DESC LIMIT 40`),
    prueba('legales', `SELECT d.id, d.legacy_id, d.estado, ${FECHA_TXT()} AS ff, coalesce(t.nombre, 'Documento') AS tipo, d.procedimiento, d.revocado_at IS NOT NULL AS revocado
                         FROM documentos.medico_legales d LEFT JOIN documentos.medico_legal_plantillas t ON t.id = d.template_id
                        WHERE d.paciente_id = :pid AND d.${V} ORDER BY coalesce(d.fecha_firma, d.creado_en) DESC, d.id DESC LIMIT 40`),
    prueba('evaluaciones', `SELECT id, codigo AS numero, ${fechaSql('creado_en')} AS fecha, estado FROM clinico.evaluaciones
                             WHERE paciente_id = :pid AND ${V} ORDER BY creado_en DESC LIMIT 30`),
    prueba('notas', `SELECT id, codigo AS numero, ${fechaSql('fecha_nota')} AS fecha, estado, evaluacion_id FROM clinico.notas_evolucion
                      WHERE paciente_id = :pid AND ${V} ORDER BY fecha_nota DESC LIMIT 30`),
    prueba('estudios', `SELECT id, numero_estudio AS numero, tipo_estudio AS tipo, modalidad, estado, ${fechaSql('fecha_solicitud')} AS fecha FROM pacs.estudios
                         WHERE paciente_id = :pid AND ${V} ORDER BY fecha_solicitud DESC LIMIT 40`),
    prueba('citas', `SELECT ci.id, ${fechaSql('ci.fecha')} AS fecha, ci.estado, ci.estudio, ci.medico_id, concat_ws(' ', m.nombre, m.apellido) AS medico,
                            (SELECT co.id FROM clinico.hc_consultas co WHERE co.cita_id = ci.id AND co.${V} ORDER BY co.id LIMIT 1) AS consulta_id
                       FROM agenda.citas ci LEFT JOIN clinico.medicos m ON m.id = ci.medico_id
                      WHERE ci.paciente_id = :pid AND ci.${V} ORDER BY ci.fecha DESC LIMIT 60`),
  ]);
  // Tipo, color e ícono de cada documento (los de Plantillas, incluidos los propios); Órdenes aparte de Recetas
  const tipos = new Map((await tiposDoc()).map((t) => [t.clave, t]));
  const recetas: Fila[] = [], ordenes: Fila[] = [];
  for (const d of docs.indicaciones ?? []) {
    const t = tipos.get(String(d.tipo)) ?? tipos.get('general');
    Object.assign(d, { tipo_l: t?.label ?? 'General', ico: t?.ico ?? 'clipboard-list', color: t?.color ?? '#475569', simbolo: t?.simbolo ?? 'Ix' });
    (t?.ambito === 'ordenes' ? ordenes : recetas).push(d);
  }
  docs.indicaciones = recetas;
  docs.ordenes = ordenes;
  docs.legales = (docs.legales ?? []).map((d) => ({ id: d.id, numero: codigoDoc(numDoc(d), d.ff), tipo: d.tipo, fecha: d.ff, procedimiento: d.procedimiento,
    estado: d.revocado ? 'revocado' : d.estado }));
  return docs;
}
