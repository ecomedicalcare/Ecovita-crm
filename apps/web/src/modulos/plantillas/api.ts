import type { DatosPlantillasIm, PedidoGuardarIm, RespGuardarIm, ResumenPlantillas } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Plantillas (configuracion.php?tab=indicaciones + resumen de Certificados y Médico-legales) → /api/plantillas/:accion. */
export const CLAVE_IM = '/api/plantillas/indicaciones';
export const CLAVE_RES = '/api/plantillas/resumen';
export const datos = () => api<DatosPlantillasIm>(CLAVE_IM, { cache: 'no-store' });
export const resumen = () => api<ResumenPlantillas>(CLAVE_RES);

export async function guardar(p: PedidoGuardarIm) {
  const r = await api<RespGuardarIm>('/api/plantillas/guardar', { method: 'POST', body: JSON.stringify(p) });
  // Recetas y Órdenes leen los tipos, colores y reglas: se vuelven a pedir con lo nuevo
  invalidar('/api/plantillas'); invalidar('/api/docmed');
  return r;
}
