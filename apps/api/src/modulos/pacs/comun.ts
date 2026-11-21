import type { AccessClaims, PermisoPedido } from '@ecovita/shared';
import { VIGENCIA_PACS_MESES0, tienePermiso } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * PACS · piezas comunes (pacs-actions.php): quién llama, permisos, errores, bitácora y configuración.
 * Cada sección del módulo vive en su subcarpeta (lista/, estudio/, imagenes/, informe/, plantillas/, envios/,
 * retencion/, ia/) y registra sus acciones en acciones.ts.
 */
export interface Quien { uid: number; claims: AccessClaims }
export type Entrada = Record<string, unknown>;
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const exigir = (ok: boolean, msg = 'No tienes permiso para realizar esta acción.') => { if (!ok) throw new HttpError(403, msg, 'sin_permiso'); };
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'pacs', desc, p, { referencia: ref });
export const s = (v: unknown) => (v == null ? '' : String(v));
export const nOrNull = (v: unknown) => (v == null || v === '' ? null : Number(v));
export const id = (v: unknown) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
export const fecha = (f: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(s(f)) && !Number.isNaN(Date.parse(s(f))) ? s(f) : '');
/** Igual que sistema.sin_tildes: minúsculas y sin tildes (para comparar con LIKE). */
export const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Texto limpio y recortado (los campos de texto libre del formulario). */
export const texto = (v: unknown, max: number) => s(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);

/** pacs_vigencia_meses (1–24, 6 por defecto): vigencia del informe firmado. Caché de 60 s. */
let vig: { n: number; hasta: number } | null = null;
export async function vigenciaMeses(): Promise<number> {
  if (vig && vig.hasta > Date.now()) return vig.n;
  const n = Math.trunc(Number(await cfgTexto('pacs_vigencia_meses', String(VIGENCIA_PACS_MESES0))));
  vig = { n: n >= 1 && n <= 24 ? n : VIGENCIA_PACS_MESES0, hasta: Date.now() + 60_000 };
  return vig.n;
}

/** Días de vigencia que le quedan al informe firmado (negativo = vencido), en SQL. Necesita el alias `pi`. */
export const diasVigSql = (meses: number) =>
  `CASE WHEN pi.estado_informe = 'final' AND pi.firmado_en IS NOT NULL THEN floor(extract(epoch FROM (pi.firmado_en + interval '${meses} months' - now())) / 86400)::int END`;
/** Edad en años, en SQL (alias `p`). */
export const EDAD = `CASE WHEN p.fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(p.fecha_nacimiento))::int END`;
/** Nombre completo del médico (alias dado). */
export const nombreMed = (a: string) => `nullif(trim(coalesce(${a}.nombre, '') || ' ' || coalesce(${a}.apellido, '')), '')`;
