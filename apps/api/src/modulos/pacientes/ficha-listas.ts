import type { CertFicha, CitaFicha, DatosFicha, DocFicha, EstudioFicha, EvalFicha, FacturaFicha, FichaPaciente, IndFicha, NotaFicha, RecetaFicha, UltimaEval, VitalFicha } from '@ecovita/shared';
import { hayColumna, hayTabla, sel, uno } from './filtros';
import type { PermisosFicha } from './ficha';

/**
 * Las listas de cada pestaña de la ficha, con las mismas consultas y límites que pacientes.php (modo ver). Cada tabla se
 * usa solo si existe; las citas se buscan por paciente_id y, para datos antiguos, por nombre.
 */
const F = (c: string) => `DATE_FORMAT(${c}, '%Y-%m-%dT%H:%i:%s')`;
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const s = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));
const si = async <T>(tabla: string, fn: () => Promise<T>, vacio: T) => ((await hayTabla(tabla)) ? fn() : vacio);

type Listas = Omit<DatosFicha, 'paciente' | 'alergias' | 'ultimaConsulta' | 'tratamientos'>;

export async function listasFicha(p: FichaPaciente, puede: PermisosFicha): Promise<Listas> {
  const id = p.id;
  const nombre = `${p.nombre} ${p.apellido}`.trim();
  const citasCond = (await hayColumna('citas', 'paciente_id')) ? '(paciente_id = :id OR nombre = :nombre)' : 'nombre = :nombre';
  const cita = (r: Record<string, unknown>): CitaFicha => ({ id: Number(r.id), estudio: s(r.estudio), fecha: String(r.fecha), estado: String(r.estado ?? 'pendiente'), notas: s(r.notas) });

  const [citas, proxima] = await si('citas', async () => [
    (await sel<Record<string, unknown>>(`SELECT id, estudio, ${F('fecha')} AS fecha, estado, notas FROM citas WHERE ${citasCond} ORDER BY fecha DESC LIMIT 30`, { id, nombre })).map(cita),
    await uno<Record<string, unknown>>(`SELECT id, estudio, ${F('fecha')} AS fecha, estado, NULL AS notas FROM citas WHERE ${citasCond} AND fecha > NOW() ORDER BY fecha ASC LIMIT 1`, { id, nombre }),
  ] as const, [[], undefined] as const);

  const evOk = await hayTabla('evaluaciones_medicas');
  const usr = (await hayTabla('admin_users')) ? 'admin_users' : null;
  const medico = (col: string) => (usr ? `(SELECT nombre_completo FROM admin_users au WHERE au.id = ${col})` : 'NULL');
  const evals: EvalFicha[] = evOk
    ? (await sel<Record<string, unknown>>(`SELECT em.id, em.codigo, em.estado, ${F('em.created_at')} AS fecha, ${medico('em.medico_id')} AS medico FROM evaluaciones_medicas em
        WHERE em.paciente_id = :id AND em.estado <> 'anulado' ORDER BY em.created_at DESC LIMIT 20`, { id }))
      .map((r) => ({ id: Number(r.id), codigo: String(r.codigo ?? ''), estado: String(r.estado ?? 'borrador'), fecha: String(r.fecha), medico: s(r.medico) }))
    : [];
  const ue = evOk
    ? await uno<Record<string, unknown>>(`SELECT ${F('created_at')} AS fecha, diagnostico_cie10 AS dx, sv_ta_sistolica AS sis, sv_ta_diastolica AS dia, sv_fc AS fc, sv_peso AS peso, sv_talla AS talla
        FROM evaluaciones_medicas WHERE paciente_id = :id AND estado <> 'anulado' ORDER BY created_at DESC LIMIT 1`, { id })
    : undefined;
  const ultimaEval: UltimaEval | null = ue ? { fecha: String(ue.fecha), dx: s(ue.dx), sis: n(ue.sis), dia: n(ue.dia), fc: n(ue.fc), peso: n(ue.peso), talla: n(ue.talla) } : null;
  const vitales: VitalFicha[] = evOk
    ? (await sel<Record<string, unknown>>(`SELECT DATE_FORMAT(created_at, '%d/%m/%y') AS f, sv_ta_sistolica AS sis, sv_ta_diastolica AS dia, sv_fc AS fc, sv_peso AS peso
        FROM evaluaciones_medicas WHERE paciente_id = :id AND estado <> 'anulado' AND sv_ta_sistolica > 0 ORDER BY created_at DESC LIMIT 8`, { id }))
      .reverse().map((r) => ({ f: String(r.f), sis: Number(r.sis), dia: Number(r.dia ?? 0), fc: n(r.fc), peso: n(r.peso) }))
    : [];

  const certs = await si('certificados_medicos', async () => (await sel<Record<string, unknown>>(
    `SELECT cm.id, cm.numero_certificado, cm.tipo_certificado, cm.estado, ${F('cm.fecha_emision')} AS emision, ${F('cm.fecha_vencimiento')} AS vence, cm.qr_token, ${medico('cm.medico_id')} AS medico
       FROM certificados_medicos cm WHERE cm.paciente_id = :id ORDER BY cm.fecha_emision DESC LIMIT 30`, { id }))
    .map((r): CertFicha => ({ id: Number(r.id), numero: String(r.numero_certificado ?? ''), tipo: String(r.tipo_certificado ?? ''), estado: String(r.estado ?? ''), emision: s(r.emision), vence: s(r.vence), qr: s(r.qr_token), medico: s(r.medico) })), [] as CertFicha[]);

  const recetas = await si('recetas_medicas', async () => (await sel<Record<string, unknown>>(
    `SELECT id, numero_receta, estado, ${F('fecha_emision')} AS emision FROM recetas_medicas WHERE paciente_id = :id ORDER BY fecha_emision DESC LIMIT 30`, { id }))
    .map((r): RecetaFicha => ({ id: Number(r.id), numero: String(r.numero_receta ?? ''), estado: String(r.estado ?? ''), emision: s(r.emision) })), [] as RecetaFicha[]);

  const inds = puede.indicaciones
    ? await si('indicaciones_medicas', async () => {
        const tipo = (await hayColumna('indicaciones_medicas', 'tipo')) ? 'im.tipo' : 'NULL';
        return (await sel<Record<string, unknown>>(`SELECT im.id, im.numero_indicacion, im.estado, ${F('im.fecha_emision')} AS emision, im.veces_impresa, ${medico('im.medico_id')} AS medico, ${tipo} AS tipo
          FROM indicaciones_medicas im WHERE im.paciente_id = :id AND im.estado <> 'eliminada' ORDER BY im.fecha_emision DESC LIMIT 30`, { id }))
          .map((r): IndFicha => ({ id: Number(r.id), numero: String(r.numero_indicacion ?? ''), estado: String(r.estado ?? ''), emision: s(r.emision), impresa: Number(r.veces_impresa ?? 0), medico: s(r.medico), tipo: s(r.tipo) }));
      }, [] as IndFicha[])
    : null;

  const estudios = await si('pacs_estudios', async () => {
    const inf = await hayTabla('pacs_informes');
    const med = await hayTabla('medicos');
    return (await sel<Record<string, unknown>>(
      `SELECT pe.id, pe.numero_estudio, pe.tipo_estudio, pe.modalidad, pe.estado, pe.urgente, ${F('pe.fecha_solicitud')} AS solicitud,
              ${inf ? '(SELECT pi.estado_informe FROM pacs_informes pi WHERE pi.estudio_id = pe.id LIMIT 1)' : 'NULL'} AS informe,
              ${med ? "(SELECT CONCAT(m.nombre, ' ', m.apellido) FROM medicos m WHERE m.id = pe.medico_interpreta_id)" : 'NULL'} AS interpreta
         FROM pacs_estudios pe WHERE pe.paciente_id = :id AND pe.deleted_at IS NULL ORDER BY pe.fecha_solicitud DESC LIMIT 50`, { id }))
      .map((r): EstudioFicha => ({ id: Number(r.id), numero: String(r.numero_estudio ?? ''), tipo: s(r.tipo_estudio), modalidad: s(r.modalidad), estado: String(r.estado ?? ''),
        urgente: !!Number(r.urgente), solicitud: s(r.solicitud), informeFinal: r.informe === 'final', interpreta: s(r.interpreta) }));
  }, [] as EstudioFicha[]);

  const facturas = await si('facturas', async () => (await sel<Record<string, unknown>>(
    `SELECT id, numero_factura, ncf, ${F('fecha_emision')} AS emision, estado, total, monto_pagado, saldo FROM facturas WHERE paciente_id = :id ORDER BY fecha_emision DESC LIMIT 50`, { id }))
    .map((r): FacturaFicha => ({ id: Number(r.id), numero: s(r.numero_factura), ncf: s(r.ncf), emision: s(r.emision), estado: String(r.estado ?? ''), total: Number(r.total ?? 0), pagado: Number(r.monto_pagado ?? 0), saldo: Number(r.saldo ?? 0) })), [] as FacturaFicha[]);
  const saldo = facturas.filter((f) => ['emitida', 'parcial'].includes(f.estado)).reduce((a, f) => a + f.saldo, 0);

  const docs = puede.docs && (await hayTabla('legal_document_templates'))
    ? await si('legal_documents_signed', async () => {
        const med = await hayTabla('medicos');
        return (await sel<Record<string, unknown>>(
          `SELECT d.id, d.estado, ${F('d.fecha_firma')} AS fecha, d.pdf_path, t.nombre AS tipo, ${med ? "(SELECT CONCAT(m.nombre, ' ', m.apellido) FROM medicos m WHERE m.id = d.doctor_id)" : 'NULL'} AS medico
             FROM legal_documents_signed d JOIN legal_document_templates t ON t.id = d.template_id WHERE d.patient_id = :id AND d.deleted_at IS NULL ORDER BY d.fecha_firma DESC LIMIT 30`, { id }))
          .map((r): DocFicha => ({ id: Number(r.id), estado: String(r.estado ?? 'pendiente'), fecha: s(r.fecha), pdf: s(r.pdf_path), tipo: s(r.tipo), medico: s(r.medico) }));
      }, [] as DocFicha[])
    : null;

  const notas = puede.notas && evOk
    ? await si('notas_evolucion', async () => (await sel<Record<string, unknown>>(
        `SELECT n.id, n.codigo, ${F('n.fecha_nota')} AS fecha, n.estado, n.evaluacion_id, e.codigo AS eval_codigo FROM notas_evolucion n JOIN evaluaciones_medicas e ON e.id = n.evaluacion_id
          WHERE n.paciente_id = :id AND n.deleted_at IS NULL ORDER BY n.fecha_nota DESC LIMIT 30`, { id }))
        .map((r): NotaFicha => ({ id: Number(r.id), codigo: String(r.codigo ?? ''), fecha: s(r.fecha), estado: String(r.estado ?? ''), evaluacionId: Number(r.evaluacion_id), evalCodigo: s(r.eval_codigo) })), [] as NotaFicha[])
    : null;

  return { proxima: proxima ? cita(proxima) : null, citas, evals, ultimaEval, vitales, certs, recetas, inds, estudios, facturas, saldo, docs, notas };
}
