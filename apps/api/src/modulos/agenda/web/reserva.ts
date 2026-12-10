import { ej, sel, tx, uno } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto } from '../../acceso/config';
import { HttpError } from '@/lib/http';
import { registrarLog } from '../../perfil/registro';
import { hoyRd } from '../comun';
import { avisarCreacion } from '../avisos/disparos';
import { correo, whatsapp } from '../avisos/canales';
import { candadoDia } from '../disponibilidad';

/**
 * Reserva desde la PÁGINA WEB de la clínica (script de la web y /reservar, lim-3): la cita entra con origen «web» y estado
 * pendiente, con las mismas reglas: nombre ≥ 3, estudio 3–100, correo válido, teléfono de 10–15 dígitos, fecha entre
 * min_booking_days y max_booking_days, día laborable (horarios de atención, sin feriado completo) y tope de citas del día.
 * Si la web manda `item_id` (servicio activo) se enlaza su estudio con precio y duración. Avisa al paciente (correo /
 * SMS según Configuraciones) y al administrador (correo y WhatsApp de «nueva cita»).
 */
export interface Reserva { nombre: string; estudio: string; email: string; telefono: string; fecha: string; hora?: string; mensaje?: string; item_id?: number }
const limpio = (v: unknown, max: number) => String(v ?? '').replace(/<[^>]*>/g, '').trim().slice(0, max);
const err = (m: string) => new HttpError(422, m, 'validacion');

/** Fecha en los formatos que aceptaba el CRM (AAAA-MM-DD, DD/MM/AAAA, DD-MM-AAAA, AAAA/MM/DD) → AAAA-MM-DD. */
export function normalizarFecha(s: string): string | null {
  const m = s.match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/) ?? null;
  const n = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/) ?? null;
  const f = m ? `${m[1]}-${m[2]}-${m[3]}` : n ? `${n[3]}-${n[2]}-${n[1]}` : null;
  return f && !Number.isNaN(Date.parse(`${f}T00:00:00Z`)) && new Date(`${f}T00:00:00Z`).toISOString().startsWith(f) ? f : null;
}

