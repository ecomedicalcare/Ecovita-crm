import { ej, sel, tx, uno } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto } from '../../acceso/config';
import { HttpError } from '@/lib/http';
import { registrarLog } from '../../perfil/registro';
import { hoyRd } from '../comun';
import { avisarCreacion } from '../avisos/disparos';
import { correo, whatsapp } from '../avisos/canales';
import { candadoDia, conflicto, revisarHorario } from '../disponibilidad';
import type { ReservaWeb } from '@ecovita/shared';
import type { Cliente } from '@/lib/pg';
import type { ServicioWeb } from '@ecovita/shared';
import { anotarUso } from '../../recepcion/uso';
import { tokenCita } from './enlace';
import { guardarV2, leerReserva } from './reservaV2';

/** res-1: lo que se ofrece en línea es un servicio activo, no borrado y marcado «Se ofrece en la reserva en línea». */
const enLinea = (a = '') => `${a}activo AND ${a}deleted_at IS NULL AND ${a}tipo_item = 'servicio' AND ${a}web_visible`;

/**
 * Reserva desde la PÁGINA WEB de la clínica (script de la web y /reservar, lim-3): la cita entra con origen «web» y estado
 * confirmada si eligió una hora libre (res-7) o pendiente. Las reglas del formulario son las de `ReservaWebSchema` (packages/shared, las mismas en el navegador); aquí se
 * suman el rango min_booking_days–max_booking_days, el día laborable, el tope de citas del día y, si trae hora, que quepa
 * en el horario y no choque con otra cita.
 * Si la web manda `item_id` (servicio activo) se enlaza su estudio con precio y duración. Avisa al paciente (correo /
 * SMS según Configuraciones) y al administrador (correo y WhatsApp de «nueva cita»).
 */
export type Reserva = ReservaWeb;
const err = (m: string) => new HttpError(422, m, 'validacion');

/** Fecha en los formatos que aceptaba el CRM (AAAA-MM-DD, DD/MM/AAAA, DD-MM-AAAA, AAAA/MM/DD) → AAAA-MM-DD. */
export function normalizarFecha(s: string): string | null {
  const m = s.match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/) ?? null;
  const n = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/) ?? null;
  const f = m ? `${m[1]}-${m[2]}-${m[3]}` : n ? `${n[3]}-${n[2]}-${n[1]}` : null;
  return f && !Number.isNaN(Date.parse(`${f}T00:00:00Z`)) && new Date(`${f}T00:00:00Z`).toISOString().startsWith(f)
    ? f
    : null;
}

