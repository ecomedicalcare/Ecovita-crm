import { delicadoDeApi, tienePermiso, type AccessClaims, type PermisoPedido } from '@ecovita/shared';
import { conTope } from '../cuerpo';
import { HttpError, ipDe, responderError } from '../http';
import { estadoSesion } from './estado';
import { verificarAccess } from './jwt';
import { anotarRechazo } from './rechazos';
import { anotarLenta } from '../alerta';
import { olvidarPorEscritura } from '../cacheCorta';
import { conMedida, encabezadoTiempos, registrarTiempo, rutaGenerica, type Medida } from '../medicion';

export interface Contexto {
  usuarioId: number;
  claims: AccessClaims;
}

type Handler<P> = (req: Request, ctx: Contexto, params: P) => Promise<Response>;

/**
 * Protege un route handler: exige `Authorization: Bearer <access token>` válido y,
 * opcionalmente, un permiso `puede_*`. Equivale a `requiereLogin()` + `tienePermiso()` del PHP.
 */
/**
 * `conPasosPendientes`: true = responde aunque falte cambiar la contraseña o activar la verificación (las pantallas de esos
 * pasos); '2fa' = responde mientras falte activar la verificación (Mi perfil y el marco que lo rodea), no con la contraseña.
 */
export function conAuth<P = Record<string, never>>(permiso: PermisoPedido | null, handler: Handler<P>, opciones: { conPasosPendientes?: boolean | '2fa' } = {}) {
  return async (req: Request, segmento: { params: Promise<P> }) => {
    const t0 = performance.now(), ruta = new URL(req.url).pathname, m: Medida = { db: 0, n: 0 };
    let tAuth = 0;
    const res = await conMedida(m, async () => { try {
      const auth = req.headers.get('authorization') ?? '';
      const [tipo, token] = auth.split(' ');
      if (tipo !== 'Bearer' || !token) throw new HttpError(401, 'No autenticado', 'sin_token');

      let claims: AccessClaims;
      try {
        claims = await verificarAccess(token);
      } catch {
        throw new HttpError(401, 'Sesión vencida o inválida', 'token_invalido');
      }
      // H-03: la sesión y los permisos se comprueban en la base (no los congelados en el token)
      const vivo = await estadoSesion(Number(claims.sub), claims.fam);
      if (!vivo.activo) throw new HttpError(401, 'La cuenta ya no está activa', 'inactiva');
      if (!vivo.famViva) throw new HttpError(401, 'Tu sesión se cerró', 'sesion_revocada');
      claims = { ...claims, rol: vivo.rol, permisos: vivo.permisos };
      // Pasos obligatorios (auth_aplicar_flujos del CRM): hasta cumplirlos solo responden las rutas que los permiten
      if (opciones.conPasosPendientes !== true && claims.cpw) throw new HttpError(403, 'Debes cambiar tu contraseña para continuar.', 'paso_pendiente');
      if (!opciones.conPasosPendientes && claims.f2fa) throw new HttpError(403, 'Activa la verificación en dos pasos para continuar.', 'paso_pendiente');
      if (permiso && !tienePermiso(claims.permisos, claims.rol, permiso)) {
        // EST-005: nombra el permiso que falta para que la persona sepa qué pedir
        anotarRechazo(Number(claims.sub), `${req.method} ${rutaGenerica(ruta)}`, String(permiso), ipDe(req), req.headers.get('user-agent') ?? '');
        const nombre = permiso.replace(/^puede_/, '').replaceAll('_', ' ');
        throw new HttpError(403, `No tienes el permiso «${nombre}». Pídeselo a un administrador.`, 'sin_permiso');
      }
      if (delicadoDeApi(ruta)) await (await import('../../modulos/acceso/delicados')).exigirDosPasos(Number(claims.sub), claims.fam);
      tAuth = performance.now() - t0;
      return await handler(await conTope(req, ruta), { usuarioId: Number(claims.sub), claims }, await segmento.params);
    } catch (e) {
      return responderError(e, `${req.method} ${ruta}`);
    } });
    // cap-1: tiempos visibles (Server-Timing) y resumen por ruta
    const total = performance.now() - t0, generica = `${req.method} ${rutaGenerica(ruta)}`;
    try { res.headers.set('Server-Timing', encabezadoTiempos(tAuth, m, total)); } catch { /* encabezados inmutables */ }
    registrarTiempo(generica, total);
    // cap-2: una escritura que salió bien deja sin valor la caché corta (lib/cacheCorta.ts)
    if (req.method !== 'GET' && req.method !== 'HEAD' && res.status < 400) olvidarPorEscritura();
    anotarLenta(generica, total, m);
    return res;
  };
}
