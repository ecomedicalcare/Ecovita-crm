import type { DatosMarco } from '@ecovita/shared';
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
export async function datosMarco(usuarioId: number): Promise<DatosMarco> {
  const [clinica, pie, contadores, foto] = await Promise.all([datosClinica(), datosPie(), contadoresMenu(usuarioId), fotoDe(usuarioId)]);
  return { clinica, pie, contadores, foto };
}
