import type { CitaAgenda } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { enviar, ticket } from './api';
import type { PedidoCobro } from './cobro/ModalCobro';
import { verRecibo } from './cobro/verRecibo';
import { imprimirTicket } from './imprimir';
import type { AccionCita } from './Detalle';
import { dinero } from './util';
import { ErrorApi } from '@/lib/api';
import { atenderSinFactura } from './sinFactura';
import { ahoraRd, parchearCita, revertirCitas } from './optimista';

/**
 * Acciones sobre una cita con las confirmaciones del CRM: cancelar y «no se presentó» preguntan; completar una cita con
 * costo sin cobrar ofrece «Cobrar y completar». Cobrar / corregir abren el modal de cobro; anular pide el motivo.
 */
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!);
const fallo = (e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo conectar con el servidor.');

export interface Manos { irRegistro: (citaId: number) => void; editar: (id: number) => void; cerrar: () => void; cobrar: (p: PedidoCobro) => void; sinFactura?: boolean }

export async function ejecutar(c: CitaAgenda, a: AccionCita, h: Manos) {
  const { irRegistro, cerrar } = h;
  try {
    if (a === 'editar') return h.editar(c.id);
    if (a === 'cobrar' || a === 'corregir_cobro') return h.cobrar({ cita: c, modo: a === 'cobrar' ? 'cobrar' : 'corregir' });
    if (a === 'recibo') return void verRecibo(c.id);
    if (a === 'ticket') return imprimirTicket(await ticket(c.id));
    if (a === 'acceso') return void (await import('../docmed/pdf/recibo')).abrirTicket('cita', c.id);
    if (a === 'anular_cobro') {
      const x = await confirmar({ title: `¿Anular el cobro de ${c.nombre.split(/\s+/).slice(0, 2).join(' ')}?`, icon: 'warning', input: 'text', inputPlaceholder: 'Motivo (obligatorio)', confirmButtonText: 'Anular cobro',
        confirmButtonColor: 'danger', html: `<b>${esc(c.nombre)}</b> · ${dinero(c.monto_pagado ?? c.costo_final)}<br><small>El asiento se cancela y el dinero sale de la caja o el banco.</small>`,
        inputValidator: (v: string) => (String(v ?? '').trim().length < 4 ? 'Escribe el motivo (mínimo 4 caracteres).' : undefined) });
      if (!x.isConfirmed) return;
      return toast('ok', (await enviar('anular_cobro', { id: c.id, motivo: String(x.value ?? '').trim() })).msg);
    }
    if (a === 'papelera') {
      const x = await confirmar({ title: '¿Mandar la cita a la papelera?', icon: 'warning', input: 'text', inputPlaceholder: 'Motivo (opcional)', confirmButtonText: 'Mandar a la papelera',
        confirmButtonColor: 'danger', html: `<b>${esc(c.nombre)}</b><br><small>Sale de la agenda; se puede deshacer.</small>` });
      if (!x.isConfirmed) return;
      cerrar(); // antes de enviar: así el detalle no vuelve a pedir una cita que ya no está
      const r = await enviar('eliminar', { id: c.id, motivo: String(x.value ?? '') });
      return toast('ok', r.msg, { accion: { txt: 'Deshacer', fn: () => void enviar('restaurar', { id: c.id }).then((y) => toast('ok', y.msg)).catch(fallo) }, ms: 9000 });
    }
    // ag-1d: «esta y las siguientes» de una serie (solo las pendientes o confirmadas sin cobrar)
    if (a === 'serie_cancelar') {
      const x = await confirmar({ title: '¿Cancelar esta y las siguientes?', icon: 'warning', confirmButtonText: 'Cancelar las citas', confirmButtonColor: 'danger',
        html: `<b>${esc(c.nombre)}</b><br><small>Se cancelan esta cita y las que siguen en la serie (las cobradas o con factura no se tocan).</small>` });
      if (!x.isConfirmed) return;
      cerrar();
      return toast('ok', (await enviar('serie_accion', { id: c.id, accion: 'cancelar' })).msg);
    }
    if (a === 'serie_mover') {
      const x = await confirmar({ title: 'Mover esta y las siguientes', icon: 'question', input: 'datetime-local', inputValue: c.fecha.slice(0, 16).replace(' ', 'T'), confirmButtonText: 'Mover',
        html: '<small>Cada cita de la serie se corre los mismos días y queda a la nueva hora. Las que choquen o caigan fuera de horario no se mueven.</small>',
        inputValidator: (v: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(v ?? '')) ? undefined : 'Elige la fecha y la hora.') });
      if (!x.isConfirmed) return;
      const v = String(x.value);
      cerrar();
      const r = await enviar<{ ok: true; msg: string; omitidas: string[] }>('serie_accion', { id: c.id, accion: 'mover', fecha: v.slice(0, 10), hora: v.slice(11, 16) });
      return toast(r.omitidas.length ? 'warn' : 'ok', r.msg, { ms: r.omitidas.length ? 10_000 : 4000 });
    }
    if (a === 'llegada' || a === 'atencion' || a === 'deshacer') {
      // LAT-018: «Llegó» y «En atención» se ven al instante (el turno llega con la respuesta)
      if (a === 'llegada') parchearCita(c.id, { hora_llegada: ahoraRd() });
      if (a === 'atencion') parchearCita(c.id, { hora_inicio_atencion: ahoraRd() });
      const r = await enviar('flujo', { id: c.id, paso: a });
      return toast('ok', r.msg);
    }
    if (a === 'llamar') {
      const r = await enviar('llamar', { id: c.id });
      return toast('ok', r.msg);
    }
    let notificarNoShow = true;
    if (a === 'cancelada' || a === 'no_show') {
      const x = await confirmar({
        title: a === 'cancelada' ? '¿Cancelar la cita?' : '¿Marcar que no se presentó?', icon: 'warning',
        html: `<b>${esc(c.nombre)}</b>${a === 'no_show' ? '<br><small>Es distinto de cancelar con anticipación: cuenta para la tasa de inasistencia.</small>' : ''}`,
        confirmButtonText: a === 'cancelada' ? 'Sí, cancelar' : 'Sí, no se presentó',
        // «No se presentó»: correo cortés que invita a reagendar (se puede no enviar en este caso)
        ...(a === 'no_show' && c.email ? { input: 'checkbox' as const, inputValue: 1, inputPlaceholder: 'Enviarle un correo cortés para reagendar' } : {}),
      });
      if (!x.isConfirmed) return;
      if (a === 'no_show') notificarNoShow = !!c.email && Number(x.value) === 1;
    }
    if (a === 'completada' && (c.costo_final ?? 0) > 0 && !c.pagado) {
      const x = await confirmar({
        title: 'Completar sin cobrar', icon: 'question', showDenyButton: true,
        html: `La cita tiene un costo de <b>${dinero(c.costo_final)}</b> y no está cobrada.`,
        confirmButtonText: 'Completar sin cobrar', denyButtonText: 'Cobrar y completar', denyButtonColor: '#16a34a',
      });
      if (x.isDenied) return h.cobrar({ cita: c, modo: 'cobrar', completar: true });
      if (!x.isConfirmed) return;
    }
    type R = { ok: true; msg: string; sin_paciente?: boolean; noshow_email?: string | null; ars_aviso?: string | null };
    let r: R;
    try { r = await enviar<R>('estado', { id: c.id, estado: a, notificar_noshow: notificarNoShow }); }
    catch (e) { // fin-13e: «Factura primero» → con el permiso, ofrecer atender sin factura (urgencia, con motivo)
      if (!(a === 'completada' && h.sinFactura && e instanceof ErrorApi && e.codigo === 'factura_primero')) throw e;
      const s = await atenderSinFactura(c, e.message);
      if (!s) return;
      r = s;
    }
    const extra = r.noshow_email === 'enviado' ? ' Se le envió un correo para reagendar.' : r.noshow_email === 'error' ? ' No se pudo enviar el correo.' : '';
    if (r.ars_aviso) toast('warn', r.ars_aviso, { ms: 9000 });
    toast('ok', r.msg + extra, r.sin_paciente ? { accion: { txt: 'Registrar paciente', fn: () => irRegistro(c.id) }, ms: 9000 } : {});
  } catch (e) { revertirCitas(); fallo(e); }
}

