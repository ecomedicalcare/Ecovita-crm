import { tienePermiso, type PantallaAgenda } from '@ecovita/shared';
import { cacheCorta } from '../../lib/cacheCorta';
import { faltantesDia } from '@/modulos/inventario/consumo';
import { listar as listarTareas } from '@/modulos/tareas/leer';
import { hoyRd, type Quien } from './comun';
import { eventos, kpis, opciones } from './leer';
import { papeleraHoy } from './papelera';
import { porRevisar } from './porRevisar';

/**
 * cap-2: las citas de una vista son las mismas para todos los que la miran (los filtros van en la clave). Se guardan 5 s
 * en la memoria del servidor; cualquier cambio en la API las borra al instante (lib/cacheCorta.ts).
 */
export function eventosDe(s: URLSearchParams) {
  const f = { vista: s.get('vista') ?? 'month', fecha: s.get('fecha') ?? '', desde: s.get('desde'), hasta: s.get('hasta'), estado: s.get('estado') ?? '',
    origen: s.get('origen') ?? '', medico: Number(s.get('medico')) || 0, buscar: (s.get('buscar') ?? '').trim().slice(0, 80) };
  return cacheCorta(`agenda:eventos:${JSON.stringify(f)}`, 5_000, () => eventos(f));
}
export const kpisHoy = () => cacheCorta(`agenda:kpis:${hoyRd()}`, 15_000, kpis);

/**
 * LAT-005: la Agenda al abrirse pedía 8 rutas (8 autenticaciones, 8 turnos de Next y del pool). Aquí van juntas y en
 * paralelo dentro del servidor. `insumos=AAAA-MM-DD` pide los insumos que faltan ese día y `tareas=1` las tareas de la
 * vista; cada parte revisa su permiso como su ruta propia (sin permiso → null, igual que la pantalla no la pediría).
 */
export async function pantallaAgenda(q: Quien, s: URLSearchParams): Promise<PantallaAgenda> {
  const p = (x: Parameters<typeof tienePermiso>[2]) => tienePermiso(q.claims.permisos, q.claims.rol, x);
  const insumos = s.get('insumos');
  const conTareas = s.get('tareas') === '1' && p('puede_ver_tareas');
  const [o, ev, k, pr, pap, falt] = await Promise.all([
    opciones(q), eventosDe(s), kpisHoy(), porRevisar(q), papeleraHoy(q),
    insumos && p('puede_ver_inventario') ? faltantesDia(insumos) : Promise.resolve(null),
  ]);
  let tareas: PantallaAgenda['tareas'] = null;
  if (conTareas) {
    // Mismo período que las citas de la vista (useTareasAgenda pide desde/hasta de la respuesta de eventos)
    const [desde, hasta] = [ev.desde, ev.hasta] as [string, string];
    tareas = await listarTareas(q, new URLSearchParams({ desde, hasta, vista: 'cargo' }));
  }
  return { opciones: o, eventos: ev, kpis: k, por_revisar: pr, papelera_hoy: pap, faltantes: falt, tareas };
}
