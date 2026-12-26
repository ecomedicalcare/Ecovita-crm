import type { AdminEco, AjustesIaEco, AjustesRecepcion, PanelIaEco, PanelRecepcion } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

const B = '/api/eco/admin/';
export const CLAVE_PANEL = `${B}panel`;
export const panel = () => api<AdminEco>(CLAVE_PANEL);
export const CLAVE_IA = `${B}ia`;
export const panelIa = () => api<PanelIaEco>(CLAVE_IA);
async function enviar(accion: string, datos: unknown): Promise<string> {
  const r = await api<{ mensaje: string }>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  invalidar(B);
  return r.mensaje;
}
export const ensenar = (clave: string, tema: string) => enviar('ensenar', { clave, tema });
export const descartar = (clave: string) => enviar('descartar', { clave });
export const quitar = (id: number) => enviar('quitar', { id });
export const guardarIa = (a: AjustesIaEco) => enviar('ia', a);

/** eco-8: la recepcionista de la página de reservas. */
export const CLAVE_RECEPCION = `${B}recepcion`;
export const panelRecepcion = () => api<PanelRecepcion>(CLAVE_RECEPCION);
export const guardarRecepcion = (a: AjustesRecepcion) => enviar('recepcion', a);
export const guardarRespuesta = (r: { id: number; clave: string; pregunta: string; respuesta: string }) => enviar('recepcion_respuesta', r);
export const quitarRespuesta = (id: number) => enviar('recepcion_quitar', { id });
export const descartarRecepcion = (clave: string) => enviar('recepcion_descartar', { clave });
