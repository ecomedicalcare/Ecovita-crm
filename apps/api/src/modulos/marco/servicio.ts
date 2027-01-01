import { esSuperAdmin, tienePermiso } from '@ecovita/shared';
import type { AccessClaims, DatosMarco } from '@ecovita/shared';
import { avisosCuota } from '../comunicacion/cupo';
import { cfgPuede } from '../configuracion/comun';
import { avisosNcf } from '../fiscal/avisosNcf';
import { avisosPos } from '../ventas/posMonitor';
import { avisosRecorridos } from '../eco/recorridos';
import { avisosPonche } from '../ponche/avisos';
import { avisosHonorarios } from '../honorarios/ars';
import { avisosObjeciones } from '../honorarios/portal-escribir';
import { uno } from '@/lib/pg';
import { datosClinica } from './clinica';
import { contadoresMenu } from './contadores';
import { datosPie } from './pie';

/**
 * Foto del usuario = obtenerFotoPerfilUsuarioActual() del CRM: seguridad.usuarios.foto. El CRM, si no hay foto, prueba
 * images/avatar-<rol>.png, pero esos archivos no están en el servidor (devuelven 404) y la función termina en '':
 * aquí se devuelve '' directamente y la web muestra las iniciales, igual que el CRM.
 */
async function fotoDe(usuarioId: number): Promise<string> {
  try {
    const f = await uno<{ foto: string | null }>('SELECT foto FROM seguridad.usuarios WHERE id = :id', { id: usuarioId });
    return f?.foto ?? '';
  } catch {
    return '';
  }
}

/** Todo lo que necesita el marco (barra lateral) en una sola llamada. */
export async function datosMarco(usuarioId: number, claims?: AccessClaims): Promise<DatosMarco> {
  // hub-3: quien configura las notificaciones ve en la campanita los proveedores que se quedaron sin cuota
  const veCuota = !!claims && cfgPuede({ uid: usuarioId, claims }, 'notificaciones');
  const veNcf = !!claims && cfgPuede({ uid: usuarioId, claims }, 'comprobantes');
  const vePos = !!claims && tienePermiso(claims.permisos, claims.rol, 'puede_ver_facturas'); // pos-4
  const vePonche = !!claims && tienePermiso(claims.permisos, claims.rol, 'puede_gestionar_ponche'); // pon-4b
  const veHon = !!claims && tienePermiso(claims.permisos, claims.rol, 'puede_gestionar_honorarios'); // hon-2a (A4)
  const [clinica, pie, contadores, foto, avisos, ncf, pos, ponche, hon, rec] = await Promise.all([datosClinica(), datosPie(), contadoresMenu(usuarioId, claims), fotoDe(usuarioId),
    veCuota ? avisosCuota() : Promise.resolve([]), veNcf ? avisosNcf() : Promise.resolve([]), vePos ? avisosPos() : Promise.resolve([]),
    vePonche ? avisosPonche().catch((e: unknown) => { console.error('[marco] avisos del ponche', (e as Error).message); return []; }) : Promise.resolve([]),
    // hon-4b: también las objeciones que hizo el médico desde «Mis honorarios»
    veHon ? Promise.all([avisosHonorarios(), avisosObjeciones()]).then((x) => x.flat()).catch((e: unknown) => { console.error('[marco] avisos de honorarios', (e as Error).message); return []; })
      : Promise.resolve([]),
    // eco-15: el «No me sirvió» de un recorrido le llega a quien puede mejorarlo
    esSuperAdmin(claims?.rol) ? avisosRecorridos(usuarioId).catch((e: unknown) => { console.error('[marco] avisos de recorridos', (e as Error).message); return []; }) : Promise.resolve([])]);
  // eco-8b: quién espera respuesta solo lo sabe quien puede contestarle
  if (!claims || !tienePermiso(claims.permisos, claims.rol, 'puede_atender_conversaciones')) contadores.conversaciones_pendientes = 0;
  return { clinica, pie, contadores, foto, avisosCuota: avisos, avisosNcf: ncf, avisosPos: pos, avisosPonche: ponche, avisosHonorarios: hon, avisosRecorridos: rec };
}
