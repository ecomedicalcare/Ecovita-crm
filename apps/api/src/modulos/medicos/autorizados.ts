import { esSuperAdmin, type AccessClaims, type AutorizadoMedico, type AutorizadosMedico } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { esMio, exigir, exigirVer, type Quien } from './acceso';

/**
 * Quién emite a nombre de un médico (Carlos, 1-ene-2027): recetas, certificados, evaluaciones, informes, notas y consultas
 * salen a su nombre solo si las emite esa persona, alguien a quien autorizó o el superadministrador. Los borradores los
 * prepara cualquiera con el permiso del módulo: la regla se aplica al emitir o firmar.
 * Autorizar es del propio médico o del superadministrador: «Editar médicos» no alcanza, porque se autorizaría a sí mismo.
 */
type Firma = { uid: number; claims: AccessClaims };

/** Condición SQL: médicos (alias `m`) a nombre de los que :uid puede emitir. */
const ES_FIRMABLE = `(m.activo AND (m.usuario_id = :uid OR EXISTS (SELECT 1 FROM clinico.medico_autorizados a WHERE a.medico_id = m.id AND a.usuario_id = :uid AND a.deleted_at IS NULL)))`;

/** Los médicos a nombre de los que puede emitir; null = todos (superadministrador). */
export async function firmables(q: Firma): Promise<Set<number> | null> {
  if (esSuperAdmin(q.claims.rol)) return null;
  return new Set((await sel<{ id: number }>(`SELECT m.id::int AS id FROM clinico.medicos m WHERE m.deleted_at IS NULL AND ${ES_FIRMABLE}`, { uid: q.uid })).map((x) => Number(x.id)));
}

/** Frena la emisión a nombre de un médico que no autorizó a esta persona. Sin médico no hay nada que revisar: cada módulo ya lo exige. */
export async function exigirFirma(q: Firma, medico: unknown): Promise<void> {
  const id = Number(medico) || 0;
  if (!id || esSuperAdmin(q.claims.rol)) return;
  const m = await uno<{ nombre: string; si: boolean; activo: boolean }>(`SELECT trim(concat_ws(' ', m.nombre, m.apellido)) AS nombre, ${ES_FIRMABLE} AS si, m.activo FROM clinico.medicos m WHERE m.id = :id`, { id, uid: q.uid });
  if (m?.si) return;
  if (m?.activo === false) throw new HttpError(403, `El perfil de ${m.nombre} está inactivo. Se activa en Médicos, en su ficha.`, 'firma_no_autorizada');
  throw new HttpError(403, `No tienes autorización para emitir a nombre de ${m?.nombre || 'este médico'}. Se da en Médicos, en su ficha, pestaña «Foto, firma y sello».`, 'firma_no_autorizada');
}

/** La ve quien ve al médico; la lista de personas solo llega a quien puede cambiarla. */
export async function autorizados(q: Quien, medico: number): Promise<AutorizadosMedico> {
  await exigirVer(q, medico);
  const cambiar = esSuperAdmin(q.claims.rol) || (await esMio(q, medico));
  const lista = await sel<AutorizadoMedico>(`SELECT a.usuario_id::int AS usuario_id, coalesce(nullif(u.nombre, ''), u.usuario) AS nombre, a.creado_en::date::text AS desde,
      coalesce(nullif(p.nombre, ''), p.usuario, '') AS por
    FROM clinico.medico_autorizados a JOIN seguridad.usuarios u ON u.id = a.usuario_id AND u.deleted_at IS NULL LEFT JOIN seguridad.usuarios p ON p.id = a.creado_por
    WHERE a.medico_id = :m AND a.deleted_at IS NULL ORDER BY nombre`, { m: medico });
  const personas = !cambiar ? [] : await sel<{ id: number; nombre: string }>(`SELECT u.id::int AS id, coalesce(nullif(u.nombre, ''), u.usuario) AS nombre FROM seguridad.usuarios u
    WHERE u.activo AND u.deleted_at IS NULL AND u.rol <> 'superadmin'
      AND NOT EXISTS (SELECT 1 FROM clinico.medicos m WHERE m.id = :m AND m.usuario_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM clinico.medico_autorizados a WHERE a.medico_id = :m AND a.usuario_id = u.id AND a.deleted_at IS NULL) ORDER BY nombre`, { m: medico });
  return { cambiar, autorizados: lista, personas };
}

const exigirCambiar = async (q: Quien, medico: number) =>
  exigir(esSuperAdmin(q.claims.rol) || (await esMio(q, medico)), 'Solo el propio médico o el superadministrador decide quién emite a su nombre.');

export async function autorizar(q: Quien, medico: number, usuario: number, p: Peticion) {
  await exigirCambiar(q, medico);
  if (!(await uno('SELECT 1 FROM clinico.medicos WHERE id = :m AND deleted_at IS NULL', { m: medico }))) throw new HttpError(404, 'Médico no encontrado.', 'no_encontrado');
  const u = await uno<{ nombre: string }>(`SELECT coalesce(nullif(nombre, ''), usuario) AS nombre FROM seguridad.usuarios WHERE id = :u AND activo AND deleted_at IS NULL`, { u: usuario });
  if (!u) throw new HttpError(422, 'Elige una persona con usuario activo.', 'usuario');
  const n = await ej(`INSERT INTO clinico.medico_autorizados (medico_id, usuario_id, creado_por) VALUES (:m, :u, :q) ON CONFLICT (medico_id, usuario_id) WHERE deleted_at IS NULL DO NOTHING`,
    { m: medico, u: usuario, q: q.uid });
  if (n) await registrarLog(q.uid, 'autorizar_firma', 'medicos', `Médico ID ${medico}: ${u.nombre} puede emitir a su nombre`, p, { referencia: medico });
  return { success: true as const, mensaje: `${u.nombre} ya puede emitir a nombre de este médico.` };
}

export async function desautorizar(q: Quien, medico: number, usuario: number, p: Peticion) {
  await exigirCambiar(q, medico);
  const n = await ej(`UPDATE clinico.medico_autorizados SET deleted_at = now(), deleted_by = :q WHERE medico_id = :m AND usuario_id = :u AND deleted_at IS NULL`, { m: medico, u: usuario, q: q.uid });
  if (!n) throw new HttpError(404, 'Esa persona ya no estaba autorizada.', 'no_encontrado');
  await registrarLog(q.uid, 'quitar_firma', 'medicos', `Médico ID ${medico}: el usuario ID ${usuario} ya no emite a su nombre`, p, { referencia: medico });
  return { success: true as const, mensaje: 'Autorización quitada.' };
}
