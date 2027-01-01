import type { AdminEco, AjustarRecorrido, AjustesAspecto, AjustesBandeja, AjustesGlobo, AjustesIaEco, AjustesRecepcion, GeneralRecorridos, GuardarCanal, GuardarVozEco, GuiaEco, MensajeGlobo, PanelAspecto, PanelBandeja, PanelCanales, PanelGlobo, PanelGuias, PanelIaEco, PanelRecepcion, PanelRecorridos, PanelVozEco, ProbarVozEco, PruebaRecepcion, RespuestaPrueba, ResultadoBanco, VozEleven } from '@ecovita/shared';
import { api, apiBlob } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { olvidarOidos } from '@/marco/eco/voz';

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
/** eco-21 · Las guías de trabajo que sigue la IA. */
export const CLAVE_GUIAS = `${B}guias`;
export const panelGuias = () => api<PanelGuias>(CLAVE_GUIAS);
export const guardarGuia = (g: GuiaEco) => enviar('guia', g);
export const probarGuia = (cuando: string, texto: string) => api<{ sigue: boolean }>(`${B}guia_probar`, { method: 'POST', body: JSON.stringify({ cuando, texto }) });
export const quitarGuia = (id: number) => enviar('guia_quitar', { id });

/** eco-9 · Nombre y voz. La identidad la usan el botón, la pantalla de Eco y los recorridos: se refresca al guardar. */
export const CLAVE_VOZ = `${B}voz`;
export const panelVoz = () => api<PanelVozEco>(CLAVE_VOZ);
export const guardarVoz = async (a: GuardarVozEco) => { const m = await enviar('voz', a); invalidar('/api/eco/'); olvidarOidos(); return m; };
export const voces = (clave: string) => api<VozEleven[]>(`${B}voces`, { method: 'POST', body: JSON.stringify({ clave }) });
export const probarVoz = (p: ProbarVozEco) => apiBlob(`${B}probar_voz`, true, p);

/** eco-10 · El globito y dónde vive la esfera: se ve al instante en esta pantalla. */
export const CLAVE_GLOBO = `${B}globo`;
export const panelGlobo = () => api<PanelGlobo>(CLAVE_GLOBO);
const enviarGlobo = async (accion: string, datos: unknown) => { const m = await enviar(accion, datos); invalidar('/api/eco/'); return m; };
export const guardarGlobo = (a: AjustesGlobo) => enviarGlobo('globo', a);
export const guardarMensaje = (m: MensajeGlobo) => enviarGlobo('globo_mensaje', m);
export const quitarMensaje = (id: number) => enviarGlobo('globo_quitar', { id });

/** eco-12 · La esfera y el saludo. */
export const CLAVE_ASPECTO = `${B}aspecto`;
export const panelAspecto = () => api<PanelAspecto>(CLAVE_ASPECTO);
export const guardarAspecto = (a: AjustesAspecto) => enviarGlobo('aspecto', a);

/** eco-11 · Quién hizo cada recorrido, los obligatorios y sus textos. */
export const CLAVE_RECORRIDOS = `${B}recorridos`;
export const panelRecorridos = () => api<PanelRecorridos>(CLAVE_RECORRIDOS);
export const guardarGeneral = (a: GeneralRecorridos) => enviarGlobo('recorridos', a);
export const guardarRecorrido = (a: AjustarRecorrido) => enviarGlobo('recorrido', a);
export const exportarRecorridos = () => api<PanelRecorridos>(`${B}recorridos_exportar`, { method: 'POST', body: '{}' });

/** eco-8: la recepcionista de la página de reservas. */
export const CLAVE_RECEPCION = `${B}recepcion`;
export const panelRecepcion = () => api<PanelRecepcion>(CLAVE_RECEPCION);
export const guardarRecepcion = (a: AjustesRecepcion) => enviar('recepcion', a);
export const guardarRespuesta = (r: { id: number; clave: string; pregunta: string; respuesta: string }) => enviar('recepcion_respuesta', r);
export const quitarRespuesta = (id: number) => enviar('recepcion_quitar', { id });
export const descartarRecepcion = (clave: string) => enviar('recepcion_descartar', { clave });
/** Ronda 4 · Conversar con ella antes de encenderla, y las frases de prueba. */
export const probarRecepcion = (p: PruebaRecepcion) => api<RespuestaPrueba>(`${B}recepcion_probar`, { method: 'POST', body: JSON.stringify(p) });
export const pasarBanco = async () => { const r = await api<ResultadoBanco>(`${B}recepcion_banco`, { method: 'POST', body: '{}' }); invalidar(B); return r; };

/** eco-8b: la recepcionista por WhatsApp, Instagram y Messenger. */
export const CLAVE_CANALES = `${B}canales`;
export const panelCanales = () => api<PanelCanales>(CLAVE_CANALES);
export const guardarCanal = async (c: GuardarCanal) => { const m = await enviar('canal', c); invalidar('/api/conversaciones/'); return m; };

/** Ronda 3 · Lo que la clínica decide de la bandeja de Conversaciones. */
export const CLAVE_BANDEJA = `${B}bandeja`;
export const panelBandeja = () => api<PanelBandeja>(CLAVE_BANDEJA);
export const guardarBandeja = async (a: AjustesBandeja) => { const m = await enviar('bandeja', a); invalidar('/api/conversaciones/'); return m; };
