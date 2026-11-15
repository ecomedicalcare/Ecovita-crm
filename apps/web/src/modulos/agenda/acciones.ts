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

export async function ejecutar(c: CitaAgenda, a: AccionCita, irRegistro: (citaId: number) => void) {
  try {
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
