import type { PantallaAgenda } from '@ecovita/shared';
import { api } from '@/lib/api';
import { sembrar } from '@/lib/consulta';
import { claveFaltantes } from '../inventario/api';
import { CLAVE_KPIS, CLAVE_OPCIONES } from './api';

/**
 * cap-2 (docs/plan-capacidad.md, LAT-005): al abrir la Agenda (o cambiar de vista con casi todo viejo) se pide todo junto
 * a /api/agenda/pantalla y cada parte queda en la caché con la clave de su ruta. Las piezas no cambian: leen su clave
 * como siempre y la encuentran llegando. Después, cada una se refresca sola con su propia ruta.
 */
const B = '/api/agenda/';
export interface PedidoPantalla {
  /** Clave de las citas de la vista (claveEventos): su texto de búsqueda es el mismo que lleva la pantalla. */
  eventos: string;
  /** Fecha de los insumos que faltan (AvisoInsumos), solo si la persona ve Inventario. */
  insumos: string | null;
  /** Las tareas de la vista (useTareasAgenda), solo si las ve y la vista las muestra. */
  tareas: boolean;
}

export function sembrarAgenda(p: PedidoPantalla) {
  const busqueda = p.eventos.slice(p.eventos.indexOf('?') + 1);
  const extra = new URLSearchParams(busqueda);
  if (p.insumos) extra.set('insumos', p.insumos);
  if (p.tareas) extra.set('tareas', '1');
  const claves: Record<keyof Omit<PantallaAgenda, 'tareas'>, string> = {
    opciones: CLAVE_OPCIONES, eventos: p.eventos, kpis: CLAVE_KPIS, por_revisar: `${B}por_revisar`, papelera_hoy: `${B}papelera_hoy`,
    faltantes: p.insumos ? claveFaltantes(p.insumos) : '',
  };
  const lista = Object.values(claves).filter(Boolean);
  sembrar(lista, async () => {
    const r = await api<PantallaAgenda>(`${B}pantalla?${extra.toString()}`);
    const salida: Record<string, unknown> = {};
    for (const [k, clave] of Object.entries(claves)) if (clave) salida[clave] = r[k as keyof typeof claves];
    // Las tareas van con el período que devolvió la pantalla (el mismo de useTareasAgenda)
    if (r.tareas) {
      const tareas = `/api/tareas/listar?desde=${r.eventos.desde}&hasta=${r.eventos.hasta}&vista=cargo`;
      sembrar([tareas], () => Promise.resolve({ [tareas]: r.tareas }), 1);
    }
    return salida;
  });
}