/** ¿Se puede reservar ese día? Rango de días de Configuraciones, día laborable y sin feriado completo. Devuelve los motivos. */
export async function revisarDia(fecha: string): Promise<string[]> {
  const errores: string[] = [];
  const hoy = hoyRd(),
    dias = Math.round((Date.parse(fecha) - Date.parse(hoy)) / 864e5);
  const min = await cfgNum('min_booking_days', 0, 0, 365),
    max = await cfgNum('max_booking_days', 60, 1, 730);
  if (fecha < hoy) return ['La fecha no puede ser anterior a hoy.'];
  if (dias < min) errores.push(`Debes agendar con al menos ${min} día(s) de anticipación.`);
  if (dias > max) errores.push(`No puedes agendar con más de ${max} días de anticipación.`);
  const dia = ((new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const h = await uno<{ activo: boolean }>(
    'SELECT activo FROM sistema.horarios_atencion WHERE dia_semana = :d AND deleted_at IS NULL ORDER BY id LIMIT 1',
    { d: dia },
  );
  const fer = await uno(
    'SELECT 1 FROM sistema.dias_festivos WHERE fecha = :f AND activo AND deleted_at IS NULL AND hora_cierre IS NULL LIMIT 1',
    { f: fecha },
  );
  if ((h && !h.activo) || fer) errores.push('La fecha seleccionada no es un día laborable.');
  return errores;
}

/** Servicio activo que la web puede ofrecer (nombre, precio y duración), o null. */
const servicio = (id: number, c?: Cliente) =>
  uno<{ nombre: string; precio: number; dur: number }>(
    `SELECT nombre, coalesce(precio, 0)::float8 AS precio,
    coalesce(duracion_minutos, 0)::int AS dur FROM finanzas.items WHERE id = :i AND ${enLinea()}`,
    { i: id },
    c,
  );

/** Tope de citas del día (el del día de la semana o el global). Va dentro de la transacción, después de `candadoDia`. */
export async function revisarTope(c: Cliente, fecha: string) {
  const dia = ((new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const tope =
    Number(
      (
        await uno<{ m: number | null }>(
          'SELECT max_citas_dia AS m FROM sistema.horarios_atencion WHERE dia_semana = :d AND deleted_at IS NULL ORDER BY id LIMIT 1',
          { d: dia },
          c,
        )
      )?.m ?? 0,
    ) || (await cfgNum('max_daily_appointments', 50, 1, 500));
  const n = Number(
    (
      await uno<{ n: number }>(
        `SELECT count(*)::int AS n FROM agenda.citas WHERE deleted_at IS NULL AND estado NOT IN ('cancelada', 'no_show') AND fecha >= :f::date AND fecha < :f::date + 1`,
        { f: fecha },
        c,
      )
    )?.n ?? 0,
  );
  if (n >= tope)
    throw err('Lo sentimos, no hay disponibilidad para la fecha seleccionada. Por favor elija otra fecha.');
}

export async function reservarDesdeWeb(i: Record<string, unknown>, ip: string, ua: string) {
  const { r, v2 } = leerReserva(i),
    recepcion = i.recepcion === true; // eco-8: el turno lo buscó la recepcionista en línea
  // res-7 (R9, Carlos 14-dic-2026): con la hora elegida en /reservar y el turno libre (revisado con el candado del día) la
  // cita queda confirmada al instante; la clínica la puede mover. El formulario libre de la web sigue pendiente.
  return reservar(r, { extras: v2?.extras, estado: v2 && r.hora ? 'confirmada' : 'pendiente', canal: recepcion ? 'recepcionista' : 'web',
    nota: `Reserva en línea${recepcion ? ' con la recepcionista' : ''}`, desde: 'web', guardar: v2 ? (c, id) => guardarV2(c, id, v2, ip, ua) : undefined }, ip, ua);
}

/** Cómo llegó la reserva: la página, el formulario de la web o el chat de la recepcionista (ronda 5). */
export interface Origen {
  extras?: number[];
  estado: 'confirmada' | 'pendiente';
  canal: 'web' | 'recepcionista';
  /** Lo que dice el historial de la cita y el aviso a la clínica. */
  nota: string;
  desde: string;
  guardar?: (c: Cliente, id: number) => Promise<void>;
}
/** Crea la cita con todas las revisiones. Es la única puerta: lo que se reserve en línea pasa por aquí. */
export async function reservar(r: Reserva, o: Origen, ip: string, ua: string) {
  const it = r.item_id ? await servicio(r.item_id) : null;
  if (r.item_id && !it) throw err('El servicio elegido ya no está disponible. Elija otro.');
  if (it) r.estudio = it.nombre.slice(0, 150);
  // Tanda L (29-dic-2026): hasta 2 estudios más en la misma cita; cada uno debe seguir ofreciéndose en línea
  const ids = it ? [...new Set(o.extras ?? [])].filter((x) => x !== r.item_id).slice(0, 2) : [];
  const mas: { id: number; nombre: string; precio: number; dur: number }[] = [];
  for (const x of ids) {
    const s = await servicio(x);
    if (!s) throw err('Uno de los estudios elegidos ya no está disponible. Quítelo o elija otro.');
    mas.push({ id: x, ...s });
  }
  if (mas.length) r.estudio = [it!.nombre, ...mas.map((m) => m.nombre)].join(' + ').slice(0, 150);
  const fecha = normalizarFecha(r.fecha);
  if (!fecha) throw err('Formato de fecha inválido. Por favor use el selector de fecha.');
  const errores = await revisarDia(fecha);
  if (errores.length) throw err(`Errores en el formulario:\n- ${errores.join('\n- ')}`);
  const hora = r.hora || '00:00';
  const slot = await cfgNum('slot_interval_minutos', 30, 5, 240);
  // Con varios estudios, la misma regla que la Agenda: el más largo más los minutos extra por cada estudio adicional
  const dur = mas.length
    ? Math.max(it!.dur || slot, ...mas.map((m) => m.dur || slot)) +
      (await cfgNum('minutos_extra_por_estudio_adicional', 10, 0, 240)) * mas.length
    : it?.dur || slot;
  // Con hora elegida (página /reservar): debe caber en el horario de la clínica.
  if (r.hora) {
    const fuera = await revisarHorario(`${fecha} ${hora}`, dur, null);
    if (fuera) throw err(`${fuera}. Elija otra hora.`);
  }

  const { estado } = o;
  const id = await tx(async (c) => {
    await candadoDia(c, fecha!); // ag-1a / A1: el mismo candado del día que la Agenda (el tope no se pasa entre las dos)
    await revisarTope(c, fecha!);
    await revisarRepetidas(c, r.telefono, r.documento);
    if (r.hora && (await conflicto(`${fecha} ${hora}`, dur, null, null, c)))
      throw new HttpError(422, 'Esa hora se acaba de ocupar. Elija otra hora libre.', 'ocupada');
    const nuevo = Number(
      (await uno<{ id: number }>(
        `INSERT INTO agenda.citas (nombre, cedula_pasaporte, estudio, email, telefono, fecha, estado, origen, fecha_registro, ip_address, mensaje_contacto, canal)
        VALUES (:nombre, :doc, :estudio, :email, :telefono, (:f || ' ' || :h)::timestamp, :estado, 'web', now(), :ip, :msg, :canal) RETURNING id`,
        {
          estado,
          // Quién agenda: la reserva que se abrió desde la recepcionista en línea cuenta aparte
          canal: o.canal,
          nombre: r.nombre,
          doc: r.documento || null,
          estudio: r.estudio,
          email: r.email || null,
          telefono: r.telefono,
          f: fecha,
          h: `${hora}:00`,
          ip,
          msg: r.mensaje || null,
        },
        c,
      ))!.id,
    );
    await o.guardar?.(c, nuevo);
    await ej(
      `INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio)
        VALUES (:c, NULL, 'crear', :e, :t, now())`,
      { c: nuevo, e: estado, t: `${o.nota} · ${fecha} ${hora}`.slice(0, 255) },
      c,
    );
    if (it) {
      await ej(
        `INSERT INTO agenda.cita_estudios (cita_id, item_id, estudio, costo, medico_id, duracion_minutos, orden, creado_en)
          VALUES (:c, :i, :e, :p, NULL, :d, 0, now())`,
        { c: nuevo, i: r.item_id, e: it.nombre, p: it.precio, d: it.dur },
        c,
      );
      for (const [n, m] of mas.entries())
        await ej(
          `INSERT INTO agenda.cita_estudios (cita_id, item_id, estudio, costo, medico_id, duracion_minutos, orden, creado_en)
            VALUES (:c, :i, :e, :p, NULL, :d, :o, now())`,
          { c: nuevo, i: m.id, e: m.nombre, p: m.precio, d: m.dur, o: n + 1 },
          c,
        );
    }
    return nuevo;
  });
  await registrarLog(
    0,
    'cita_web',
    'agenda',
    `Cita #${id} agendada desde ${o.desde === 'web' ? 'la página web' : o.desde} (${r.estudio}, ${fecha})`,
    { ip, ua },
    { referencia: id },
  );
  if (o.canal === 'recepcionista') void anotarUso('reserva');
  void avisos(id, r, fecha!, hora, estado, o.desde);
  // res-4: el código firmado de «Mi cita» va en la respuesta para el botón «Cambiar o cancelar» (es el mismo del correo;
  // no lleva datos del paciente).
  return {
    ok: true as const,
    id,
    codigo: tokenCita(id),
    estado,
    msg:
      estado === 'confirmada'
        ? '¡Su cita está confirmada! Le enviamos los detalles.'
        : '¡Su cita fue registrada! Le contactaremos para confirmar la hora.',
  };
}

/** Avisos después de responder (la web no espera al correo): paciente según Configuraciones y administrador. */
async function avisos(id: number, r: Reserva, fecha: string, hora: string, estado: string, desde: string) {
  try {
    await avisarCreacion(id, { email: await cfgBool('send_patient_email', true), whatsapp: false });
    const txt = `📋 NUEVA CITA AGENDADA (${desde}, ${estado})\n\nID: #${id}\nNombre: ${r.nombre}\nEstudio: ${r.estudio}\nFecha: ${fecha.split('-').reverse().join('/')}${hora !== '00:00' ? ` ${hora}` : ''}\nTeléfono: ${r.telefono}\nEmail: ${r.email || '—'}${r.mensaje ? `\nMensaje: ${r.mensaje}` : ''}`;
    await avisarAdmin(id, `📋 Nueva cita desde ${desde === 'web' ? 'la web' : desde} — ${r.nombre}`, txt);
  } catch (e) {
    console.error('[reserva web] avisos', (e as Error).message);
  }
}

/** Aviso a la administración (correo y WhatsApp de «nueva cita», según Configuración › Notificaciones). */
export async function avisarAdmin(id: number, asunto: string, txt: string) {
  const admin = (await cfgTexto('smtp_admin_email', '')).trim();
  if (admin && (await cfgBool('notify_admin_new_booking_email', true)))
    await correo(
      admin,
      'Administración',
      asunto,
      `<pre style="font-family:Arial,sans-serif;white-space:pre-wrap">${txt.replace(/[&<>]/g, (x) => `&#${x.charCodeAt(0)};`)}</pre>`,
      txt,
    );
  const num = (await cfgTexto('clinic_whatsapp', '')).trim();
  if (num && (await cfgBool('notify_admin_new_booking_whatsapp', false)))
    await whatsapp(id, num, {}, 'nueva_cita_admin', txt);
}

/** Servicios del selector de la web: nombre, precio, duración, grupo, preparación y si va destacado (los destacados primero). */
export const serviciosWeb = () =>
  sel<ServicioWeb>(`SELECT i.id::int, i.nombre, coalesce(i.precio, 0)::float8 AS precio, coalesce(i.duracion_minutos, 0)::int AS duracion,
    coalesce(nullif(trim(i.web_categoria), ''), c.nombre, '') AS categoria, coalesce(i.web_preparacion, '') AS preparacion, i.web_destacado AS destacado
  FROM finanzas.items i LEFT JOIN finanzas.item_categorias c ON c.id = i.categoria_id
  WHERE ${enLinea('i.')} ORDER BY i.web_destacado DESC, i.nombre LIMIT 300`);

/**
 * SEG-AG-006 (auditoría 29-dic-2026): nadie agota los turnos con un mismo teléfono o documento. Como máximo
 * MAX_WEB_ACTIVAS citas futuras activas por dato; para más, se llama a la clínica (recepción sí puede agendarlas).
 */
export const MAX_WEB_ACTIVAS = 2;
async function revisarRepetidas(c: Cliente, telefono: string, documento: string | null | undefined) {
  const tel = (telefono ?? '').replace(/\D/g, '').slice(-10), doc = (documento ?? '').replace(/[\s.-]/g, '').toUpperCase();
  if (tel.length < 7 && doc.length < 5) return;
  const n = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.citas WHERE deleted_at IS NULL AND estado IN ('pendiente', 'confirmada')
      AND fecha >= current_date AND ((:tel <> '' AND right(regexp_replace(coalesce(telefono, ''), '\\D', '', 'g'), 10) = :tel)
      OR (:doc <> '' AND upper(replace(replace(coalesce(cedula_pasaporte, ''), '-', ''), ' ', '')) = :doc))`,
    { tel: tel.length >= 7 ? tel : '', doc: doc.length >= 5 ? doc : '' }, c);
  if ((n?.n ?? 0) >= MAX_WEB_ACTIVAS)
    // No dice si esos datos ya tienen citas: se lo diría también a un extraño (Nivel 4 de la auditoría)
    throw new HttpError(422, 'No pudimos completar la reserva en línea con estos datos. Llame a la clínica y se la agendamos. Si ya tiene el enlace «Mi cita», también puede cambiarla desde ahí.', 'repetida');
}
