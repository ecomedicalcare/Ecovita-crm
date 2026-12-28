import { esSuperAdmin, tienePermiso, type AccessClaims, type MedicoHc, type OpcionesHc, type PermisoPedido } from '@ecovita/shared';
import type { Contexto } from '@/lib/auth/guard';
import { HttpError } from '@/lib/http';
import { num, sel, uno, type Cliente } from '@/lib/pg';
import { cacheCorta } from '../../lib/cacheCorta';
import { cfg, cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Piezas comunes de Historia clínica: quién está conectado y qué médico firma por él, reglas de
 * acceso (autor, notas privadas, borradores), opciones de Configuraciones › Historia clínica y numeración del expediente.
 */
export interface Quien { uid: number; claims: AccessClaims; med: MedicoHc | null }
export const puede = (q: Pick<Quien, 'claims'>, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const esAdmin = (q: Pick<Quien, 'claims'>) => esSuperAdmin(q.claims.rol);
export function exigir(ok: boolean, msg = 'No tienes permiso para esta acción.') {
  if (!ok) throw new HttpError(403, msg, 'sin_permiso');
}
/** Marca del último guardado de una consulta: dice si otra pestaña u otro equipo la guardó mientras se escribía. Recién abierta y sin guardar es «0». */
export const VERSION_CONSULTA = `coalesce(to_char(actualizado_en AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISSUS'), '0')`;
export const falla = (msg: string, status = 400, extra: Record<string, unknown> = {}) => ({ ok: false as const, error: msg, msg, status, ...extra });

const MED = `SELECT m.id, m.nombre, m.apellido, e.nombre AS especialidad FROM clinico.medicos m LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id`;
/** Médico vinculado al usuario conectado (null si no es médico). */
export const medicoDe = async (uid: number) =>
  (await uno<MedicoHc & Record<string, unknown>>(`${MED} WHERE m.usuario_id = :uid AND m.activo AND m.deleted_at IS NULL ORDER BY m.id LIMIT 1`, { uid })) ?? null;
export const medicoPorId = async (id: number) => (id > 0 ? ((await uno<MedicoHc & Record<string, unknown>>(`${MED} WHERE m.id = :id`, { id })) ?? null) : null);
/** LAT-011 (cap-2): la lista de médicos es la misma para todos y una pantalla de Historia la pedía varias veces: 60 s en memoria. */
export const medicosActivos = () => cacheCorta('historia:medicos', 60_000, () => sel<MedicoHc & Record<string, unknown>>(`${MED} WHERE m.activo AND m.deleted_at IS NULL ORDER BY m.nombre, m.apellido`));
export const nombreMed = (m: { nombre?: unknown; apellido?: unknown } | null) => (m ? `${String(m.nombre ?? '')} ${String(m.apellido ?? '')}`.trim() : '');

export async function quien(ctx: Contexto): Promise<Quien> {
  return { uid: ctx.usuarioId, claims: ctx.claims, med: await medicoDe(ctx.usuarioId) };
}
export async function nombreUsuario(uid: number) {
  return (await uno<{ n: string }>('SELECT nombre AS n FROM seguridad.usuarios WHERE id = :uid', { uid }))?.n || 'Usuario';
}

/** ¿Lo escribió (o lo firma) el usuario conectado? */
export const esAutor = (c: { creado_por?: unknown; medico_id?: unknown }, q: Quien) =>
  (!!c.creado_por && Number(c.creado_por) === q.uid) || (!!q.med && !!c.medico_id && Number(c.medico_id) === q.med.id);
export const vePrivadas = (c: { creado_por?: unknown; medico_id?: unknown }, q: Quien) => esAdmin(q) || esAutor(c, q);
/** Editar: solo borradores, del autor (o el superadmin). */
export const puedeEditarConsulta = (c: { estado?: unknown; creado_por?: unknown; medico_id?: unknown }, q: Quien) =>
  (c.estado ?? 'cerrada') === 'borrador' && (esAdmin(q) || esAutor(c, q));
export const puedeConsultar = (q: Quien) => puede(q, 'puede_crear_historia_clinica') || puede(q, 'puede_editar_historia_clinica');

/** Bitácora (módulo historia_clinica, como hc_log). */
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'historia_clinica', desc, p, { referencia: ref });

export async function tiposSangre(): Promise<string[]> {
  const v = await cfg('hc_tipos_sangre_custom', null);
  let l = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  if (Array.isArray(v)) l = v.map(String);
  else if (typeof v === 'string' && v.trim()) l = v.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
  return [...l.filter((x) => x.toLowerCase() !== 'desconocido'), 'Desconocido'];
}

export async function opciones(q: Quien, hoy: string): Promise<OpcionesHc> {
  return {
    medico: q.med ? { id: q.med.id, nombre: nombreMed(q.med) } : null,
    medicos: (await medicosActivos()).map((m) => ({ id: Number(m.id), nombre: m.nombre, apellido: m.apellido, especialidad: m.especialidad })),
    sangre: await tiposSangre(), formatoExpediente: await formatoExpediente(),
    opc: {
      autosave_seg: await cfgNum('hc_autosave_seg', 45, 15, 300), peso_unidad: (await cfgTexto('hc_peso_unidad', 'kg')) === 'lb' ? 'lb' : 'kg',
      alerta_alergias: await cfgBool('hc_alerta_alergias', true), notas_privadas: await cfgBool('hc_notas_privadas', true),
      requiere_dx: await cfgBool('hc_cerrar_requiere_diagnostico', true),
    },
    perm: {
      crear: puede(q, 'puede_crear_historia_clinica'), editar: puede(q, 'puede_editar_historia_clinica'), consultar: puedeConsultar(q), admin: esAdmin(q),
      pacientes: puede(q, 'puede_ver_pacientes'), agenda: puede(q, 'puede_ver_citas'), agendar: puede(q, 'puede_crear_citas'), indicar: puede(q, 'puede_crear_indicaciones'),
    },
    hoy,
  };
}

/* ── Numeración del expediente (hc_expediente_formato: {YYYY} {YY} {MM} {NNNNN}) ── */
export async function formatoExpediente(): Promise<string> {
  let f = (await cfgTexto('hc_expediente_formato', 'HC-{YYYY}-{NNNNN}')).trim().replace(/[^A-Za-z0-9\-_/.{}]/g, '');
  if (!/\{N{3,8}\}/.test(f)) f = `${f !== '' ? f.replace(/-+$/, '') + '-' : 'HC-{YYYY}-'}{NNNNN}`;
  const [p, s, pad] = partes(f);
  return p.length + pad + s.length <= 20 ? f : 'HC-{YYYY}-{NNNNN}';
}
function partes(f: string, d = new Date()): [string, string, number] {
  const rd = new Date(d.getTime() - 4 * 3600_000);
  const y = String(rd.getUTCFullYear());
  const t = f.replace('{YYYY}', y).replace('{YY}', y.slice(2)).replace('{MM}', String(rd.getUTCMonth() + 1).padStart(2, '0'));
  const m = /\{(N{3,8})\}/.exec(t)!;
  return [t.slice(0, m.index), t.slice(m.index + m[0].length), m[1]!.length];
}
/** Siguiente número libre (se llama dentro de una transacción con candado). */
export async function siguienteExpediente(c: Cliente): Promise<string> {
  const [pref, suf, pad] = partes(await formatoExpediente());
  const inicio = await cfgNum('hc_numero_inicio', 1, 1, 99_999_999);
  const ult = (await sel<{ n: string }>(
    `SELECT numero_expediente AS n FROM clinico.historias_clinicas WHERE numero_expediente LIKE :like ORDER BY char_length(numero_expediente) DESC, numero_expediente DESC LIMIT 1`,
    { like: `${pref.replace(/[%_\\]/g, '\\$&')}%${suf.replace(/[%_\\]/g, '\\$&')}` }, c))[0]?.n ?? '';
  const medio = ult ? ult.slice(pref.length, ult.length - suf.length) : '';
  let n = /^\d+$/.test(medio) ? Math.max(Number(medio) + 1, inicio) : inicio;
  for (let i = 0; i < 500; i++, n++) {
    const numero = `${pref}${String(n).padStart(pad, '0')}${suf}`;
    if (!(await num('SELECT count(*) FROM clinico.historias_clinicas WHERE numero_expediente = :n', { n: numero }, c))) return numero;
  }
  return `${pref}${String(n).padStart(pad, '0')}${suf}`;
}
