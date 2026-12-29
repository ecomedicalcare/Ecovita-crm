import type { HorasReserva, MiCita } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../../acceso/config';
import { ahoraRd, duraciones, facturaVigente, pagada } from '../comun';
import { SQL_DUR, disponibilidad } from '../disponibilidad';
import { idDeToken } from './enlace';
import { configReserva } from './publico';
import { normalizarFecha, revisarDia } from './reserva';

/**
 * «Mi cita» (lim-3b): lo que ve el paciente con el enlace de su correo y las horas para cambiarla. Solo su primer nombre,
 * el servicio, el día, la hora y el estado; de las demás citas, solo si una hora está libre u ocupada.
 */
export interface FilaCita {
  id: number;
  estado: string;
  inicio: string;
  nombre: string;
  servicio: string;
  dur: number;
  meds: number[];
  recs: number[];
  pagada: boolean;
}

/** La cita con lo necesario para cambiarla. Con `c`, la bloquea (FOR UPDATE) dentro de la transacción. */
export async function filaCita(id: number, c?: Cliente): Promise<FilaCita | null> {
  const d = await duraciones();
  const r = await uno<Record<string, unknown>>(
    `SELECT c.id::int AS id, c.estado, to_char(c.fecha, 'YYYY-MM-DD HH24:MI') AS inicio, c.pagado_at, c.asiento_id, c.metodo_pago_id,
      coalesce(nullif(trim(c.nombre), ''), trim(coalesce(c.paciente_nombre, '') || ' ' || coalesce(c.paciente_apellido, ''))) AS nombre,
      coalesce((SELECT string_agg(e.estudio, ', ' ORDER BY e.orden, e.id) FROM agenda.cita_estudios e WHERE e.cita_id = c.id AND e.deleted_at IS NULL), c.estudio, '') AS servicio,
      (${SQL_DUR})::int AS dur,
      array_remove(ARRAY[c.medico_id] || ARRAY(SELECT e.medico_id FROM agenda.cita_estudios e WHERE e.cita_id = c.id AND e.deleted_at IS NULL), NULL)::int[] AS meds,
      ARRAY(SELECT e.recurso_id FROM agenda.cita_estudios e WHERE e.cita_id = c.id AND e.deleted_at IS NULL AND e.recurso_id IS NOT NULL)::int[] AS recs
    FROM agenda.citas c WHERE c.id = :id AND c.deleted_at IS NULL${c ? ' FOR UPDATE OF c' : ''}`,
    { id, extra: d.extra, glob: d.duracion },
    c,
  );
  if (!r) return null;
  return {
    id,
    estado: String(r.estado),
    inicio: String(r.inicio),
    nombre: String(r.nombre ?? ''),
    servicio: String(r.servicio ?? ''),
    dur: Number(r.dur) || 30,
    meds: ((r.meds as number[] | null) ?? []).map(Number),
    recs: ((r.recs as number[] | null) ?? []).map(Number),
    pagada: pagada(r),
  };
}

const ms = (f: string) => Date.parse(`${f.slice(0, 16).replace(' ', 'T')}:00Z`);

/** Por qué el paciente ya no puede cambiarla ni cancelarla desde el enlace ('' = sí puede). */
export async function motivoBloqueo(f: FilaCita, c?: Cliente): Promise<string> {
  if (f.estado === 'cancelada') return 'Esta cita está cancelada. Si quieres otra, puedes reservarla de nuevo.';
  if (!['pendiente', 'confirmada'].includes(f.estado)) return 'Esta cita ya no se puede cambiar desde aquí.';
  if (f.pagada || (await facturaVigente(f.id, c)))
    return 'Esta cita ya está pagada: para cambiarla o cancelarla, comunícate con la clínica.';
  const horas = await cfgNum('mi_cita_horas_antes', 2, 0, 168);
  if (ms(ahoraRd()) >= ms(f.inicio) - horas * 3_600_000)
    return horas
      ? `Los cambios se hacen hasta ${horas} hora${horas === 1 ? '' : 's'} antes de la cita. Para cambiarla ahora, comunícate con la clínica.`
      : 'La hora de esta cita ya pasó.';
  return '';
}

async function cita(token: string): Promise<FilaCita> {
  const f = await filaCita(idDeToken(token));
  if (!f) throw new HttpError(404, 'El enlace no es válido o ya no existe.', 'no_encontrado');
  return f;
}

export async function leerMiCita(token: string): Promise<MiCita> {
  const f = await cita(token);
  const cfg = await configReserva();
  const motivo = await motivoBloqueo(f);
  return {
    id: f.id,
    nombre: f.nombre.split(/\s+/)[0] ?? '',
    servicio: f.servicio,
    fecha: f.inicio.slice(0, 10),
    hora: f.inicio.slice(11, 16),
    estado: f.estado,
    editable: !motivo,
    motivo,
    dias: cfg.dias,
    clinica: cfg.clinica,
    // UI-RS-008: el servicio de la cita, para contar los turnos libres de la semana con su duración
    item: Number((await uno<{ i: number }>(`SELECT item_id::int AS i FROM agenda.cita_estudios WHERE cita_id = :id AND deleted_at IS NULL AND item_id IS NOT NULL
        ORDER BY orden, id LIMIT 1`, { id: f.id }))?.i ?? 0),
  };
}

/** Horas de un día para mover la cita: con su duración, su médico y sus salas, sin contarse a sí misma. Incluye las ocupadas. */
export async function horasMiCita(token: string, f0: string): Promise<HorasReserva> {
  const f = await cita(token);
  const motivo = await motivoBloqueo(f);
  if (motivo) throw new HttpError(409, motivo, 'bloqueada');
  const fecha = normalizarFecha(f0);
  if (!fecha) throw new HttpError(422, 'Fecha inválida.', 'fecha');
  const dia = await revisarDia(fecha);
  if (dia.length) return { fecha, horas: [], mensaje: dia[0]! };
  const d = await disponibilidad(fecha, f.dur, f.meds[0] ?? null, f.id, f.recs);
  const horas = d.slots
    .filter((s) => `${fecha} ${s.hora}` !== f.inicio)
    .map((s) => ({ hora: s.hora, libre: s.disponible }));
  return {
    fecha,
    horas,
    mensaje: horas.some((h) => h.libre) ? '' : d.mensaje || 'No quedan horas libres ese día. Elige otro día.',
  };
}
