import type { AnotarRecorrido, CatalogoEco, CentroDoc, GloboEco, HacerEco, HechoEco, ImagenEco, InicioEco, MemoriaEco, MiEco, MisRecorridos, NovedadesEco, PersonalEco, PedirImagenEco, PreguntarEco, PreguntarIaEco, RespuestaEco, ResumenEco, VistoEco } from '@ecovita/shared';
import { api, apiBlob } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

const B = '/api/eco/';
const enviar = <T>(accion: string, datos: unknown) => api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
/** eco-9 · El audio de ElevenLabs. */
export const bajarAudio = (accion: string, datos: unknown) => apiBlob(`${B}${accion}`, true, datos);
export const claveInicio = (pagina: string) => `${B}inicio?pagina=${encodeURIComponent(pagina)}`;
export const inicio = (clave: string) => api<InicioEco>(clave);
/** eco-17 · Todo lo que esta persona le puede preguntar. */
export const CLAVE_PREGUNTAS = `${B}preguntas`;
export const preguntas = () => api<CatalogoEco>(CLAVE_PREGUNTAS);
export const CLAVE_RESUMEN = `${B}resumen`;
export const resumen = () => api<ResumenEco>(CLAVE_RESUMEN);
export const preguntar = (p: PreguntarEco) => enviar<RespuestaEco>('preguntar', p);
/** eco-7 · La misma pregunta, a la IA de pago (permiso y tope en la API). */
export const preguntarIa = (p: PreguntarIaEco) => enviar<RespuestaEco>('ia', p);
/** eco-7b · Crea la imagen que describió la IA. No se guarda en Ecognia. */
export const imagen = (p: PedirImagenEco) => enviar<ImagenEco>('imagen', p).then((r) => r.imagen);
/** El logo y los datos de la clínica para el PDF. */
export const membrete = () => api<CentroDoc>(`${B}membrete`);
export const opinar = (turno: number, sirvio: boolean, pregunta: string) => enviar<{ ok: true }>('opinar', { turno, sirvio, pregunta });
/** eco-6 · Hace lo que la persona aprobó (o lo deshace) y refresca lo que lo enseña. */
export const hacer = async (h: HacerEco) => {
  const r = await enviar<HechoEco>('hacer', h);
  for (const p of ['/api/tareas/', '/api/agenda/', '/api/pacientes/', '/api/dashboard', CLAVE_RESUMEN, CLAVE_MEMORIA]) invalidar(p);
  return r;
};
/** eco-21 · Lo que Eco recuerda de esta persona. */
export const CLAVE_MEMORIA = `${B}memoria`;
export const memoria = () => api<MemoriaEco>(CLAVE_MEMORIA);
/** eco-5 · Lo que Eco dice por su cuenta. */
export const CLAVE_NOVEDADES = `${B}novedades`;
export const novedades = () => api<NovedadesEco>(CLAVE_NOVEDADES);
/** eco-10 · Los mensajes del globito, ya con sus permisos. */
export const CLAVE_GLOBO = `${B}globo`;
export const globo = () => api<GloboEco>(CLAVE_GLOBO);
/** eco-11 · Los recorridos de esta persona. */
export const CLAVE_RECORRIDOS = `${B}recorridos`;
export const misRecorridos = () => api<MisRecorridos>(CLAVE_RECORRIDOS);
export const anotarRecorrido = (r: AnotarRecorrido) => enviar<{ ok: true }>('recorrido', r);
/** eco-12 · Lo que esta persona cambió para sí misma. */
export const CLAVE_MIO = `${B}mio`;
export const mio = () => api<MiEco>(CLAVE_MIO);
export const guardarMio = (m: PersonalEco) => enviar<{ mensaje: string }>('mio', m);
export const marcarVisto = (v: VistoEco) => enviar<{ ok: true }>('visto', v);
export const ajustar = (encendidos: boolean) => enviar<{ encendidos: boolean }>('ajustar', { encendidos });
