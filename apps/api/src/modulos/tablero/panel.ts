import { PERFILES_DASH, esPerfilDash, perfilDeRol, sanearMiPanel, type MiPanelDash, type PanelUsuarioDash, type PerfilDash } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { permisosDe } from '../usuarios/permisos';

/**
 * Panel principal de cada usuario (dash-4/5 · seguridad.usuario_panel, migración 078):
 * - `vistaDe`: el perfil que Gestionar usuario le fijó, o null (automático por su rol);
 * - Gestionar usuario › «Panel principal» lee y guarda la vista y si puede personalizar, y «Restablecer su panel».
 * Cada cambio en el panel de otra persona queda en la bitácora.
 */
export async function filaPanel(uid: number) {
  return uno<{ vista: string | null; personalizar: boolean; tarjetas: unknown }>(
    'SELECT vista, personalizar, tarjetas FROM seguridad.usuario_panel WHERE usuario_id = :u', { u: uid }).catch(() => null);
}

export async function vistaDe(uid: number): Promise<PerfilDash | null> {
  const f = await filaPanel(uid);
  return f && esPerfilDash(f.vista) ? f.vista : null;
}

/** El perfil que le toca: el que le fijaron o, si no, el de su rol. */
export const perfilPropio = async (uid: number, rol: string): Promise<PerfilDash> => (await vistaDe(uid)) ?? perfilDeRol(rol);

export async function leerPanelDe(id: number): Promise<PanelUsuarioDash> {
  const u = await uno<{ rol: string }>('SELECT rol FROM seguridad.usuarios WHERE id = :id AND deleted_at IS NULL', { id });
  const f = await filaPanel(id), v = await permisosDe(id).catch(() => ({} as Record<string, number>));
  return {
    rol: u?.rol ?? '', automatica: perfilDeRol(u?.rol), vista: f && esPerfilDash(f.vista) ? f.vista : null,
    personalizar: f?.personalizar ?? true, permisos: Object.entries(v).filter(([, x]) => Number(x) === 1).map(([k]) => k),
  };
}

export async function guardarPanelDe(actor: number, id: number, i: { vista?: unknown; personalizar?: unknown; restablecer?: unknown }, p: Peticion) {
  const vista = esPerfilDash(i.vista) ? i.vista : null, personalizar = i.personalizar !== false;
  if (i.restablecer === true) {
    await ej(`UPDATE seguridad.usuario_panel SET tarjetas = '{}'::jsonb, actualizado_por = :a, actualizado_en = now() WHERE usuario_id = :u`, { u: id, a: actor });
    await registrarLog(actor, 'dashboard_restablecer', 'usuarios', `Restableció el panel principal del usuario #${id}`, p, { referencia: id });
    return leerPanelDe(id);
  }
  const antes = await filaPanel(id);
  await ej(`INSERT INTO seguridad.usuario_panel (usuario_id, vista, personalizar, actualizado_por) VALUES (:u, :v, :pe, :a)
    ON CONFLICT (usuario_id) DO UPDATE SET vista = EXCLUDED.vista, personalizar = EXCLUDED.personalizar, actualizado_por = EXCLUDED.actualizado_por, actualizado_en = now()`,
  { u: id, v: vista, pe: personalizar, a: actor });
  await registrarLog(actor, 'dashboard_vista', 'usuarios', `Cambió el panel principal del usuario #${id}: vista ${vista ? PERFILES_DASH[vista].nombre : 'automática según su rol'}, ${personalizar ? 'puede' : 'no puede'} personalizar`, p,
    { referencia: id, antes: antes ? { vista: antes.vista, personalizar: antes.personalizar } : null, nuevos: { vista, personalizar } });
  return leerPanelDe(id);
}

/** «Mi panel» del usuario (dash-6): lo puede cambiar con su permiso y si Gestionar usuario no se lo quitó. */
export async function miPanel(uid: number, permiso: boolean): Promise<MiPanelDash & { puede: boolean }> {
  const f = await filaPanel(uid);
  return { ...sanearMiPanel(f?.tarjetas), puede: permiso && (f?.personalizar ?? true) };
}
export async function guardarMiPanel(uid: number, permiso: boolean, entrada: unknown) {
  const actual = await miPanel(uid, permiso);
  if (!actual.puede) return { ok: false as const, error: 'No puedes personalizar tu panel. Pídele ese permiso a tu administrador.' };
  const t = sanearMiPanel(entrada);
  await ej(`INSERT INTO seguridad.usuario_panel (usuario_id, tarjetas, actualizado_por) VALUES (:u, :t::jsonb, :u)
    ON CONFLICT (usuario_id) DO UPDATE SET tarjetas = EXCLUDED.tarjetas, actualizado_por = EXCLUDED.actualizado_por, actualizado_en = now()`, { u: uid, t: JSON.stringify(t) });
  return { ok: true as const, mi_panel: { ...t, puede: true } };
}
