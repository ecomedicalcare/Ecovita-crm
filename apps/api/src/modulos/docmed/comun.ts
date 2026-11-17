import type { AccessClaims, PermisoPedido } from '@ecovita/shared';
import { tienePermiso } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { cfgNum } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/** Piezas comunes de Recetas y Órdenes: permisos, bitácora, filtros y el SQL del médico. */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const exigir = (ok: boolean, msg = 'No tienes permiso para esta acción.') => { if (!ok) throw new HttpError(403, msg, 'sin_permiso'); };
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'indicaciones', desc, p, { referencia: ref });
export const vigDefecto = () => cfgNum('indicacion_vigencia_dias', 30, 1, 365);

/** Nombre del médico (ficha de Médicos o, en documentos viejos, el usuario) y su sexo para «Dr./Dra.». */
export const JOIN_MED = `LEFT JOIN clinico.medicos med ON med.id = i.medico_ref_id LEFT JOIN seguridad.usuarios au ON au.id = i.medico_usuario_id`;
export const SQL_MED = `coalesce(nullif(trim(coalesce(med.nombre,'') || ' ' || coalesce(med.apellido,'')), ''), au.nombre, '—') AS medico, coalesce(med.sexo, 'M') AS msexo`;
export const titulo = (sexo: unknown) => (sexo === 'F' ? 'Dra.' : 'Dr.');
export const EDAD = (col: string) => `CASE WHEN ${col} IS NULL THEN NULL ELSE date_part('year', age(${col}))::int END`;
export const VENCE = (dias: number) => `coalesce(i.fecha_vencimiento, i.fecha_emision + coalesce(nullif(i.dias_vigencia, 0), ${Math.round(dias)}))`;
