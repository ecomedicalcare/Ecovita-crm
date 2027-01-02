import type { PermEmp } from '@ecovita/shared';
import { abrirMenu, confirmar, toast, type ItemMenu } from '@/kit';
import { pedirEnvio } from '../evaluaciones/envios/estado';
import { avisarPapelera } from '../papelera/deshacer';
import * as api from './api';

/** Acciones de una empresa (menú ⋯ del CRM): ver, evaluaciones, reporte, enviar, editar, activar/desactivar y papelera. */
export interface EmpMin { id: number; nombre: string; activo: boolean }

export async function alternar(e: EmpMin, alTerminar?: () => void) {
  if (e.activo) {
    const r = await confirmar({ title: `¿Desactivar «${e.nombre}»?`, text: 'No aparecerá para elegirla en evaluaciones nuevas. Sus datos se conservan.', icon: 'warning', confirmButtonText: 'Desactivar' });
    if (!r.isConfirmed) return;
  }
  try { toast('ok', (await api.activo(e.id)).mensaje); api.refrescar(); alTerminar?.(); } catch (x) { toast('error', (x as Error).message); }
}

export async function aPapelera(ids: number[], nombre: string | null, alTerminar?: () => void) {
  const r = await confirmar({
    title: nombre ? `¿Mover «${nombre}» a la papelera?` : `¿Mover ${ids.length} empresas a la papelera?`, icon: 'warning', input: 'text',
    inputPlaceholder: 'Motivo (opcional)', text: 'Sus pacientes y evaluaciones no se borran.', confirmButtonText: 'Mover a la papelera',
  });
  if (!r.isConfirmed) return;
  try { const x = await api.eliminar({ ids, motivo: String(r.value ?? '') }); avisarPapelera(x.mensaje, 'empresa', x.ids); api.refrescar(); alTerminar?.(); } catch (x) { toast('error', (x as Error).message); }
}

export function menuEmpresa(btn: HTMLElement, e: EmpMin, perm: PermEmp, o: { editar: () => void; ir: (ruta: string) => void; alCambiar?: () => void; enFicha?: boolean }) {
  const items: ItemMenu[] = [
    !o.enFicha && { ico: 'eye', txt: 'Ver ficha', fn: () => o.ir(`/empresas/${e.id}`) },
    perm.evaluaciones && { ico: 'stethoscope', txt: 'Ver sus evaluaciones', fn: () => o.ir(`/evaluacion_medica?empresa=${e.id}`) },
    perm.reporte && { ico: 'chart-column', txt: 'Reporte de salud de la empresa', href: api.reporteRuta(e.id) },
    perm.correo && { ico: 'mail', txt: 'Enviar evaluaciones por correo', fn: () => pedirEnvio({ tipo: 'empresas', origen: { todo: true, f: { empresa: String(e.id) } } }) },
    perm.editar && '-',
    perm.editar && { ico: 'pencil', txt: 'Editar', fn: o.editar },
    perm.editar && { ico: e.activo ? 'circle-pause' : 'circle-play', txt: e.activo ? 'Desactivar' : 'Activar', fn: () => void alternar(e, o.alCambiar) },
    perm.eliminar && '-',
    perm.eliminar && { ico: 'trash-2', txt: 'Mover a la papelera', danger: true, fn: () => void aPapelera([e.id], e.nombre, o.alCambiar) },
  ];
  abrirMenu(btn, items);
}
