import { accionUsuarioSchema, type RespuestaPerfil } from '@ecovita/shared';
import { json } from '@/lib/http';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import * as a from '@/modulos/perfil/admin';
import { reenviarInvitacion } from '@/modulos/usuarios/alta';
import { cuerpo } from '@/modulos/perfil/ruta';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';

export const runtime = 'nodejs';

/** Las que abren una cuenta o cambian lo que puede hacer. Cerrar sesiones o desactivar no: en una emergencia frenarían. */
const DAN_ACCESO = new Set(['quitar_2fa', 'password_temporal', 'aplicar_plantilla']);

/** POST /api/usuarios/:id/acciones — las acciones del superadministrador sobre la cuenta. */
export const POST = rutaAdmin(async (req, ctx) => {
  const { usuarioId: yo, id, p } = ctx;
  const d = accionUsuarioSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: 'Acción no válida.' });
  const x = d.data;
  if (DAN_ACCESO.has(x.accion)) await exigirConfirmacion(req, ctx);
  let r: RespuestaPerfil = { success: false, error: 'Acción no válida.' };
  switch (x.accion) {
    case 'quitar_2fa': r = await a.quitar2fa(yo, id, p); break;
    case 'password_temporal': r = await a.passwordTemporal(yo, id, x.password, x.confirmar, p); break;
    case 'enviar_enlace': r = await a.mandarEnlace(yo, id, p); break;
    case 'forzar_cambio': r = await a.forzarCambio(yo, id, p); break;
    case 'desbloquear': r = await a.desbloquear(yo, id, p); break;
    case 'estado': r = await a.cambiarEstado(yo, id, x.activo, p); break;
    case 'limite': r = await a.guardarLimite(yo, id, x.limite, p); break;
    case 'cerrar_sesiones': r = await a.cerrarSesionesUsuario(yo, id, p); break;
    case 'olvidar_dispositivos': r = await a.olvidarDispositivosDe(yo, id, p); break;
    case 'reenviar_invitacion': r = await reenviarInvitacion(yo, id, p); break;
    case 'aplicar_plantilla': r = await a.aplicarPlantilla(yo, id, p); break;
  }
  return json(r);
});
