import type { CitaAgenda } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { enCrm, enviar } from './api';
import type { AccionCita } from './Detalle';
import { dinero } from './util';

/**
 * Acciones sobre una cita con las confirmaciones del CRM: cancelar y «no se presentó» preguntan; completar una cita con
 * costo sin cobrar avisa que el cobro (con su asiento) todavía se hace en la Agenda del CRM.
 */
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!);
const fallo = (e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo conectar con el servidor.');

export async function ejecutar(c: CitaAgenda, a: AccionCita, irRegistro: (citaId: number) => void, editar: (id: number) => void, cerrar: () => void) {
  try {
    if (a === 'editar') return editar(c.id);
    if (a === 'papelera') {
      const x = await confirmar({ title: '¿Mandar la cita a la papelera?', icon: 'warning', input: 'text', inputPlaceholder: 'Motivo (opcional)', confirmButtonText: 'Mandar a la papelera',
        confirmButtonColor: '#dc2626', html: `<b>${esc(c.nombre)}</b><br><small>Sale de la agenda; se puede deshacer.</small>` });
      if (!x.isConfirmed) return;
      cerrar(); // antes de enviar: así el detalle no vuelve a pedir una cita que ya no está
      const r = await enviar('eliminar', { id: c.id, motivo: String(x.value ?? '') });
      return toast('ok', r.msg, { accion: { txt: 'Deshacer', fn: () => void enviar('restaurar', { id: c.id }).then((y) => toast('ok', y.msg)).catch(fallo) }, ms: 9000 });
    }
    if (a === 'llegada' || a === 'atencion' || a === 'deshacer') {
      const r = await enviar('flujo', { id: c.id, paso: a });
      return toast('ok', r.msg);
    }
    if (a === 'llamar') {
      const r = await enviar('llamar', { id: c.id });
      return toast('ok', r.msg);
    }
    if (a === 'cancelada' || a === 'no_show') {
      const x = await confirmar({
        title: a === 'cancelada' ? '¿Cancelar la cita?' : '¿Marcar que no se presentó?', icon: 'warning',
        html: `<b>${esc(c.nombre)}</b>${a === 'no_show' ? '<br><small>Es distinto de cancelar con anticipación: cuenta para la tasa de inasistencia.</small>' : ''}`,
        confirmButtonText: a === 'cancelada' ? 'Sí, cancelar' : 'Sí, no se presentó',
      });
      if (!x.isConfirmed) return;
    }
    if (a === 'completada' && (c.costo_final ?? 0) > 0 && !c.pagado) {
      const x = await confirmar({
        title: 'Completar sin cobrar', icon: 'question', showDenyButton: true,
        html: `La cita tiene un costo de <b>${dinero(c.costo_final)}</b> y no está cobrada.<br><small>El cobro (con su asiento contable) todavía se registra en la Agenda del CRM.</small>`,
        confirmButtonText: 'Completar sin cobrar', denyButtonText: 'Cobrar en el CRM',
      });
      if (x.isDenied) return void window.open(enCrm.agenda(), '_blank', 'noopener');
      if (!x.isConfirmed) return;
    }
    const r = await enviar<{ ok: true; msg: string; sin_paciente: boolean }>('estado', { id: c.id, estado: a });
    toast('ok', r.msg, r.sin_paciente ? { accion: { txt: 'Registrar paciente', fn: () => irRegistro(c.id) }, ms: 9000 } : {});
  } catch (e) { fallo(e); }
}

/** Reagendar al arrastrar (y cambiar de médico en la vista Médicos). Si choca con otra cita, pregunta. */
export async function moverCita(c: CitaAgenda, fecha: string, hora: string, medico: number | null, forzar = false): Promise<void> {
  try {
    const r = await enviar<{ ok: boolean; msg: string }>('mover', { id: c.id, fecha: `${fecha} ${hora}`, medico_id: medico ?? '', forzar });
    if (r.ok) return toast('ok', r.msg);
    const x = await confirmar({ title: 'Ese horario está ocupado', icon: 'warning', html: esc(r.msg), confirmButtonText: 'Mover de todos modos', cancelButtonText: 'Dejarla donde estaba' });
    if (x.isConfirmed) return moverCita(c, fecha, hora, medico, true);
  } catch (e) { fallo(e); }
}
