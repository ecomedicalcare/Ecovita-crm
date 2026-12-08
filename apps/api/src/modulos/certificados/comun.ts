import type { AccessClaims, PermisoPedido } from '@ecovita/shared';
import { tienePermiso } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/** Piezas comunes de Certificados médicos (certificados.php / certificados-actions.php). */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const exigir = (ok: boolean, msg = 'No tienes permiso para realizar esta acción.') => { if (!ok) throw new HttpError(403, msg, 'sin_permiso'); };
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'certificados_medicos', desc, p, { referencia: ref });
export const TIPOS = ['escolar', 'academico', 'laboral', 'viaje', 'aptitud_fisica', 'buena_salud'] as const;
export const DIAS_POR_VENCER = 15;
/** Código de idioma del certificado: 'es', 'en' o uno creado en Plantillas → Idiomas (fr, pt, pt-br…). Lo desconocido es 'es'. */
export const idioma = (v: unknown) => { const c = String(v ?? '').trim().toLowerCase(); return /^[a-z]{2,3}(-[a-z]{2})?$/.test(c) ? c : 'es'; };

/** Estado efectivo: activo / por_vencer (≤ 15 días) / vencido / anulado, como certEstadoEfectivo(). */
export const EFECTIVO = `CASE WHEN c.estado = 'anulado' THEN 'anulado'
  WHEN c.estado = 'vencido' OR (c.estado = 'activo' AND c.fecha_vencimiento < current_date) THEN 'vencido'
  WHEN c.estado = 'activo' AND c.fecha_vencimiento <= current_date + ${DIAS_POR_VENCER} THEN 'por_vencer' ELSE coalesce(c.estado, 'activo') END`;
/** Médico: ficha de Médicos (medico_ref_id) o, en certificados viejos, el usuario que lo emitió. */
export const JOIN_MED = `LEFT JOIN clinico.medicos med ON med.id = c.medico_ref_id LEFT JOIN seguridad.usuarios au ON au.id = c.medico_usuario_id`;
export const SQL_MED = `coalesce(nullif(trim(coalesce(med.nombre,'') || ' ' || coalesce(med.apellido,'')), ''), au.nombre, '—') AS medico, coalesce(med.sexo, 'M') AS msexo`;
export const titulo = (sexo: unknown) => (sexo === 'F' ? 'Dra.' : 'Dr.');
export const EDAD = (col: string) => `CASE WHEN ${col} IS NULL THEN NULL ELSE date_part('year', age(${col}))::int END`;
export const fmtCedula = (v: unknown) => { const s = String(v ?? ''), d = s.replace(/\D/g, ''); return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}` : s; };
export const fecha = (f: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(f ?? '')) && !Number.isNaN(Date.parse(String(f))) ? String(f) : '');
/** Días que faltan (ceil) hasta el vencimiento. */
export const DIAS_REST = `CASE WHEN c.fecha_vencimiento IS NULL THEN NULL ELSE (c.fecha_vencimiento - current_date) END`;

/** WHERE del listado (mismos parámetros de URL que el CRM). `conEstado=false` cuenta las pestañas. */
export function filtros(f: Record<string, string | null>, conEstado: boolean) {
  const w = ['c.deleted_at IS NULL', 'p.deleted_at IS NULL'], p: Record<string, unknown> = {};
  const q = (f.q ?? '').trim();
  if (q) { w.push(`(p.nombre ILIKE :q OR p.apellido ILIKE :q OR p.nombre || ' ' || coalesce(p.apellido,'') ILIKE :q OR p.cedula ILIKE :q OR c.numero_certificado ILIKE :q)`); p.q = `%${q}%`; }
  if (TIPOS.includes(f.tipo as (typeof TIPOS)[number])) { w.push('c.tipo_certificado = :tipo'); p.tipo = f.tipo; }
  const e = f.estado ?? '';
  if (conEstado) {
    if (e === 'vencido') w.push(`(c.estado = 'vencido' OR (c.estado = 'activo' AND c.fecha_vencimiento < current_date))`);
    else if (e === 'por_vencer') w.push(`c.estado = 'activo' AND c.fecha_vencimiento BETWEEN current_date AND current_date + ${DIAS_POR_VENCER}`);
    else if (e === 'activo') w.push(`c.estado = 'activo' AND (c.fecha_vencimiento IS NULL OR c.fecha_vencimiento >= current_date)`);
    else if (e === 'anulado') w.push(`c.estado = 'anulado'`);
    else if (e === 'borrador') w.push(`c.estado = 'borrador'`);
  }
  if (fecha(f.fecha)) { w.push('c.fecha_emision::date = :fecha'); p.fecha = f.fecha; }
  if (Number(f.medico) > 0) { w.push('(c.medico_ref_id = :med OR c.medico_usuario_id = :med)'); p.med = Number(f.medico); }
  if (Number(f.paciente) > 0) { w.push('c.paciente_id = :pac'); p.pac = Number(f.paciente); }
  if (Number(f.empresa) > 0) { w.push('c.empresa_id = :emp'); p.emp = Number(f.empresa); }
  if (f.apostilla === 'pedida') w.push('c.apostillar');
  else if (f.apostilla === 'pendiente') w.push(`c.apostillar AND c.apostilla_ruta IS NULL AND c.estado <> 'anulado'`);
  else if (f.apostilla === 'apostillado') w.push('c.apostilla_ruta IS NOT NULL');
  if (fecha(f.desde)) { w.push('c.fecha_emision::date >= :desde'); p.desde = f.desde; }
  if (fecha(f.hasta)) { w.push('c.fecha_emision::date <= :hasta'); p.hasta = f.hasta; }
  return { where: w.join(' AND '), p };
}
export const DESDE = `FROM documentos.certificados c JOIN clinico.pacientes p ON p.id = c.paciente_id`;
