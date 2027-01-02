import type { FilaPacs, OpcionesPacs } from '@ecovita/shared';
import { abrirMenu, confirmar, nf, toast } from '@/kit';
import { avisarPapelera } from '../papelera/deshacer';
import { apiBlob } from '@/lib/api';
import { abrir, enviar, rutas } from './api';
import * as pdf from './pdf';
import { abrirEnvio } from './envio/host';

/**
 * Acciones de un estudio (PacsSeleccion y menuFila de pacs.js): cancelar (con motivo), reabrir, eliminar a la
 * papelera (uno o la selección) y el menú ⋯ de la fila. Visor, informe, PDF y envío son de Ecognia; antes abrían el CRM
 * hasta que esas rondas se migren.
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ROJO = '#dc2626';

export async function cancelarEstudio(e: { id: number; numero: string }) {
  const r = await confirmar({ title: '¿Cancelar este estudio?', html: `<b>${esc(e.numero)}</b> quedará como «Cancelado» en la lista y podrás reabrirlo cuando quieras. No va a la papelera.`,
    input: 'text', inputPlaceholder: 'Motivo (opcional)', icon: 'warning', confirmButtonText: 'Cancelar estudio', confirmButtonColor: '#d97706', cancelButtonText: 'Volver' });
  if (!r.isConfirmed) return false;
  try { await enviar('cancelar', { estudio_id: e.id, motivo: String(r.value ?? '') }); toast('ok', 'Estudio cancelado'); return true; }
  catch (x) { toast('error', (x as Error).message); return false; }
}

export async function reabrirEstudio(id: number) {
  const r = await confirmar({ icon: 'question', title: '¿Reabrir este estudio?', text: 'Volverá a un estado activo para continuar con sus imágenes o su informe.', confirmButtonText: 'Reabrir' });
  if (!r.isConfirmed) return false;
  try { const d = await enviar<{ msg: string }>('reabrir', { estudio_id: id }); toast('ok', d.msg || 'Estudio reabierto'); return true; }
  catch (x) { toast('error', (x as Error).message); return false; }
}

export async function eliminarEstudios(ids: number[], titulo?: string) {
  if (!ids.length) return false;
  if (ids.length > 200) { toast('warn', 'Máximo 200 estudios por operación. Quita algunos de la selección.'); return false; }
  const uno = ids.length === 1;
  const r = await confirmar({ title: uno ? '¿Eliminar este estudio?' : `¿Eliminar ${nf(ids.length)} estudios?`,
    html: `${titulo ? `<b>${esc(titulo)}</b><br>` : ''}Se ${uno ? 'enviará' : 'enviarán'} a la papelera con sus imágenes e informe. Podrás restaurar${uno ? 'lo' : 'los'} desde la Papelera.`,
    icon: 'warning', confirmButtonText: 'Enviar a la papelera', confirmButtonColor: ROJO });
  if (!r.isConfirmed) return false;
  try {
    const d = await enviar<{ msg: string; ids: number[] }>('eliminar', { ids }, uno ? ids[0] : undefined);
    avisarPapelera(d.msg, 'estudio_pacs', d.ids);
    return true;
  } catch (x) { toast('error', (x as Error).message); return false; }
}

/** Descarga por la API (con sesión) y la entrega como archivo. */
export async function descargar(url: string, nombre: string) {
  try {
    const b = await apiBlob(url), u = URL.createObjectURL(b), a = Object.assign(document.createElement('a'), { href: u, download: nombre });
    document.body.append(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(u), 4000);
    return true;
  } catch (x) { toast('error', (x as Error).message); return false; }
}

interface Abrir { rapida: () => void; historia: () => void; cambio: () => void }
/** Menú ⋯ de la fila. */
export function menuFila(btn: HTMLElement, e: FilaPacs, op: OpcionesPacs, a: Abrir) {
  const fin = e.informe?.estado === 'final', activo = !['cancelado', 'entregado'].includes(e.estado), p = op.perm;
  abrirMenu(btn, [
    { ico: 'scan-eye', txt: 'Vista rápida', fn: a.rapida },
    { ico: 'history', txt: 'Ver historial del paciente', fn: a.historia },
    { ico: 'monitor', txt: 'Abrir visor', href: rutas.ver(e.id) },
    p.crear && { ico: 'file-plus-2', txt: 'Nuevo estudio para este paciente', href: rutas.nuevo(e.paciente_id) },
    p.informar && e.estado !== 'cancelado' && { ico: e.informe ? 'file-text' : 'signature', txt: e.informe ? (fin ? 'Ver informe' : 'Continuar informe') : 'Crear informe', href: rutas.informe(e.id) },
    !!e.informe && '-',
    !!e.informe && { ico: 'file-text', txt: 'Ver PDF', fn: () => pdf.verPdf(e.id) },
    fin && { ico: 'file-down', txt: 'Descargar PDF', fn: () => pdf.descargarPdf(e.id) },
    fin && p.informar && { ico: 'send', txt: 'Enviar al paciente', fn: () => abrirEnvio(e.id, a.cambio) },
    (p.eliminar || p.editar) && '-',
    p.eliminar && activo && { ico: 'ban', txt: 'Cancelar estudio', fn: () => void cancelarEstudio(e).then((ok) => ok && a.cambio()) },
    p.editar && e.estado === 'cancelado' && { ico: 'lock-open', txt: 'Reabrir estudio', fn: () => void reabrirEstudio(e.id).then((ok) => ok && a.cambio()) },
    p.eliminar && { ico: 'trash-2', txt: 'Enviar a la papelera', danger: true, fn: () => void eliminarEstudios([e.id], `${e.numero} · ${e.paciente.nombre} ${e.paciente.apellido}`).then((ok) => ok && a.cambio()) },
  ]);
}
