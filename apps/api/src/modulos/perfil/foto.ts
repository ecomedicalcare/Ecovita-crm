import { ponerImagen, type ColumnaImagen } from '@/lib/imagenPersona';
import { registrarLog } from './registro';
import type { Peticion } from '../acceso/registro';

/**
 * Subir o quitar la foto, firma o sello de una persona (lim-5) y dejarlo en la bitácora. `b64` vacío = quitar. Quién
 * puede lo revisa cada ruta: Mi perfil (la propia), Usuarios (superadmin), Médicos (quien edita al médico) y Pacientes
 * (`puede_editar_pacientes`).
 */
const NOMBRE: Record<ColumnaImagen, [string, string, string]> = {
  usuario_foto: ['foto', 'La foto quedó guardada.', 'La foto se quitó.'],
  medico_foto: ['foto', 'La foto quedó guardada.', 'La foto se quitó.'],
  medico_firma: ['firma', 'La firma quedó guardada.', 'La firma se quitó.'],
  medico_sello: ['sello', 'El sello quedó guardado.', 'El sello se quitó.'],
  paciente_foto: ['foto', 'La foto quedó guardada.', 'La foto se quitó.'],
};

export async function cambiarImagen(yo: number, que: ColumnaImagen, id: number, b64: unknown, modulo: string, quien: string, p: Peticion) {
  const ruta = await ponerImagen(que, id, b64);
  const [n, puesta, quitada] = NOMBRE[que];
  await registrarLog(yo, ruta ? 'subir_imagen' : 'quitar_imagen', modulo, `${quien} ID ${id}: ${ruta ? 'subió' : 'quitó'} ${n}`, p, { referencia: id });
  return { success: true as const, ruta, mensaje: ruta ? puesta : quitada };
}
