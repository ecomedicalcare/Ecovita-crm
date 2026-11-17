import type { AccessClaims, PermisoPedido } from '@ecovita/shared';
import { tienePermiso } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/** Piezas comunes de Documentos médico-legales (documentos_legales_actions.php + includes/documentos_legales_helpers.php). */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const exigir = (ok: boolean, msg = 'No tienes permiso para esta acción. Pídeselo al superadmin.') => { if (!ok) throw new HttpError(403, msg, 'sin_permiso'); };
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'documentos_legales', desc, p, { referencia: ref });
export type R = Record<string, unknown>;
export const s = (v: unknown) => (v == null ? '' : String(v));
export const n = (v: unknown) => (v == null || v === '' ? null : Number(v));
/** Texto limpio de una línea (sin etiquetas ni espacios de más), recortado. */
export const limpio = (v: unknown, max: number) => s(v).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Documentos nacidos en Ecognia: su número es 1 000 000 + id (los migrados conservan el del CRM). */
export const OFFSET = 1_000_000;
export const numDoc = (d: R) => (d.legacy_id != null ? Number(d.legacy_id) : OFFSET + Number(d.id));
/** DL-AAAA-NNNNNN (año de la firma). */
export const codigoDoc = (num: number, fecha: unknown) => `DL-${/^\d{4}/.test(s(fecha)) ? s(fecha).slice(0, 4) : new Date().getFullYear()}-${String(num).padStart(6, '0')}`;
/** Número a partir del código DL-2026-000123 (o 0). */
export const numDesdeCodigo = (c: string) => { const m = /^\s*DL-?\d{4}-?(\d{1,9})\s*$/i.exec(c); return m ? Number(m[1]) : 0; };
/** WHERE que encuentra un documento por su número (migrado → legacy_id; de Ecognia → id + 1 000 000). */
export const porNumero = (num: number) => (num >= OFFSET ? { w: 'd.id = :nid AND d.legacy_id IS NULL', p: { nid: num - OFFSET } } : { w: 'd.legacy_id = :nid', p: { nid: num } });

/** Estado efectivo: un firmado con revocado_at es «revocado». */
export const ESTADO = `(CASE WHEN d.estado = 'firmado' AND d.revocado_at IS NOT NULL THEN 'revocado' ELSE d.estado END)`;
/** Fecha de firma tal como la guardaba MySQL (hora de Santo Domingo): entra en la huella. */
export const FECHA_TXT = (col = 'd.fecha_firma') => `to_char(${col} AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS')`;
export const EDAD_FIRMA = `CASE WHEN p.fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(coalesce((d.fecha_firma AT TIME ZONE 'America/Santo_Domingo')::date, current_date), p.fecha_nacimiento))::int END`;
export const JOINS = `FROM documentos.medico_legales d
  JOIN clinico.pacientes p ON p.id = d.paciente_id
  JOIN documentos.medico_legal_plantillas t ON t.id = d.template_id
  LEFT JOIN clinico.medicos m ON m.id = d.medico_id`;
export const titulo = (sexo: unknown) => (sexo === 'F' ? 'Dra.' : 'Dr.');
