import type { DetallePapeleraGeneral, FilaPapeleraGeneral, ListaPapeleraGeneral, PestanaPapelera, RespuestaBorrarPapelera, RespuestaRestaurarPapelera, ResumenPapeleraGeneral } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de la Papelera general (pap-3). La clave de la caché es la dirección de la API. */
export interface FiltrosPantalla { pestana: PestanaPapelera | 'todo'; q: string; por: string; pronto: boolean; pagina: number }
export const FILTROS0: FiltrosPantalla = { pestana: 'todo', q: '', por: '', pronto: false, pagina: 1 };

export const CLAVE_RESUMEN = '/api/papelera/resumen';
export const claveLista = (f: FiltrosPantalla) => `/api/papelera/lista?${new URLSearchParams({
  pestana: f.pestana, ...(f.q && { q: f.q }), ...(f.por && { por: f.por }), ...(f.pronto && { vence_pronto: '1' }), ...(f.pagina > 1 && { pagina: String(f.pagina) }),
})}`;
export const claveDetalle = (f: Pick<FilaPapeleraGeneral, 'tipo' | 'id'>) => `/api/papelera/detalle?tipo=${f.tipo}&id=${f.id}`;

const leer = <T,>(k: string) => api<T>(k, { cache: 'no-store' });
export const resumen = () => leer<ResumenPapeleraGeneral>(CLAVE_RESUMEN);
export const lista = (k: string) => leer<ListaPapeleraGeneral>(k);
export const detalle = (k: string) => leer<DetallePapeleraGeneral>(k);

type Clave = Pick<FilaPapeleraGeneral, 'tipo' | 'id'>;
const claves = (filas: Clave[]) => filas.map(({ tipo, id }) => ({ tipo, id }));
export const restaurar = (filas: Clave[], sobrecupo = false) => cambiar<RespuestaRestaurarPapelera>('restaurar', { elementos: claves(filas), sobrecupo });
/** Solo el superadministrador; pide la contraseña si no la confirmó hace poco (lib/confirmacion.ts). */
export const borrar = (filas: Clave[], confirma: string) => cambiar<RespuestaBorrarPapelera>('borrar', { elementos: claves(filas), confirma });
export const vaciar = (pestana: PestanaPapelera | 'todo', confirma: string) => cambiar<RespuestaBorrarPapelera>('vaciar', { pestana, confirma });

async function cambiar<T>(accion: string, datos: unknown) {
  let bien = false;
  try {
    const r = await api<T>(`/api/papelera/${accion}`, { method: 'POST', body: JSON.stringify(datos) });
    bien = true;
    return r;
  } finally {
    // Lo que vuelve aparece en la lista de su módulo, sea cual sea; si falló, puede que ya no esté aquí
    // (el panel abierto no vuelve a pedir lo que se acaba de ir)
    invalidar('', bien ? '/api/papelera/detalle' : undefined);
  }
}
