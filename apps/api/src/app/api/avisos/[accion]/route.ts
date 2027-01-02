import { tienePermiso } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { exigirEsquema } from '@/lib/esquema';
import { asignarPerfilSchema, eliminarPerfilSchema, quitarPushSchema, suscripcionPushSchema } from '@/modulos/avisos/esquemas';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { guardarAjustes, leerAjustes } from '@/modulos/avisos/ajustes';
import { cierreDePrueba } from '@/modulos/avisos/cierre-enviar';
import { enviarPrueba } from '@/modulos/avisos/cola';
import { log, type Quien } from '@/modulos/avisos/comun';
import { asignarPerfil, eliminarPerfil, guardarMios, guardarPerfil } from '@/modulos/avisos/escribir';
import { equipo, misAvisos, perfiles } from '@/modulos/avisos/leer';
import { enVivo } from '@/modulos/avisos/envivo';
import { clavePublica, equiposDe, quitar, suscribir } from '@/modulos/avisos/push';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/avisos/:accion — avisos al celular (av-1). Los propios los ve y cambia cualquiera con sesión (solo dentro de lo
 * que sus permisos le dan); el equipo y los perfiles, quien configura las notificaciones.
 */
const ADMIN = 'puede_cfg_notificaciones' as const;
const exigirAdmin = (q: Quien) => {
  if (!tienePermiso(q.claims.permisos, q.claims.rol, ADMIN)) throw new HttpError(403, 'No tienes el permiso «cfg notificaciones». Pídeselo a un administrador.', 'sin_permiso');
};

export const GET = conAuth<P>(null, async (_req, ctx, { accion }) => {
  const q: Quien = { uid: ctx.usuarioId, claims: ctx.claims };
  const r: Record<string, () => Promise<unknown>> = {
    mios: () => misAvisos(q),
    en_vivo: () => enVivo(q),
    push_clave: () => clavePublica(),
    push_equipos: () => equiposDe(q.uid),
    equipo: async () => { exigirAdmin(q); return equipo(); },
    perfiles: async () => { exigirAdmin(q); return perfiles(); },
    ajustes: async () => { exigirAdmin(q); return leerAjustes(); },
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const i = await leerObjeto(req);
  const q: Quien = { uid: ctx.usuarioId, claims: ctx.claims };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    guardar_mios: () => guardarMios(q, i, p),
    prueba: async () => { const r = await enviarPrueba(q.uid); await log(q, 'avisos_prueba', 'Se envió una prueba de avisos', p); return r; },
    push_suscribir: async () => { const r = await suscribir(q.uid, exigirEsquema(suscripcionPushSchema, i), p.ua); await log(q, 'avisos_push_activar', `Activó la notificación en el celular (${p.ua.slice(0, 80)})`, p); return r; },
    push_quitar: async () => { const r = await quitar(q.uid, exigirEsquema(quitarPushSchema, i)); await log(q, 'avisos_push_quitar', 'Quitó la notificación de un equipo', p); return r; },
    ajustes_guardar: async () => { exigirAdmin(q); return guardarAjustes(q, i, p); },
    perfil_guardar: async () => { exigirAdmin(q); return guardarPerfil(q, i, p); },
    perfil_eliminar: async () => { exigirAdmin(q); return eliminarPerfil(q, exigirEsquema(eliminarPerfilSchema, i), p); },
    asignar: async () => { exigirAdmin(q); return asignarPerfil(q, exigirEsquema(asignarPerfilSchema, i), p); },
    cierre_prueba: async () => {
      if (!tienePermiso(q.claims.permisos, q.claims.rol, 'puede_avisos_caja')) throw new HttpError(403, 'Necesitas el permiso de avisos de caja y cierre del día.', 'sin_permiso');
      return cierreDePrueba(q.uid);
    },
  };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});
