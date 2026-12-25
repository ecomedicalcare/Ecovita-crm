import { PERFILES_DASH, esPerfilDash, panelRolSchema, panelUsuarioSchema, perfilAutomatico, sanearMiPanel, sanearOtorgadas, tarjetasDe, type MiPanelDash, type PanelesPorRol, type PanelUsuarioDash, type PerfilDash, type TarjetaPanel } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { permisosDe } from '../usuarios/permisos';

/**
 * Panel principal de cada usuario (dash-4/5 · seguridad.usuario_panel, migración 078):
 * - `vistaDe`: el perfil que Gestionar usuario le fijó, o null (automático por su rol);
 * - Gestionar usuario › «Panel principal» lee y guarda la vista y si puede personalizar, y «Restablecer su panel».
 * - con-6 (migración 151): las tarjetas otorgadas a un usuario y las de cada perfil («Paneles por rol»).
 * Cada cambio en el panel de otra persona queda en la bitácora.
 */
type Fila = { vista: string | null; personalizar: boolean; tarjetas: unknown; otorgadas: unknown };
const filaPanel = (uid: number) =>
  uno<Fila>('SELECT vista, personalizar, tarjetas, otorgadas FROM seguridad.usuario_panel WHERE usuario_id = :u', { u: uid });

const esMedico = async (uid: number) =>
  !!(await uno('SELECT 1 AS si FROM clinico.medicos WHERE usuario_id = :u AND activo AND deleted_at IS NULL LIMIT 1', { u: uid }));

/** El perfil que le toca (el que le fijaron o, si no, el de su ficha de médico o su rol) y las tarjetas que le marcaron a él. */
export async function panelDe(uid: number, rol: string): Promise<{ propio: PerfilDash; otorgadas: unknown }> {
  const [f, ficha] = await Promise.all([filaPanel(uid), esMedico(uid)]);
  return { propio: f && esPerfilDash(f.vista) ? f.vista : perfilAutomatico(rol, ficha), otorgadas: f?.otorgadas ?? null };
}
/** Las tarjetas marcadas para un perfil en «Paneles por rol» (null = todas). */
export const panelDelPerfil = async (p: PerfilDash): Promise<unknown> =>
  (await uno<{ otorgadas: unknown }>('SELECT otorgadas FROM seguridad.panel_perfil WHERE perfil = :p', { p }))?.otorgadas ?? null;

export async function panelesPorRol(): Promise<PanelesPorRol> {
  const f = await sel<{ perfil: PerfilDash; otorgadas: unknown }>('SELECT perfil, otorgadas FROM seguridad.panel_perfil');
  return Object.fromEntries((Object.keys(PERFILES_DASH) as PerfilDash[]).map((p) => [p, sanearOtorgadas(p, f.find((x) => x.perfil === p)?.otorgadas)])) as PanelesPorRol;
}

const nombres = (p: PerfilDash, o: TarjetaPanel[] | null) => (o ? tarjetasDe(p).filter((t) => o.includes(t.id)).map((t) => t.nombre).join(', ') : 'todas');
const mensaje = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? 'Datos no válidos.';

export async function guardarPanelRol(actor: number, entrada: unknown, p: Peticion): Promise<PanelesPorRol> {
  const x = panelRolSchema.safeParse(entrada);
  if (!x.success) throw new HttpError(422, mensaje(x.error), 'otorgadas');
  const { perfil } = x.data, nuevas = sanearOtorgadas(perfil, x.data.otorgadas);
  if (x.data.otorgadas && !nuevas) throw new HttpError(422, 'Elige al menos una tarjeta.', 'otorgadas');
  const antes = sanearOtorgadas(perfil, await panelDelPerfil(perfil));
  await ej(`INSERT INTO seguridad.panel_perfil (perfil, otorgadas, actualizado_por) VALUES (:p, :o::jsonb, :a)
    ON CONFLICT (perfil) DO UPDATE SET otorgadas = EXCLUDED.otorgadas, actualizado_por = EXCLUDED.actualizado_por, actualizado_en = now()`,
  { p: perfil, o: nuevas && JSON.stringify(nuevas), a: actor });
  await registrarLog(actor, 'dashboard_panel_rol', 'usuarios', `Cambió las tarjetas del panel «${PERFILES_DASH[perfil].nombre}»: ${nombres(perfil, nuevas)}`, p, { antes: { otorgadas: antes }, nuevos: { otorgadas: nuevas } });
  return panelesPorRol();
}

export async function leerPanelDe(id: number): Promise<PanelUsuarioDash> {
  const u = await uno<{ rol: string }>('SELECT rol FROM seguridad.usuarios WHERE id = :id AND deleted_at IS NULL', { id });
  if (!u) throw new HttpError(404, 'Usuario no encontrado.', 'no_encontrado');
  const [f, v, por_rol, ficha] = await Promise.all([filaPanel(id), permisosDe(id).catch(() => ({} as Record<string, number>)), panelesPorRol(), esMedico(id)]);
  const automatica = perfilAutomatico(u.rol, ficha), vista = f && esPerfilDash(f.vista) ? f.vista : null;
  return {
    rol: u.rol, automatica, vista, personalizar: f?.personalizar ?? true, permisos: Object.entries(v).filter(([, x]) => Number(x) === 1).map(([k]) => k),
    otorgadas: sanearOtorgadas(vista ?? automatica, f?.otorgadas), por_rol,
  };
}

export async function guardarPanelDe(actor: number, id: number, entrada: unknown, p: Peticion) {
  const x = panelUsuarioSchema.safeParse(entrada);
  if (!x.success) throw new HttpError(422, mensaje(x.error), 'otorgadas');
  const antes = await leerPanelDe(id);
  if ('restablecer' in x.data) {
    await ej(`UPDATE seguridad.usuario_panel SET tarjetas = '{}'::jsonb, actualizado_por = :a, actualizado_en = now() WHERE usuario_id = :u`, { u: id, a: actor });
    await registrarLog(actor, 'dashboard_restablecer', 'usuarios', `Restableció el panel principal del usuario #${id}`, p, { referencia: id });
    return leerPanelDe(id);
  }
  const { vista, personalizar } = x.data, perfil = vista ?? antes.automatica, otorgadas = sanearOtorgadas(perfil, x.data.otorgadas);
  if (x.data.otorgadas && !otorgadas) throw new HttpError(422, 'Elige al menos una tarjeta.', 'otorgadas');
  await ej(`INSERT INTO seguridad.usuario_panel (usuario_id, vista, personalizar, otorgadas, actualizado_por) VALUES (:u, :v, :pe, :o::jsonb, :a)
    ON CONFLICT (usuario_id) DO UPDATE SET vista = EXCLUDED.vista, personalizar = EXCLUDED.personalizar, otorgadas = EXCLUDED.otorgadas, actualizado_por = EXCLUDED.actualizado_por, actualizado_en = now()`,
  { u: id, v: vista, pe: personalizar, o: otorgadas && JSON.stringify(otorgadas), a: actor });
  await registrarLog(actor, 'dashboard_vista', 'usuarios', `Cambió el panel principal del usuario #${id}: vista ${vista ? PERFILES_DASH[vista].nombre : 'automática según su rol'}, tarjetas ${otorgadas ? nombres(perfil, otorgadas) : 'las de su rol'}, ${personalizar ? 'puede' : 'no puede'} personalizar`, p,
    { referencia: id, antes: { vista: antes.vista, personalizar: antes.personalizar, otorgadas: antes.otorgadas }, nuevos: { vista, personalizar, otorgadas } });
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
