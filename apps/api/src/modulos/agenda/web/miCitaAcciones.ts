import { HORA_OCUPADA, MiCitaAccionSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno, type Cliente } from '@/lib/pg';
import { registrarLog } from '../../perfil/registro';
import { avisarCambio } from '../avisos/cambio';
import { avisarEstado } from '../avisos/disparos';
import { fechaCorta, horaCorta } from '../avisos/plantillas';
import { candadoDia, conflicto, revisarHorario } from '../disponibilidad';
import { idDeToken } from './enlace';
import { filaCita, motivoBloqueo, type FilaCita } from './miCita';
import { avisarAdmin, revisarDia, revisarTope } from './reserva';

/**
 * Cambiar o cancelar la cita desde el enlace del correo (lim-3b, Carlos 10-dic-2026). Las mismas reglas que la reserva:
 * el rango de días, el horario de la clínica, el tope del día y que no choque con otra cita (mismo médico, sala o equipo).
 * Si la hora elegida ya está ocupada, responde 409 con el aviso `HORA_OCUPADA`. Queda en el historial de la cita y en la
 * bitácora, y avisa al paciente (correo según Configuraciones) y a la administración.
 */
const err = (m: string, s = 422, c = 'validacion') => new HttpError(s, m, c);

async function bloquear(id: number, c: Cliente): Promise<FilaCita> {
  const f = await filaCita(id, c);
  if (!f) throw err('El enlace no es válido o ya no existe.', 404, 'no_encontrado');
  const m = await motivoBloqueo(f, c);
  if (m) throw err(m, 409, 'bloqueada');
  return f;
}

const historial = (c: Cliente, id: number, accion: string, e1: string | null, e2: string | null, t: string) =>
  ej(
    `INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_anterior, estado_nuevo, comentario, fecha_cambio) VALUES (:c, NULL, :a, :e1, :e2, :t, now())`,
    { c: id, a: accion, e1, e2, t },
    c,
  );

export async function accionMiCita(i: unknown, ip: string, ua: string, desde = 'el enlace de su correo') {
  const p = MiCitaAccionSchema.safeParse(i);
  if (!p.success) throw err([...new Set(p.error.issues.map((x) => x.message))].join('\n'));
  const id = idDeToken(p.data.c);
  return p.data.accion === 'cancelar' ? cancelar(id, ip, ua, desde) : cambiar(id, p.data.fecha, p.data.hora, ip, ua, desde);
}

async function cancelar(id: number, ip: string, ua: string, desde: string) {
  const f = await tx(async (c) => {
    const f = await bloquear(id, c);
    await ej(`UPDATE agenda.citas SET estado = 'cancelada', fecha_actualizacion = now() WHERE id = :id`, { id }, c);
    await historial(
      c,
      id,
      'cambiar_estado',
      f.estado,
      'cancelada',
      `Cancelada por el paciente desde ${desde}`,
    );
    return f;
  });
  await registrarLog(
    0,
    'cita_web_cancelar',
    'agenda',
    `Cita #${id} cancelada por el paciente desde ${desde}`,
    { ip, ua },
    { referencia: id },
  );
  void (async () => {
    try {
      await avisarEstado(id, 'cancelada', f.estado);
      await avisarAdmin(
        id,
        `❌ Cita cancelada por el paciente — ${f.nombre}`,
        `❌ CITA CANCELADA POR EL PACIENTE\n\nID: #${id}\nNombre: ${f.nombre}\nServicio: ${f.servicio}\nEra: ${fechaCorta(f.inicio)} ${horaCorta(f.inicio)}`,
      );
    } catch (e) {
      console.error('[mi cita] avisos', (e as Error).message);
    }
  })();
  return { ok: true as const, estado: 'cancelada', msg: 'Tu cita quedó cancelada.' };
}

export const MAX_CAMBIOS_PACIENTE = 3;
async function cambiar(id: number, fecha: string, hora: string, ip: string, ua: string, desde: string) {
  const inicio = `${fecha} ${hora}`;
  const dia = await revisarDia(fecha);
  if (dia.length) throw err(dia.join('\n'));
  const f0 = await filaCita(id);
  if (!f0) throw err('El enlace no es válido o ya no existe.', 404, 'no_encontrado');
  if (f0.inicio === inicio) throw err('Esa ya es la hora de tu cita. Elige otro día u otra hora.');
  const fuera = await revisarHorario(inicio, f0.dur, f0.meds);
  if (fuera) throw err(`${fuera}. Elige otra hora.`);
  // SEG-AG-008: como máximo MAX_CAMBIOS_PACIENTE cambios por cita, sumando el enlace y el chat (cada uno manda correos)
  const hechos = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.historial_citas WHERE cita_id = :id AND accion = 'mover' AND usuario_id IS NULL
      AND comentario LIKE '%(el paciente, desde %'`, { id });
  if ((hechos?.n ?? 0) >= MAX_CAMBIOS_PACIENTE) throw err(`Ya cambió esta cita ${MAX_CAMBIOS_PACIENTE} veces. Para otro cambio, llame a la clínica.`, 429, 'limite');
  const f = await tx(async (c) => {
    await candadoDia(c, fecha); // el mismo candado del día que la Agenda y la reserva web
    const f = await bloquear(id, c);
    if (f.inicio.slice(0, 10) !== fecha) await revisarTope(c, fecha);
    if (await conflicto(inicio, f.dur, f.meds, id, c, f.recs)) throw err(HORA_OCUPADA, 409, 'ocupada');
    await ej(
      `UPDATE agenda.citas SET fecha = (:f || ':00')::timestamp, fecha_actualizacion = now() WHERE id = :id`,
      { f: inicio, id },
      c,
    );
    // Los recordatorios ya enviados eran para la hora vieja: se vuelven a enviar para la nueva
    await ej(
      'UPDATE agenda.cita_recordatorios SET deleted_at = now() WHERE cita_id = :id AND deleted_at IS NULL',
      { id },
      c,
    );
    await historial(c, id, 'mover', null, null, `${f.inicio} → ${inicio} (el paciente, desde ${desde})`);
    return f;
  });
  await registrarLog(
    0,
    'cita_web_mover',
    'agenda',
    `Cita #${id} cambiada por el paciente de ${f.inicio} a ${inicio}`,
    { ip, ua },
    { referencia: id },
  );
  void (async () => {
    try {
      await avisarCambio(id, f.inicio); // doc-5b: la plantilla Cambio de cita (antes: la confirmación)
      await avisarAdmin(
        id,
        `🔁 Cita cambiada por el paciente — ${f.nombre}`,
        `🔁 CITA CAMBIADA POR EL PACIENTE\n\nID: #${id}\nNombre: ${f.nombre}\nServicio: ${f.servicio}\nAntes: ${fechaCorta(f.inicio)} ${horaCorta(f.inicio)}\nAhora: ${fechaCorta(inicio)} ${horaCorta(inicio)}`,
      );
    } catch (e) {
      console.error('[mi cita] avisos', (e as Error).message);
    }
  })();
  return { ok: true as const, estado: f.estado, fecha, hora, msg: 'Listo: tu cita quedó en el nuevo día y hora.' };
}
