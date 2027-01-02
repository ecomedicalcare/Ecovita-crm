import type { ArticuloInv } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { avisarPapelera } from '../papelera/deshacer';
import { enviar } from './api';
import { cant, err } from './util';

/** Acciones con confirmación: papelera (solo en cero, E5), estatus y revertir un movimiento (con motivo, E4). */
const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function eliminar(ids: number[], nombre?: string): Promise<boolean> {
  const r = await confirmar({ icon: 'warning', title: ids.length === 1 ? '¿Enviar el artículo a la papelera?' : `¿Enviar ${ids.length} artículos a la papelera?`,
    html: `${nombre ? `<b>${esc(nombre)}</b><br>` : ''}Su historial de movimientos se conserva.<br><small>Los que tengan existencias no se eliminan: primero regístrales una salida por merma, vencido o ajuste.</small>`,
    confirmButtonText: 'Sí, enviar a la papelera', confirmButtonColor: '#dc2626' });
  if (!r.isConfirmed) return false;
  try { const x = await enviar<{ msg: string; ids: number[]; con_stock: number }>('eliminar', { ids }); avisarPapelera(x.msg, 'articulo', x.ids, { aviso: x.con_stock ? 'warn' : 'ok' }); return true; }
  catch (e) { toast('error', err(e, 'No se pudo eliminar.')); return false; }
}

export async function estatus(a: ArticuloInv, e: string): Promise<boolean> {
  if (e !== 'activo' && !(await confirmar({ icon: 'question', title: '¿Desactivar el artículo?', html: `<b>${esc(a.nombre)}</b> deja de aparecer al registrar entradas y salidas.${a.stock_actual > 0 ? `<br><small>Todavía tiene ${cant(a.stock_actual)} ${esc(a.unidad)}.</small>` : ''}`,
    confirmButtonText: 'Desactivar' })).isConfirmed) return false;
  try { toast('ok', (await enviar('estatus', { id: a.id, estatus: e })).msg); return true; } catch (x) { toast('error', err(x)); return false; }
}

export async function revertir(m: { id: number; tipo: string; cantidad: number; grupo: string; nombre: string }): Promise<boolean> {
  const r = await confirmar({ icon: 'warning', title: '¿Revertir este movimiento?', input: 'text', inputPlaceholder: 'Motivo (queda en el kardex)', inputAttributes: { maxlength: '300' },
    html: `${m.tipo === 'entrada' ? 'Entrada' : 'Salida'} ${esc(m.grupo || `#${m.id}`)} · <b>${esc(m.nombre)}</b> · ${cant(m.cantidad)}<br><small>Se registra un ajuste contrario al costo original. No se borra nada.</small>`,
    confirmButtonText: 'Revertir', confirmButtonColor: '#dc2626', inputValidator: (v: string) => (v?.trim() ? null : 'Escribe el motivo.') });
  if (!r.isConfirmed) return false;
  try { toast('ok', (await enviar('revertir', { id: m.id, motivo: String(r.value ?? '') })).msg); return true; } catch (x) { toast('error', err(x, 'No se pudo revertir.')); return false; }
}