export async function reservarDesdeWeb(i: Record<string, unknown>, ip: string, ua: string) {
  const r: Reserva = {
    nombre: limpio(i.nombre, 120), estudio: limpio(i.estudio, 150), email: limpio(i.email, 150), telefono: limpio(i.telefono, 20).replace(/\D/g, ''),
    fecha: limpio(i.fecha, 10), hora: limpio(i.hora, 5), mensaje: limpio(i.mensaje, 2000), item_id: Number(i.item_id) || 0,
  };
  const errores: string[] = [];
  if (r.nombre.length < 3) errores.push('El nombre debe tener al menos 3 caracteres.');
  if (r.estudio.length < 3) errores.push('Debes indicar el estudio o procedimiento (mínimo 3 caracteres).');
  else if (r.estudio.length > 100) errores.push('El nombre del estudio es demasiado largo (máximo 100 caracteres).');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) errores.push('Correo electrónico inválido.');
  if (!/^\d{10,15}$/.test(r.telefono)) errores.push('Teléfono inválido (debe contener 10-15 dígitos).');
  const fecha = r.fecha ? normalizarFecha(r.fecha) : null;
  if (!r.fecha) errores.push('Debes seleccionar una fecha.');
  else if (!fecha) errores.push('Formato de fecha inválido. Por favor usa el selector de fecha.');
  else {
    const hoy = hoyRd(), dias = Math.round((Date.parse(fecha) - Date.parse(hoy)) / 864e5);
    const min = await cfgNum('min_booking_days', 0, 0, 365), max = await cfgNum('max_booking_days', 60, 1, 730);
    if (fecha < hoy) errores.push('La fecha no puede ser anterior a hoy.');
    else {
      if (dias < min) errores.push(`Debes agendar con al menos ${min} día(s) de anticipación.`);
      if (dias > max) errores.push(`No puedes agendar con más de ${max} días de anticipación.`);
      const dia = ((new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
      const h = await uno<{ activo: boolean }>('SELECT activo FROM sistema.horarios_atencion WHERE dia_semana = :d AND deleted_at IS NULL ORDER BY id LIMIT 1', { d: dia });
      const fer = await uno('SELECT 1 FROM sistema.dias_festivos WHERE fecha = :f AND activo AND deleted_at IS NULL AND hora_cierre IS NULL LIMIT 1', { f: fecha });
      if ((h && !h.activo) || fer) errores.push('La fecha seleccionada no es un día laborable.');
    }
  }
  if (errores.length) throw err(`Errores en el formulario:\n- ${errores.join('\n- ')}`);
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/.test(r.hora ?? '') ? r.hora! : '00:00';

  const id = await tx(async (c) => {
    await candadoDia(c, fecha!); // ag-1a / A1: el mismo candado del día que la Agenda (el tope no se pasa entre las dos)
    const dia = ((new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
    const tope = Number((await uno<{ m: number | null }>('SELECT max_citas_dia AS m FROM sistema.horarios_atencion WHERE dia_semana = :d AND deleted_at IS NULL ORDER BY id LIMIT 1', { d: dia }, c))?.m ?? 0)
      || (await cfgNum('max_daily_appointments', 50, 1, 500));
    const n = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.citas WHERE deleted_at IS NULL AND estado <> 'cancelada' AND to_char(fecha, 'YYYY-MM-DD') = :f`, { f: fecha }, c))?.n ?? 0);
    if (n >= tope) throw err('Lo sentimos, no hay disponibilidad para la fecha seleccionada. Por favor elige otra fecha.');
    const nuevo = Number((await uno<{ id: number }>(`INSERT INTO agenda.citas (nombre, estudio, email, telefono, fecha, estado, origen, fecha_registro, ip_address, mensaje_contacto)
        VALUES (:nombre, :estudio, :email, :telefono, (:f || ' ' || :h)::timestamp, 'pendiente', 'web', now(), :ip, :msg) RETURNING id`,
    { nombre: r.nombre, estudio: r.estudio, email: r.email, telefono: r.telefono, f: fecha, h: `${hora}:00`, ip, msg: r.mensaje || null }, c))!.id);
    if (r.item_id) {
      const it = await uno<{ nombre: string; precio: number; dur: number }>(`SELECT nombre, coalesce(precio, 0)::float8 AS precio, coalesce(duracion_minutos, 0)::int AS dur
          FROM finanzas.items WHERE id = :i AND activo AND tipo_item = 'servicio'`, { i: r.item_id }, c);
      if (it) await ej(`INSERT INTO agenda.cita_estudios (cita_id, item_id, estudio, costo, medico_id, duracion_minutos, orden, creado_en)
          VALUES (:c, :i, :e, :p, NULL, :d, 0, now())`, { c: nuevo, i: r.item_id, e: it.nombre, p: it.precio, d: it.dur }, c);
    }
    return nuevo;
  });
  await registrarLog(0, 'cita_web', 'agenda', `Cita #${id} agendada desde la página web (${r.estudio}, ${fecha})`, { ip, ua }, { referencia: id });
  void avisos(id, r, fecha!, hora);
  return { ok: true as const, id, msg: '¡Tu cita fue registrada! Te contactaremos para confirmar la hora.' };
}

/** Avisos después de responder (la web no espera al correo): paciente según Configuraciones y administrador. */
async function avisos(id: number, r: Reserva, fecha: string, hora: string) {
  try {
    await avisarCreacion(id, { email: await cfgBool('send_patient_email', true), whatsapp: false });
    const txt = `📋 NUEVA CITA AGENDADA (web)\n\nID: #${id}\nNombre: ${r.nombre}\nEstudio: ${r.estudio}\nFecha: ${fecha.split('-').reverse().join('/')}${hora !== '00:00' ? ` ${hora}` : ''}\nTeléfono: ${r.telefono}\nEmail: ${r.email}${r.mensaje ? `\nMensaje: ${r.mensaje}` : ''}`;
    const admin = (await cfgTexto('smtp_admin_email', '')).trim();
    if (admin && (await cfgBool('notify_admin_new_booking_email', true)))
      await correo(admin, 'Administración', `📋 Nueva cita desde la web — ${r.nombre}`, `<pre style="font-family:Arial,sans-serif;white-space:pre-wrap">${txt.replace(/[&<>]/g, (x) => `&#${x.charCodeAt(0)};`)}</pre>`, txt);
    const num = (await cfgTexto('clinic_whatsapp', '')).trim();
    if (num && (await cfgBool('notify_admin_new_booking_whatsapp', false))) await whatsapp(id, num, {}, 'nueva_cita_admin', txt);
  } catch (e) { console.error('[reserva web] avisos', (e as Error).message); }
}

/** Servicios que la web puede ofrecer en su selector (ítems de tipo servicio activos): solo nombre, precio y duración. */
export const serviciosWeb = () => sel<{ id: number; nombre: string; precio: number; duracion: number }>(`SELECT id::int, nombre, coalesce(precio, 0)::float8 AS precio,
    coalesce(duracion_minutos, 0)::int AS duracion FROM finanzas.items WHERE activo AND tipo_item = 'servicio' ORDER BY nombre LIMIT 300`);
