import type { AccessClaims, ClasifEval, PermisoPedido } from '@ecovita/shared';
import { DIAS_POR_VENCER_EVAL, tienePermiso } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/** Piezas comunes de Evaluación médica. */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const exigir = (ok: boolean, msg = 'No tienes permiso para esta acción.') => { if (!ok) throw new HttpError(403, msg, 'sin_permiso'); };
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'evaluacion_medica', desc, p, { referencia: ref });
export const POR_V = DIAS_POR_VENCER_EVAL;
export const s = (v: unknown) => (v == null ? '' : String(v));
/** Marca del último guardado de una evaluación (para saber si otra persona la guardó mientras se editaba). */
export const VERSION = `coalesce(to_char(e.actualizado_en AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISSUS'), '')`;
export const nOrNull = (v: unknown) => (v == null || v === '' ? null : Number(v));
/** Igual que sistema.sin_tildes: minúsculas y sin tildes (para comparar con LIKE). */
export const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const fecha = (f: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(s(f)) && !Number.isNaN(Date.parse(s(f))) ? s(f) : '');

/** Días que faltan hasta el vencimiento (solo finalizadas). */
export const DIAS_REST = `CASE WHEN e.estado = 'finalizado' AND e.fecha_vencimiento IS NOT NULL THEN (e.fecha_vencimiento - current_date) END`;
/** Campos clínicos que solo se leen para clasificar (no salen al navegador). */
export const CLINICOS = `e.ant_hipertension, e.ant_diabetes, e.ant_cardiaca, e.ant_respiratoria, e.ant_renal, e.ant_hepatica, e.ant_infecciosas,
  e.sv_presion_sistolica, e.sv_presion_diastolica, e.sv_imc, e.medicamentos_actuales`;
const ENFERMEDADES = ['ant_hipertension', 'ant_diabetes', 'ant_cardiaca', 'ant_respiratoria', 'ant_renal', 'ant_hepatica', 'ant_infecciosas'];
const SIN_MED = ['ninguno', 'ningún', 'no', 'negado', 'n/a', 'na', 'ninguna'];

/** so_clasificarEvaluacion: referido > sano > tratado > enfermo sin tratamiento. */
export function clasificar(r: Record<string, unknown>): ClasifEval {
  const ant = ENFERMEDADES.some((k) => r[k] === true || Number(r[k]) === 1);
  const sis = Number(r.sv_presion_sistolica) || 0, dia = Number(r.sv_presion_diastolica) || 0, imc = Number(r.sv_imc) || 0;
  if (sis >= 160 || dia >= 100 || imc >= 35) return 'referido';
  if (!ant) return 'sano';
  const m = s(r.medicamentos_actuales).trim().toLowerCase();
  return m && !SIN_MED.includes(m) ? 'tratado' : 'enfermo_sin_tratamiento';
}

export const DESDE = `FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id`;

/**
 * WHERE del listado (buildWhere del CRM, mismos parámetros). Corrige del CRM: la búsqueda va con parámetros (no se arma
 * el SQL con el texto) y la pestaña «Por vencer»/«Vencidas» solo cuenta finalizadas.
 */
export function filtros(f: Record<string, string | null>) {
  const w = ['e.deleted_at IS NULL'], p: Record<string, unknown> = {};
  const q = s(f.q).trim();
  if (q) {
    // Sin tildes ni mayúsculas, como el LIKE del CRM («maria» encuentra «María»)
    w.push(`(sistema.sin_tildes(p.nombre || ' ' || coalesce(p.apellido,'')) LIKE :q OR sistema.sin_tildes(coalesce(p.apellido,'') || ' ' || p.nombre) LIKE :q
      OR p.cedula ILIKE :qd OR p.pasaporte ILIKE :qd OR e.codigo ILIKE :qd)`);
    p.q = `%${sinTildes(q)}%`; p.qd = `%${q}%`;
  }
  if (['solicitada', 'borrador', 'finalizado', 'anulado'].includes(s(f.estado))) { w.push('e.estado = :estado'); p.estado = f.estado; }
  if (fecha(f.desde)) { w.push('e.creado_en::date >= :desde'); p.desde = f.desde; }
  if (fecha(f.hasta)) { w.push('e.creado_en::date <= :hasta'); p.hasta = f.hasta; }
  if (Number(f.medico) > 0) { w.push('e.medico_firma_id = :med'); p.med = Number(f.medico); }
  if (Number(f.empresa) > 0) { w.push('e.empresa_id = :emp'); p.emp = Number(f.empresa); }
  // empresas-4: las evaluaciones de una jornada (certificados en lote, envío a la empresa)
  if (Number(f.jornada) > 0) { w.push('EXISTS (SELECT 1 FROM ocupacional.jornada_empleados je WHERE je.evaluacion_id = e.id AND je.jornada_id = :jor)'); p.jor = Number(f.jornada); }
  if (Number(f.paciente) > 0) { w.push('e.paciente_id = :pac'); p.pac = Number(f.paciente); }
  const NOTA = `EXISTS (SELECT 1 FROM clinico.notas_evolucion n WHERE n.evaluacion_id = e.id AND n.deleted_at IS NULL)`;
  const CONS = `EXISTS (SELECT 1 FROM documentos.medico_legales ld WHERE ld.evaluacion_id = e.id AND ld.deleted_at IS NULL)`;
  if (f.evolucion === 'si') w.push(NOTA); else if (f.evolucion === 'no') w.push(`NOT ${NOTA}`);
  if (f.consentimiento === 'si') w.push(CONS); else if (f.consentimiento === 'no') w.push(`NOT ${CONS}`);
  const v = s(f.vigencia);
  if (v === 'vigente') w.push(`e.estado = 'finalizado' AND e.fecha_vencimiento > current_date + ${POR_V}`);
  else if (v === 'por_vencer') w.push(`e.estado = 'finalizado' AND e.fecha_vencimiento BETWEEN current_date AND current_date + ${POR_V}`);
  else if (v === 'vencida') w.push(`e.estado = 'finalizado' AND e.fecha_vencimiento < current_date`);
  return { where: w.join(' AND '), p };
}

/** Pestaña → filtros que agrega (TAB de evaluacion_medica.js). */
export const TAB: Record<string, Record<string, string>> = {
  todas: {}, solicitada: { estado: 'solicitada' }, borrador: { estado: 'borrador' }, finalizado: { estado: 'finalizado' },
  por_vencer: { vigencia: 'por_vencer' }, vencida: { vigencia: 'vencida' }, anulado: { estado: 'anulado' },
};
/** Filtros de la URL + los de la pestaña elegida. */
export function conTab(f: Record<string, string | null>) {
  const t = TAB[s(f.tab)] ?? {};
  return { ...f, estado: t.estado ?? f.estado ?? '', vigencia: t.vigencia ?? f.vigencia ?? '' };
}
