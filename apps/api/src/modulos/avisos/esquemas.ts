import { z } from 'zod';
import { celda, DATOS_INVALIDOS } from '../../lib/esquema';

/** N3-03 · Lo que reciben las acciones de Avisos que no tienen su esquema en shared. */
export const eliminarPerfilSchema = z.object({ id: celda });
export const asignarPerfilSchema = z.object({ usuario_id: celda, perfil_id: celda });
/** La suscripción tal como la entrega el navegador (trae más campos, que no se usan). */
export const suscripcionPushSchema = z.object({ endpoint: celda, keys: z.object({ p256dh: celda, auth: celda }, { error: DATOS_INVALIDOS }).nullish() });
export const quitarPushSchema = z.object({ endpoint: celda });