/**
 * Reagendar al arrastrar (y cambiar de médico en la vista Médicos) o cambiar la duración al estirar. Si choca con otra
 * cita, pregunta. Al terminar, el aviso trae «Deshacer» (vuelve a la hora, médico y duración de antes).
 */
export async function moverCita(c: CitaAgenda, fecha: string, hora: string, medico: number | null, o: { duracion?: number; forzar?: boolean; deshacer?: boolean; sobrecupo?: boolean; avisar?: boolean } = {}): Promise<boolean> {
  try {
    // doc-5b: si cambia el día o la hora y la cita tiene cómo avisar, «Avisar al paciente» (marcada de entrada)
    const avisar = o.avisar ?? (await preguntarAviso(c, fecha, hora));
    if (avisar === null) return false;
    // LAT-018: la cita se ve en su nuevo lugar al soltarla; si choca o falla, vuelve
    parchearCita(c.id, { fecha: `${fecha} ${hora.slice(0, 5)}:00`, hora: hora.slice(0, 5), ...(medico != null ? { medico_id: medico } : {}),
      ...(o.duracion != null ? { duracion: o.duracion, duracion_manual: o.duracion } : {}) });
    const r = await enviar<{ ok: boolean; msg: string }>('mover', { id: c.id, fecha: `${fecha} ${hora}`, medico_id: medico ?? '', duracion: o.duracion ?? '', forzar: !!o.forzar, avisar });
    if (r.ok) {
      if (!o.deshacer) toast('ok', r.msg, { ms: 8000, accion: { txt: 'Deshacer', fn: () => void moverCita(c, c.fecha.slice(0, 10), c.hora ?? '00:00', c.medico_id,
        { duracion: o.duracion != null ? c.duracion_manual ?? c.duracion : undefined, forzar: !!o.sobrecupo, deshacer: true, sobrecupo: o.sobrecupo, avisar }) } });
      else toast('ok', 'Listo: la cita volvió a como estaba.');
      return true;
    }
    revertirCitas();
    // ag-1a / A5: mover o cambiar la duración de todos modos (sobrecupo) solo con el permiso «Agendar sobrecupo»
    if (!o.sobrecupo) { toast('warn', `${r.msg} Elige otro horario.`); return false; }
    const x = await confirmar({ title: 'Ese horario no está libre', icon: 'warning', html: esc(r.msg), confirmButtonText: o.duracion ? 'Cambiar de todos modos' : 'Mover de todos modos', cancelButtonText: 'Dejarla como estaba' });
    return x.isConfirmed ? moverCita(c, fecha, hora, medico, { ...o, forzar: true, avisar }) : false;
  } catch (e) { revertirCitas(); fallo(e); return false; }
}

/**
 * doc-5b: al arrastrar una cita a otro día u hora, la confirmación con la casilla «Avisar al paciente» marcada de entrada
 * (el aviso «Cambio de cita»). Sin cambio de hora o sin correo ni teléfono, no pregunta. null = la dejó como estaba.
 */
async function preguntarAviso(c: CitaAgenda, fecha: string, hora: string): Promise<boolean | null> {
  if (`${fecha} ${hora.slice(0, 5)}` === `${c.fecha.slice(0, 10)} ${(c.hora ?? '').slice(0, 5)}` || !(c.email || c.telefono)) return false;
  const x = await confirmar({
    title: '¿Mover la cita?', icon: 'question', html: `${esc(c.nombre)} pasa al ${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)} a las ${hora.slice(0, 5)}.`,
    input: 'checkbox', inputValue: 1, inputPlaceholder: 'Avisar al paciente (correo, y SMS o WhatsApp si están activos)',
    confirmButtonText: 'Mover', cancelButtonText: 'Dejarla como estaba', focusCancel: false,
  });
  return x.isConfirmed ? Number(x.value) === 1 : null;
}
