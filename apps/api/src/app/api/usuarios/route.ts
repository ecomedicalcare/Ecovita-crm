import { nuevoUsuarioSchema, type ListaUsuarios } from '@ecovita/shared';
import { json } from '@/lib/http';
import { politica, requisitosPassword } from '@/modulos/acceso/politica';
import { cuerpo } from '@/modulos/perfil/ruta';
import { soloSuperadmin } from '@/modulos/perfil/rutaAdmin';
import { crearUsuario } from '@/modulos/usuarios/alta';
import { listarUsuarios, statsUsuarios } from '@/modulos/usuarios/lista';

export const runtime = 'nodejs';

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
export const POST = soloSuperadmin(async (req, { usuarioId, p }) => {
  const d = nuevoUsuarioSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: d.error.issues[0]?.message ?? 'Datos no válidos.' });
  return json(await crearUsuario(usuarioId, d.data, p));
});
