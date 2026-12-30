import { guardarSuscripcionesSchema, normalizarSuscripciones, perfilAvisoSchema, temaAviso, type SuscripcionAviso } from '@ecovita/shared';
import { ej, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { accesoDe, err, log, temasDe, type Quien } from './comun';

/**
 * Escrituras de Avisos. Nadie se suscribe a un tema que su permiso no da: lo pedido se cruza con sus permisos vivos y lo
 * demás se descarta. Cada cambio va a la bitácora (módulo «avisos»).
 */
const primerError = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? 'Datos no válidos.';

async function reemplazar(uid: number, subs: SuscripcionAviso[], perfilId: number | null, c: Cliente) {
  await ej('DELETE FROM sistema.avisos_suscripciones WHERE usuario_id = :uid', { uid }, c);
  for (const s of subs) {
    await ej(`INSERT INTO sistema.avisos_suscripciones (usuario_id, tema, canal, frecuencia, activo, perfil_id) VALUES (:uid, :t, :k, :f, :a, :p)
      ON CONFLICT (usuario_id, tema, canal) DO UPDATE SET frecuencia = excluded.frecuencia, activo = excluded.activo, perfil_id = excluded.perfil_id, actualizado_en = now()`,
    { uid, t: s.tema, k: s.canal, f: s.frecuencia, a: s.activo, p: perfilId }, c);
  }
}

/** Perfil › Avisos: la persona afina los suyos (deja de estar «según el perfil»). */
export async function guardarMios(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const r = guardarSuscripcionesSchema.safeParse(i);
  if (!r.success) throw err(primerError(r.error));
  const subs = normalizarSuscripciones(r.data.suscripciones, temasDe(q.claims.rol, q.claims.permisos));
  await tx((c) => reemplazar(q.uid, subs, null, c));
  await log(q, 'avisos_mios', `Cambió sus avisos al celular (${subs.filter((s) => s.activo).length} activos)`, p);
  return { ok: true, suscripciones: subs };
}

export async function guardarPerfil(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const r = perfilAvisoSchema.safeParse(i);
  if (!r.success) throw err(primerError(r.error));
  const { id, nombre, suscripciones } = r.data;
  const json = JSON.stringify(suscripciones);
  try {
    const f = id
      ? await uno<{ id: number }>(`UPDATE sistema.avisos_perfiles SET nombre = :n, suscripciones = :s::jsonb, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL RETURNING id::int AS id`, { id, n: nombre, s: json })
      : await uno<{ id: number }>(`INSERT INTO sistema.avisos_perfiles (nombre, suscripciones, creado_por) VALUES (:n, :s::jsonb, :uid) RETURNING id::int AS id`, { n: nombre, s: json, uid: q.uid });
    if (!f) throw err('Ese perfil ya no existe.', 404, 'no_existe');
    await log(q, id ? 'avisos_perfil_editar' : 'avisos_perfil_crear', `Perfil de avisos «${nombre}»`, p, f.id);
    return { ok: true, id: f.id };
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw err(`Ya hay un perfil llamado «${nombre}».`, 409, 'nombre');
    throw e;
  }
}

export async function eliminarPerfil(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const id = Number(i.id) || 0;
  const f = await tx(async (c) => {
    const x = await uno<{ nombre: string }>('UPDATE sistema.avisos_perfiles SET deleted_at = now() WHERE id = :id AND deleted_at IS NULL RETURNING nombre', { id }, c);
    // Quien lo tenía conserva sus avisos, ahora como propios
    if (x) await ej('UPDATE sistema.avisos_suscripciones SET perfil_id = NULL WHERE perfil_id = :id', { id }, c);
    return x;
  });
  if (!f) throw err('Ese perfil ya no existe.', 404, 'no_existe');
  await log(q, 'avisos_perfil_eliminar', `Eliminó el perfil de avisos «${f.nombre}»`, p, id);
  return { ok: true };
}

/**
 * Asigna un perfil a una persona: le quedan los temas del perfil que su permiso le da; lo demás se omite y se dice
 * cuáles, para que el superadministrador sepa qué permiso falta. `perfil_id` 0 = sin avisos.
 */
export async function asignarPerfil(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const usuario = Number(i.usuario_id) || 0, perfilId = Number(i.perfil_id) || 0;
  const acceso = await accesoDe(usuario);
  if (!acceso) throw err('Esa persona no existe o está inactiva.', 404, 'usuario');
  const perfil = perfilId ? await uno<{ nombre: string; suscripciones: SuscripcionAviso[] }>('SELECT nombre, suscripciones FROM sistema.avisos_perfiles WHERE id = :id AND deleted_at IS NULL', { id: perfilId }) : null;
  if (perfilId && !perfil) throw err('Ese perfil ya no existe.', 404, 'perfil');
  const pedidas = perfil?.suscripciones ?? [];
  const subs = normalizarSuscripciones(pedidas, temasDe(acceso.rol, acceso.permisos));
  const omitidos = [...new Set(pedidas.filter((s) => !subs.includes(s)).map((s) => temaAviso(s.tema)?.titulo ?? s.tema))];
  await tx((c) => reemplazar(usuario, subs, perfilId || null, c));
  await log(q, 'avisos_asignar', perfil ? `Asignó el perfil de avisos «${perfil.nombre}»` : 'Quitó los avisos al celular', p, usuario);
  return { ok: true, omitidos };
}
