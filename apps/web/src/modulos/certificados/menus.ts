import type { OpcionesCert } from '@ecovita/shared';
import { abrirMenu, toast } from '@/kit';
import { anularCert, copiarEnlace, emitirCert, descargarCert, enviarCorreoCert, enviarWhatsAppCert, papeleraCert, verCert } from './acciones';

/** Lo que la lista y el detalle le piden a la página (abrir modales y navegar). */
export interface AccCert {
  op: OpcionesCert;
  ir: (id: number) => void;
  editar: (id: number) => void;
  renovar: (id: number, numero: string) => void;
  traducir: (id: number) => void;
  evaluacion: (pacienteId: number, evalId?: number | null) => void;
}
export interface RefCert { id: number; numero: string; estado: string; qr_token: string; paciente_id: number; renovable: boolean; email?: string | null; tel?: string | null; eval?: number | null }
const err = (e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo completar la acción.');
export const ver = (id: number) => void verCert([id]).catch(err);
export const descargar = (id: number) => { toast('live', 'Generando PDF…', { ms: 2500 }); void descargarCert(id).catch(err); };

/** Menú ⋮ de cada fila (data-mas). */
export function menuFila(b: HTMLElement, c: RefCert, a: AccCert) {
  const activo = c.estado === 'activo', anulado = c.estado === 'anulado', borrador = c.estado === 'borrador', p = a.op.perm;
  abrirMenu(b, [
    { ico: 'eye', txt: 'Ver detalle', fn: () => a.ir(c.id) },
    borrador && p.crear && { ico: 'badge-check', txt: 'Emitir', fn: () => void emitirCert(c.id) },
    { ico: 'monitor', txt: 'Vista imprimible (HTML)', fn: () => ver(c.id) },
    { ico: 'download', txt: 'Descargar PDF', fn: () => descargar(c.id) },
    !borrador && { ico: 'link', txt: 'Copiar enlace de validación', fn: () => void copiarEnlace(c.qr_token) },
    activo && p.editar && { ico: 'languages', txt: 'Traducir', fn: () => a.traducir(c.id) },
    c.renovable && p.crear && { ico: 'refresh-cw', txt: 'Renovar', fn: () => a.renovar(c.id, c.numero) },
    !anulado && !borrador && { ico: 'mail', txt: 'Enviar por correo', fn: () => void enviarCorreoCert(c.id, '') },
    !anulado && !borrador && { ico: 'message-circle', txt: 'Enviar por WhatsApp', fn: () => void enviarWhatsAppCert(c.id, '') },
    // qr-2a (V5): el ticket de acceso al portal con los documentos de la visita
    !borrador && !anulado && { ico: 'qr-code', txt: 'Ticket de acceso al portal', fn: () => void import('../docmed/pdf/recibo').then((m) => m.abrirTicket('certificado', c.id)) },
    { ico: 'stethoscope', txt: 'Evaluación médica del paciente', fn: () => a.evaluacion(c.paciente_id) },
    ((!anulado && p.anular) || p.eliminar) && '-',
    !anulado && p.anular && { ico: 'ban', txt: 'Anular…', danger: true, fn: () => void anularCert(c.id, c.numero) },
    p.eliminar && { ico: 'trash-2', txt: 'Mover a la papelera…', danger: true, fn: () => void papeleraCert([c.id], c.numero) },
  ]);
}

/** Detalle: «Enviar» (correo / WhatsApp / copiar) y ⋮. */
export function menuEnviar(b: HTMLElement, c: RefCert) {
  abrirMenu(b, [
    { ico: 'mail', txt: `Por correo${c.email ? ` (${c.email})` : ''}`, fn: () => void enviarCorreoCert(c.id, c.email ?? '') },
    { ico: 'message-circle', txt: `Por WhatsApp${c.tel ? ` (${c.tel})` : ''}`, fn: () => void enviarWhatsAppCert(c.id, c.tel ?? '') },
    { ico: 'link', txt: 'Copiar enlace de validación', fn: () => void copiarEnlace(c.qr_token) },
  ]);
}
export function menuDetalle(b: HTMLElement, c: RefCert, a: AccCert, alBorrar: () => void) {
  const p = a.op.perm, anulado = c.estado === 'anulado';
  abrirMenu(b, [
    { ico: 'monitor', txt: 'Vista imprimible (HTML)', fn: () => ver(c.id) },
    { ico: 'download', txt: 'Descargar PDF', fn: () => descargar(c.id) },
    c.estado === 'activo' && p.editar && { ico: 'languages', txt: 'Traducir', fn: () => a.traducir(c.id) },
    !!c.eval && { ico: 'stethoscope', txt: 'Ver evaluación médica', fn: () => a.evaluacion(c.paciente_id, c.eval) },
    ((!anulado && p.anular) || p.eliminar) && '-',
    !anulado && p.anular && { ico: 'ban', txt: 'Anular…', danger: true, fn: () => void anularCert(c.id, c.numero) },
    p.eliminar && { ico: 'trash-2', txt: 'Mover a la papelera…', danger: true, fn: () => void papeleraCert([c.id], c.numero).then((ok) => ok && alBorrar()) },
  ]);
}
