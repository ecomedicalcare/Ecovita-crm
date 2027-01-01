import { noLlego, nuevoUsuarioSchema, type ListaUsuarios } from '@ecovita/shared';
import { json } from '@/lib/http';
import { politica, requisitosPassword } from '@/modulos/acceso/politica';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import { cuerpo } from '@/modulos/perfil/ruta';
import { soloSuperadmin } from '@/modulos/perfil/rutaAdmin';
import { crearUsuario } from '@/modulos/usuarios/alta';
import { listarUsuarios, statsUsuarios } from '@/modulos/usuarios/lista';

export const runtime = 'nodejs';

const CAMPOS: Record<string, string> = { nombre: 'Nombre completo', username: 'Usuario', email: 'Correo', rol: 'Rol' };

/** GET /api/usuarios?q&rol&estado(1|0|bloqueado)&vista — lista y pulso de Gestión de usuarios (solo superadmin). */
export const GET = soloSuperadmin(async (req, { usuarioId }) => {
  const u = new URL(req.url).searchParams;
  const vista = u.get('vista') === 'solicitudes' ? 'solicitudes' : 'usuarios';
  const [usuarios, stats, pol] = await Promise.all([
    listarUsuarios({ q: u.get('q')?.trim() || undefined, rol: u.get('rol') ?? undefined, estado: u.get('estado') ?? undefined, vista }),
    statsUsuarios(),
    politica(),
  ]);
  const r: ListaUsuarios = { usuarios, stats, yo: usuarioId, registroPublico: pol.registroPublico, requisitos: requisitosPassword(pol) };
  return json(r, { headers: { 'Cache-Control': 'no-store, private' } });
});

/** POST /api/usuarios — crear: invitación por correo o contraseña temporal (crearUsuario del CRM). */
export const POST = soloSuperadmin(async (req, ctx) => {
  const { usuarioId, p } = ctx;
  await exigirConfirmacion(req, ctx);
  const b = await cuerpo(req);
  const d = nuevoUsuarioSchema.safeParse(b);
  // FRM-011 (28-dic-2026): 400 y en español; un campo que no llegó decía «Required» con un 200
  if (!d.success) {
    const i = d.error.issues[0];
    const error = i && noLlego(i, b) ? `Falta el campo «${CAMPOS[String(i.path[0])] ?? String(i.path[0])}».` : (i?.message ?? 'Revisa los datos del usuario.');
    return json({ success: false, error, campo: i?.path[0] }, { status: 400 });
  }
  return json(await crearUsuario(usuarioId, d.data, p));
});
