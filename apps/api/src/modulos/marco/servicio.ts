import { QueryTypes } from 'sequelize';
import type { DatosMarco } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import { datosClinica } from './clinica';
import { contadoresMenu } from './contadores';
import { datosPie } from './pie';

/**
 * Foto del usuario = obtenerFotoPerfilUsuarioActual() del CRM: admin_users.foto_perfil. El CRM, si no hay foto, prueba
 * images/avatar-<rol>.png, pero esos archivos no están en el servidor (devuelven 404) y la función termina en '':
 * aquí se devuelve '' directamente y la web muestra las iniciales, igual que el CRM.
 */
async function fotoDe(usuarioId: number): Promise<string> {
  try {
    const [f] = await sequelize().query<{ foto: string | null }>('SELECT foto_perfil AS foto FROM admin_users WHERE id = :id', {
      type: QueryTypes.SELECT,
      replacements: { id: usuarioId },
    });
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
