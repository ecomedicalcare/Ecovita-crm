import type { CertFicha, CitaFicha, DatosFicha, DocFicha, EstudioFicha, EvalFicha, FacturaFicha, FichaPaciente, IndFicha, NotaFicha, RecetaFicha, UltimaEval, VitalFicha } from '@ecovita/shared';
import { sel, uno } from './filtros';
import type { PermisosFicha } from './ficha';

/**
 * Las listas de cada pestaña de la ficha, con las mismas consultas y límites que pacientes.php (modo ver), sobre
 * PostgreSQL (sin lo que está en la papelera); las citas se buscan por paciente_id y, para datos antiguos, por nombre.
 */
const F = (c: string) => `to_char(${c}, 'YYYY-MM-DD"T"HH24:MI:SS')`;
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const s = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));

type Listas = Omit<DatosFicha, 'paciente' | 'alergias' | 'ultimaConsulta' | 'tratamientos'>;

export async function listasFicha(p: FichaPaciente, puede: PermisosFicha): Promise<Listas> {
  const id = p.id;
  const nombre = `${p.nombre} ${p.apellido}`.trim();
  const citasCond = '(paciente_id = :id OR nombre = :nombre) AND deleted_at IS NULL';
  const cita = (r: Record<string, unknown>): CitaFicha => ({ id: Number(r.id), estudio: s(r.estudio), fecha: String(r.fecha), estado: String(r.estado ?? 'pendiente'), notas: s(r.notas) });

  const citas = (await sel<Record<string, unknown>>(`SELECT id, estudio, ${F('fecha')} AS fecha, estado, notas FROM agenda.citas WHERE ${citasCond} ORDER BY fecha DESC LIMIT 30`, { id, nombre })).map(cita);
  const proxima = await uno<Record<string, unknown>>(`SELECT id, estudio, ${F('fecha')} AS fecha, estado, NULL AS notas FROM agenda.citas WHERE ${citasCond} AND fecha > now() ORDER BY fecha ASC LIMIT 1`, { id, nombre });

  const evOk = true;
  const medico = (col: string) => `(SELECT nombre FROM seguridad.usuarios au WHERE au.id = ${col})`;
  const EV = "clinico.evaluaciones WHERE paciente_id = :id AND estado <> 'anulado' AND deleted_at IS NULL";
  const evals: EvalFicha[] = (await sel<Record<string, unknown>>(`SELECT id, codigo, estado, ${F('creado_en')} AS fecha, ${medico('medico_usuario_id')} AS medico FROM ${EV}
      ORDER BY creado_en DESC LIMIT 20`, { id }))
    .map((r) => ({ id: Number(r.id), codigo: String(r.codigo ?? ''), estado: String(r.estado ?? 'borrador'), fecha: String(r.fecha), medico: s(r.medico) }));
  const ue = await uno<Record<string, unknown>>(`SELECT ${F('creado_en')} AS fecha,
      CASE WHEN jsonb_typeof(diagnosticos) = 'array' THEN nullif(btrim(coalesce(diagnosticos->0->>'codigo', '') || ' ' || coalesce(diagnosticos->0->>'nombre', '')), '') END AS dx,
      sv_presion_sistolica AS sis, sv_presion_diastolica AS dia, sv_fc AS fc, sv_peso AS peso, sv_talla AS talla
      FROM ${EV} ORDER BY creado_en DESC LIMIT 1`, { id });
  const ultimaEval: UltimaEval | null = ue ? { fecha: String(ue.fecha), dx: s(ue.dx), sis: n(ue.sis), dia: n(ue.dia), fc: n(ue.fc), peso: n(ue.peso), talla: n(ue.talla) } : null;
  const vitales: VitalFicha[] = (await sel<Record<string, unknown>>(`SELECT to_char(creado_en, 'DD/MM/YY') AS f, sv_presion_sistolica AS sis, sv_presion_diastolica AS dia, sv_fc AS fc, sv_peso AS peso
      FROM ${EV} AND sv_presion_sistolica > 0 ORDER BY creado_en DESC LIMIT 8`, { id }))
    .reverse().map((r) => ({ f: String(r.f), sis: Number(r.sis), dia: Number(r.dia ?? 0), fc: n(r.fc), peso: n(r.peso) }));

  const certs = (await sel<Record<string, unknown>>(
    `SELECT cm.id, cm.numero_certificado, cm.tipo_certificado, cm.estado, ${F('cm.fecha_emision')} AS emision, ${F('cm.fecha_vencimiento')} AS vence, cm.qr_token, ${medico('cm.medico_usuario_id')} AS medico, cm.destino_pais,
       CASE WHEN cm.apostilla_ruta IS NOT NULL THEN 'listo' WHEN cm.apostillar THEN 'pendiente' END AS apostilla
       FROM documentos.certificados cm WHERE cm.paciente_id = :id AND cm.deleted_at IS NULL ORDER BY cm.fecha_emision DESC LIMIT 30`, { id }))
    .map((r): CertFicha => ({ id: Number(r.id), numero: String(r.numero_certificado ?? ''), tipo: String(r.tipo_certificado ?? ''), estado: String(r.estado ?? ''), emision: s(r.emision), vence: s(r.vence), qr: s(r.qr_token), medico: s(r.medico),
      destino: s(r.destino_pais), apostilla: (r.apostilla as 'pendiente' | 'listo' | null) ?? null }));

  const recetas = (await sel<Record<string, unknown>>(
    `SELECT id, numero_receta, estado, ${F('fecha_emision')} AS emision FROM documentos.recetas WHERE paciente_id = :id AND deleted_at IS NULL ORDER BY fecha_emision DESC LIMIT 30`, { id }))
    .map((r): RecetaFicha => ({ id: Number(r.id), numero: String(r.numero_receta ?? ''), estado: String(r.estado ?? ''), emision: s(r.emision) }));

  const inds = puede.indicaciones
    ? (await sel<Record<string, unknown>>(`SELECT im.id, im.numero_indicacion, im.estado, ${F('im.fecha_emision')} AS emision, im.veces_impresa, ${medico('im.medico_usuario_id')} AS medico, im.tipo
        FROM documentos.indicaciones im WHERE im.paciente_id = :id AND im.estado <> 'eliminada' AND im.deleted_at IS NULL ORDER BY im.fecha_emision DESC LIMIT 30`, { id }))
        .map((r): IndFicha => ({ id: Number(r.id), numero: String(r.numero_indicacion ?? ''), estado: String(r.estado ?? ''), emision: s(r.emision), impresa: Number(r.veces_impresa ?? 0), medico: s(r.medico), tipo: s(r.tipo) }))
    : null;

  const estudios = (await sel<Record<string, unknown>>(
    `SELECT pe.id, pe.numero_estudio, pe.tipo_estudio, pe.modalidad, pe.estado, pe.urgente, ${F('pe.fecha_solicitud')} AS solicitud,
            (SELECT pi.estado_informe FROM pacs.informes pi WHERE pi.estudio_id = pe.id LIMIT 1) AS informe,
            (SELECT m.nombre || ' ' || m.apellido FROM clinico.medicos m WHERE m.id = pe.medico_interpreta_id) AS interpreta
       FROM pacs.estudios pe WHERE pe.paciente_id = :id AND pe.deleted_at IS NULL ORDER BY pe.fecha_solicitud DESC LIMIT 50`, { id }))
    .map((r): EstudioFicha => ({ id: Number(r.id), numero: String(r.numero_estudio ?? ''), tipo: s(r.tipo_estudio), modalidad: s(r.modalidad), estado: String(r.estado ?? ''),
      urgente: !!r.urgente, solicitud: s(r.solicitud), informeFinal: r.informe === 'final', interpreta: s(r.interpreta) }));

  // fin-4c2: las facturas del paciente salen de Ventas (las del CRM no se migran); también las de su contacto enlazado
  const facturas = (await sel<Record<string, unknown>>(
    `SELECT d.id, d.numero, d.ncf, ${F('d.fecha::timestamptz')} AS emision, d.estado, d.total, d.pagado, (d.total - d.acreditado - d.pagado) AS saldo FROM ventas.documentos d
      WHERE d.tipo = 'factura' AND d.estado <> 'borrador' AND d.deleted_at IS NULL
        AND (d.paciente_id = :id OR d.contacto_id IN (SELECT c.id FROM finanzas.contactos c WHERE c.paciente_id = :id)) ORDER BY d.fecha DESC, d.id DESC LIMIT 50`, { id }))
    .map((r): FacturaFicha => ({ id: Number(r.id), numero: s(r.numero), ncf: s(r.ncf), emision: s(r.emision), estado: String(r.estado ?? ''), total: Number(r.total ?? 0), pagado: Number(r.pagado ?? 0), saldo: Number(r.saldo ?? 0) }));
  const saldo = facturas.filter((f) => ['emitida', 'parcial'].includes(f.estado)).reduce((a, f) => a + f.saldo, 0);

  const docs = puede.docs
    ? (await sel<Record<string, unknown>>(
        `SELECT d.id, d.estado, ${F('d.fecha_firma')} AS fecha, d.pdf_path, t.nombre AS tipo, (SELECT m.nombre || ' ' || m.apellido FROM clinico.medicos m WHERE m.id = d.medico_id) AS medico
           FROM documentos.medico_legales d JOIN documentos.medico_legal_plantillas t ON t.id = d.template_id
          WHERE d.paciente_id = :id AND d.deleted_at IS NULL ORDER BY d.fecha_firma DESC LIMIT 30`, { id }))
        .map((r): DocFicha => ({ id: Number(r.id), estado: String(r.estado ?? 'pendiente'), fecha: s(r.fecha), pdf: s(r.pdf_path), tipo: s(r.tipo), medico: s(r.medico) }))
    : null;

  const notas = puede.notas && evOk
    ? (await sel<Record<string, unknown>>(
        `SELECT n.id, n.codigo, ${F('n.fecha_nota')} AS fecha, n.estado, n.evaluacion_id, e.codigo AS eval_codigo FROM clinico.notas_evolucion n JOIN clinico.evaluaciones e ON e.id = n.evaluacion_id
          WHERE n.paciente_id = :id AND n.deleted_at IS NULL ORDER BY n.fecha_nota DESC LIMIT 30`, { id }))
        .map((r): NotaFicha => ({ id: Number(r.id), codigo: String(r.codigo ?? ''), fecha: s(r.fecha), estado: String(r.estado ?? ''), evaluacionId: Number(r.evaluacion_id), evalCodigo: s(r.eval_codigo) }))
    : null;

  return { proxima: proxima ? cita(proxima) : null, citas, evals, ultimaEval, vitales, certs, recetas, inds, estudios, facturas, saldo, docs, notas };
}
