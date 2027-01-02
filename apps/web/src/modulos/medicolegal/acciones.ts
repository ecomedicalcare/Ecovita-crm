import type { FilaDl } from '@ecovita/shared';
import { abrirMenu, confirmar, toast } from '@/kit';
import { avisarPapelera } from '../papelera/deshacer';
import { aBase64 } from '../docmed/pdf/bytes';
import { enviar, pdfDatos, type FiltrosDl } from './api';
import { emitir, urlDoc } from './eventos';
import { bytesDl, descargarPdf, verPdf } from './pdf/archivo';
import { copiarTexto } from '@/lib/portapapeles';

/** DocAcciones de documentos_legales.js: menú ⋮, regenerar, revocar, anular, papelera, copiar enlace y correo con el PDF adjunto. */
export interface PermDl { crear: boolean; eliminar: boolean; plantillas: boolean }
const err = (e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo completar la acción.');
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
type Doc = Pick<FilaDl, 'id' | 'codigo' | 'estado' | 'estado_ef' | 'tipo_doc' | 'pac_completo' | 'pac_email'>;

export function menuDoc(btn: HTMLElement, x: Doc, p: PermDl, nav: (u: string) => void, enDetalle = false) {
  const vivo = x.estado === 'firmado' && x.estado_ef !== 'revocado', pend = x.estado === 'pendiente';
  abrirMenu(btn, [
    !enDetalle && { ico: 'panel-right', txt: 'Ver detalle', fn: () => emitir('detalle', x.id) },
    pend && p.crear && { ico: 'tablet', txt: 'Entregar al paciente', fn: () => nav(urlDoc(x.id, true)) },
    pend && p.crear && { ico: 'signature', txt: 'Firmar con el pad', fn: () => nav(urlDoc(x.id)) },
    !pend && { ico: 'eye', txt: 'Ver documento', fn: () => nav(urlDoc(x.id)) },
    !pend && { ico: 'file-text', txt: 'Abrir PDF', fn: () => void verPdf(x.id).catch(err) },
    !pend && { ico: 'download', txt: 'Descargar PDF', fn: () => { toast('live', 'Generando el PDF…', { ms: 2500 }); void descargarPdf(x.id).catch(err); } },
    !pend && { ico: 'mail', txt: 'Enviar por correo', fn: () => emitir('correo', { id: x.id, email: x.pac_email }) },
    !pend && p.crear && { ico: 'refresh-cw', txt: 'Regenerar PDF', fn: () => void regenerar(x.id) },
    (vivo || pend) && p.crear && '-',
    vivo && p.crear && { ico: 'undo-2', txt: 'Revocar consentimiento', fn: () => void revocar(x) },
    x.estado !== 'anulado' && p.crear && { ico: 'ban', txt: pend ? 'Cancelar (anular)' : 'Anular', danger: true, fn: () => void anular(x) },
    p.eliminar && '-',
    p.eliminar && { ico: 'trash-2', txt: 'Enviar a la papelera', danger: true, fn: () => void papelera([x.id], `${x.codigo} · ${x.tipo_doc}`) },
  ]);
}

/** Regenerar: vuelve a armar el PDF con el texto firmado (diseño actual) y lo abre; queda en la línea de tiempo. */
export async function regenerar(id: number) {
  toast('info', 'Regenerando el PDF…');
  try { await verPdf(id); await enviar('evento', { doc_id: id, tipo: 'regenerado' }); toast('ok', 'PDF regenerado con el diseño actual.'); } catch (e) { err(e); }
}

async function pedirMotivo(o: Record<string, unknown> & { obligatorio?: boolean }) {
  const { obligatorio, ...rest } = o;
  const r = await confirmar({ input: 'textarea', inputAttributes: { maxlength: '255', 'aria-label': 'Motivo' },
    inputValidator: (v: string) => (obligatorio && (!v || v.trim().length < 4) ? 'Escribe el motivo (mínimo 4 letras).' : null), ...rest });
  return r.isConfirmed ? String(r.value ?? '').trim() : null;
}
export async function revocar(x: Doc) {
  const m = await pedirMotivo({ icon: 'question', title: 'Revocar consentimiento', obligatorio: true,
    html: `<p class="m-0 mb-2 text-left text-sm leading-normal">${esc(x.pac_completo)} retira su consentimiento de <b>${esc(x.tipo_doc)}</b>. El documento no se borra: queda «revocado» con la fecha y el motivo, y el PDF lleva la marca.</p>`,
    inputPlaceholder: 'Lo que dijo el paciente (p. ej.: «No desea realizarse el estudio»)', confirmButtonText: 'Revocar', confirmButtonColor: '#7c3aed' });
  if (m === null) return;
  try { toast('ok', (await enviar('revocar', { doc_id: x.id, motivo: m })).msg); } catch (e) { err(e); }
}
export async function anular(x: Doc) {
  const m = await pedirMotivo({ icon: 'warning', title: x.estado === 'pendiente' ? '¿Cancelar este documento por firmar?' : '¿Anular el documento?',
    html: '<p class="m-0 mb-2 text-left text-sm leading-normal">Anular es para errores (paciente o documento equivocado). Si el paciente cambió de opinión, usa <b>Revocar</b>.</p>',
    inputPlaceholder: 'Motivo (opcional)', confirmButtonText: 'Anular', confirmButtonColor: '#dc2626' });
  if (m === null) return;
  try { toast('ok', (await enviar('anular', { doc_id: x.id, motivo: m })).msg); } catch (e) { err(e); }
}

/** Papelera: uno, varios o todo el filtro; con «Deshacer». */
export async function papelera(ids: number[], titulo = '', filtro: Partial<FiltrosDl> | null = null, total = 0) {
  const n = filtro ? total : ids.length;
  if (!n) { toast('info', 'No hay documentos en el filtro actual.'); return false; }
  const r = await confirmar({ icon: 'warning', title: n === 1 && !filtro ? '¿Enviar a la papelera?' : `¿Enviar ${n} documento(s) a la papelera?`,
    text: filtro ? 'Son TODOS los del filtro actual (no solo esta página).' : n === 1 && titulo ? `${titulo}. Se puede restaurar desde la Papelera.` : 'Se pueden restaurar desde la Papelera.',
    input: 'text', inputPlaceholder: 'Motivo (opcional)', inputAttributes: { maxlength: '300' }, confirmButtonText: filtro ? 'Sí, todos' : 'Sí, a la papelera', confirmButtonColor: '#dc2626' });
  if (!r.isConfirmed) return false;
  try {
    const motivo = String(r.value ?? '');
    const x = await enviar<{ msg: string; ids: number[] }>('papelera', filtro ? { ...filtro, todos: 1, page: '', per: '', motivo } : { ids, motivo });
    emitir('quitarSel', x.ids);
    avisarPapelera(x.msg, 'medico_legal', x.ids);
    return true;
  } catch (e) { err(e); return false; }
}

export async function copiar(url: string) {
  try { await copiarTexto(url); toast('ok', 'Enlace de verificación copiado.'); }
  // sin permiso del portapapeles: el enlace en un aviso del kit, seleccionable (antes, window.prompt nativo)
  catch { void confirmar({ title: 'Copia el enlace de verificación', input: 'text', inputValue: url, inputAttributes: { readonly: 'true', 'aria-label': 'Enlace de verificación' },
    showCancelButton: false, confirmButtonText: 'Listo', didOpen: (v) => v.querySelector('input')?.select() }); }
}

/** Correo: el navegador arma el PDF y la API lo envía adjunto (no se manda ningún enlace). */
export async function mandarCorreo(id: number, email: string) {
  const pdf = aBase64(await bytesDl(await pdfDatos(id)));
  return enviar('correo', { doc_id: id, email, pdf });
}
