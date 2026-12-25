import type { ConsultaConsultorio, RespuestaAtender, RespuestaFinalizar } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cambiarEstado, flujo } from '../agenda/escribir';
import { consulta } from '../historia/buscar';
import { medicoPorId, opciones, type Quien } from '../historia/comun';
import { consultaEliminar, consultaGuardar } from '../historia/consulta-escribir';
import { crearHc } from '../historia/escribir';
import { expediente } from '../historia/expediente';
import { ahoraRd, hoyRd, signosLimpiar } from '../historia/util';
import { porAtender, siguienteDe } from './bandeja';
import { consultaMia, err, esMia, exigirAtender, log, puedeAtender } from './comun';

/**
 * La consulta desde el Consultorio (con-3). No repite reglas: guardar y cerrar son los de Historia clínica, y la sala y el
 * estado de la cita son los de la Agenda. Aquí solo se revisa que la cita y la consulta sean del médico conectado.
 */
type In = Record<string, unknown>;
const ABIERTA = ['pendiente', 'confirmada'];

/** Pantalla de consulta: la consulta, el expediente completo del paciente (sin notas privadas ajenas) y las opciones. */
export async function abrir(q: Quien, id: number, p: Peticion): Promise<ConsultaConsultorio> {
  const c = await consultaMia(q, id);
  const [detalle, exp, op] = await Promise.all([consulta(q, id), expediente(q, c.historia_clinica_id, 0), opciones(q, hoyRd())]);
  // Una sola línea en la bitácora por visita: la pantalla se refresca sola y llenaría el registro
  const ya = await uno(`SELECT 1 FROM sistema.auditoria WHERE usuario_id = :uid AND modulo = 'consultorio' AND accion = 'consulta_abrir' AND referencia_id = :id
                         AND creado_en > now() - interval '30 minutes' LIMIT 1`, { uid: q.uid, id });
  if (!ya) await log(q, 'consulta_abrir', `Consulta #${id} abierta · ${exp.hc.numero_expediente}`, p, id);
  return { detalle, version: c.version, expediente: exp, op, puede: { atender: puedeAtender(q), editar: puedeAtender(q) && detalle.consulta.puede_editar } };
}

/** «Atender»: abre (o retoma) la consulta de la cita y pasa al paciente a atención en la sala. Sin cita, la del paciente. */
export async function atender(q: Quien, i: In, p: Peticion): Promise<RespuestaAtender> {
  exigirAtender(q);
  const id = Number(i.cita_id) || 0;
  if (!id) return atenderSinCita(q, i, p);
  const ci = await uno<{ paciente_id: number | null; medico_id: number | null; estado: string; dia: string; hora_inicio_atencion: unknown }>(
    'SELECT paciente_id, medico_id, estado, fecha::date::text AS dia, hora_inicio_atencion FROM agenda.citas WHERE id = :id AND deleted_at IS NULL', { id });
  if (!ci) throw err('La cita ya no existe.', 404, 'no_encontrada');
  if (!esMia({ medico_id: ci.medico_id }, q)) throw err('Esta cita es de otro médico.', 403, 'sin_permiso');
  const previa = await uno<{ id: number; estado: string }>('SELECT id, estado FROM clinico.hc_consultas WHERE cita_id = :id AND deleted_at IS NULL ORDER BY id DESC LIMIT 1', { id });
  // Si la primera vez la sala no se pudo marcar, se marca al retomarla
  const pasar = async () => { if (ci.dia === hoyRd() && !ci.hora_inicio_atencion && ABIERTA.includes(ci.estado)) await flujo(q, { id, paso: 'atencion' }, p, true); };
  if (previa?.estado === 'borrador') await pasar();
  if (previa) return { ok: true, id: Number(previa.id), nueva: false, msg: 'Continúas la consulta de esta cita.' };
  if (!ABIERTA.includes(ci.estado)) throw err(`La cita ya está ${ci.estado === 'no_show' ? 'marcada «No se presentó»' : ci.estado}.`, 409, 'estado');
  if (ci.dia > hoyRd()) throw err('Esta cita es de otro día: se atiende cuando llegue su fecha.', 409, 'fecha');
  if (!ci.paciente_id) throw err('Esta cita no tiene un paciente registrado. Regístralo o vincúlalo desde la Agenda para poder atenderlo.', 422, 'sin_paciente');
  const hc = await crearHc(q, { paciente_id: ci.paciente_id }, p);
  const med = Number(ci.medico_id) || q.med?.id || null;
  const esp = med ? ((await medicoPorId(Number(med)))?.especialidad ?? null) : null;
  const r = await tx(async (c) => {
    // El candado es la fila de la cita: dos clics (o dos pestañas) no abren dos consultas
    await uno('SELECT id FROM agenda.citas WHERE id = :id FOR UPDATE', { id }, c);
    const ya = await uno<{ id: number }>('SELECT id FROM clinico.hc_consultas WHERE cita_id = :id AND deleted_at IS NULL ORDER BY id DESC LIMIT 1', { id }, c);
    if (ya) return { id: Number(ya.id), nueva: false };
    const previas = await uno(`SELECT 1 FROM clinico.hc_consultas WHERE historia_clinica_id = :hid AND estado = 'cerrada' AND deleted_at IS NULL LIMIT 1`, { hid: hc.id }, c);
    const f = await uno<{ id: number }>(
      `INSERT INTO clinico.hc_consultas (historia_clinica_id, creado_por, cita_id, medico_id, especialidad, fecha_consulta, tipo_consulta, motivo_consulta, estado)
       VALUES (:hid, :uid, :id, :med, :esp, :f, :tipo, '', 'borrador') RETURNING id`,
      { hid: hc.id, uid: q.uid, id, med, esp, f: ahoraRd(), tipo: previas ? 'control' : 'primera' }, c);
    await ej('UPDATE clinico.historias_clinicas SET actualizado_en = now(), actualizado_por = :uid WHERE id = :hid', { uid: q.uid, hid: hc.id }, c);
    return { id: Number(f!.id), nueva: true };
  });
  if (r.nueva) await log(q, 'atender', `Consulta #${r.id} abierta desde la cita #${id}`, p, r.id);
  await pasar();
  return { ok: true, ...r, msg: r.nueva ? 'Consulta abierta.' : 'Continúas la consulta de esta cita.' };
}

/**
 * Sin cita (fcu-2: el paciente que llega sin turno, o «Nueva consulta» desde su expediente): retoma el borrador que ya
 * tengo con ese paciente o, con `otra`, abre uno nuevo. Si el paciente no tiene historia, se le crea.
 */
async function atenderSinCita(q: Quien, i: In, p: Peticion): Promise<RespuestaAtender> {
  let hid = Number(i.hc_id) || 0;
  if (hid) {
    if (!(await uno('SELECT 1 FROM clinico.historias_clinicas WHERE id = :hid AND deleted_at IS NULL', { hid }))) throw err('El expediente ya no existe.', 404, 'no_encontrada');
  } else {
    if (!Number(i.paciente_id)) throw err('Elige el paciente que vas a atender.', 422, 'sin_paciente');
    hid = (await crearHc(q, { paciente_id: Number(i.paciente_id) }, p)).id;
  }
  const med = q.med?.id ? Number(q.med.id) : null;
  const esp = med ? ((await medicoPorId(med))?.especialidad ?? null) : null;
  const r = await tx(async (c) => {
    // El candado es la historia: dos clics no abren dos borradores
    await uno('SELECT id FROM clinico.historias_clinicas WHERE id = :hid FOR UPDATE', { hid }, c);
    if (!i.otra) {
      const bs = await sel<{ id: number; medico_id: number | null; creado_por: number | null }>(
        `SELECT id, medico_id, creado_por FROM clinico.hc_consultas WHERE historia_clinica_id = :hid AND estado = 'borrador' AND deleted_at IS NULL ORDER BY id DESC`, { hid }, c);
      const mio = bs.find((b) => (med ? Number(b.medico_id) === med : false) || (!Number(b.medico_id) && Number(b.creado_por) === q.uid));
      if (mio) return { id: Number(mio.id), nueva: false };
    }
    const previas = await uno(`SELECT 1 FROM clinico.hc_consultas WHERE historia_clinica_id = :hid AND estado = 'cerrada' AND deleted_at IS NULL LIMIT 1`, { hid }, c);
    const f = await uno<{ id: number }>(
      `INSERT INTO clinico.hc_consultas (historia_clinica_id, creado_por, cita_id, medico_id, especialidad, fecha_consulta, tipo_consulta, motivo_consulta, estado)
       VALUES (:hid, :uid, NULL, :med, :esp, :f, :tipo, '', 'borrador') RETURNING id`,
      { hid, uid: q.uid, med, esp, f: ahoraRd(), tipo: previas ? 'control' : 'primera' }, c);
    await ej('UPDATE clinico.historias_clinicas SET actualizado_en = now(), actualizado_por = :uid WHERE id = :hid', { uid: q.uid, hid }, c);
    return { id: Number(f!.id), nueva: true };
  });
  if (r.nueva) await log(q, 'atender', `Consulta #${r.id} abierta sin cita`, p, r.id);
  return { ok: true, ...r, msg: r.nueva ? 'Consulta abierta.' : 'Continúas tu borrador con este paciente.' };
}

/** Lo que manda la pantalla, con la historia y el médico que dicta la base (no el navegador). */
async function datosDe(q: Quien, i: In) {
  exigirAtender(q);
  const c = await consultaMia(q, Number(i.id) || 0);
  const cita = Number(i.cita_id) || 0;
  if (cita && cita !== c.cita_id) {
    const x = await uno<{ medico_id: number | null; dia: string; suya: boolean; usada: boolean }>(
      `SELECT c.medico_id, c.fecha::date::text AS dia, EXISTS (SELECT 1 FROM clinico.historias_clinicas h WHERE h.id = :hid AND h.paciente_id = c.paciente_id) AS suya,
              EXISTS (SELECT 1 FROM clinico.hc_consultas o WHERE o.cita_id = c.id AND o.id <> :id AND o.deleted_at IS NULL) AS usada
         FROM agenda.citas c WHERE c.id = :cita AND c.deleted_at IS NULL`, { cita, id: c.id, hid: c.historia_clinica_id });
    if (!x || (Number(x.medico_id) && !esMia(x, q))) throw err('Esa cita es de otro médico.', 403, 'sin_permiso');
    if (!x.suya) throw err('Esa cita es de otro paciente.', 409, 'cita');
    if (x.usada) throw err('Esa cita ya tiene su consulta.', 409, 'cita');
    if (x.dia > hoyRd()) throw err('Esa cita es de otro día: todavía no se puede unir a la consulta.', 409, 'cita');
  }
  return { c, datos: { ...i, id: c.id, hc_id: c.historia_clinica_id } };
}

export async function guardar(q: Quien, i: In, p: Peticion) {
  const { datos } = await datosDe(q, i);
  return consultaGuardar(q, { ...datos, cerrar: 0 }, p);
}

/** Finalizar: cierra la consulta, completa su cita y dice quién sigue. Si falta la factura, la consulta queda cerrada igual. */
export async function finalizar(q: Quien, i: In, p: Peticion): Promise<RespuestaFinalizar> {
  const { c, datos } = await datosDe(q, i);
  // Firmada ya no se corrige: un signo mal escrito se revisa antes, no se descarta en silencio
  const malos: string[] = [];
  signosLimpiar((i.signos && typeof i.signos === 'object' ? i.signos : {}) as In, malos);
  if (malos.length) throw err(malos.join(' '), 422, 'signos');
  const r = await consultaGuardar(q, { ...datos, cerrar: 1 }, p);
  let aviso: string | null = null;
  if (r.cita && ABIERTA.includes(r.cita.estado)) {
    try { await cambiarEstado(q, { id: Number(r.cita.id), estado: 'completada' }, p, true); } catch (e) {
      if (!(e instanceof HttpError)) console.error('[consultorio] completar cita', (e as Error).message);
      aviso = e instanceof HttpError && e.codigo === 'factura_primero'
        ? 'La cita sigue abierta: falta su factura. Caja la completa al cobrarla.' : 'La cita no se pudo completar sola: complétala desde la Agenda.';
    }
  }
  await log(q, 'finalizar', `Consulta #${r.id} finalizada${aviso ? ' (la cita quedó abierta)' : ''}`, p, r.id);
  const med = c.medico_id ?? (q.med ? Number(q.med.id) : null);
  const sig = med ? siguienteDe(await porAtender(med, hoyRd())) : null;
  return { ok: true, id: r.id, avisos: r.avisos, msg: 'Consulta finalizada.', cita_aviso: aviso, siguiente: sig };
}

export async function descartar(q: Quien, i: In, p: Peticion) {
  exigirAtender(q);
  const c = await consultaMia(q, Number(i.id) || 0);
  const r = await consultaEliminar(q, { id: c.id }, p);
  // Vuelve a la sala, para que «Atender siguiente» lo llame otra vez
  const ci = c.cita_id ? await uno<{ estado: string; en_atencion: boolean }>(
    'SELECT estado, (hora_inicio_atencion IS NOT NULL AND fecha::date = :hoy::date) AS en_atencion FROM agenda.citas WHERE id = :id AND deleted_at IS NULL', { id: c.cita_id, hoy: hoyRd() }) : null;
  if (ci?.en_atencion && ABIERTA.includes(ci.estado)) await flujo(q, { id: c.cita_id, paso: 'deshacer' }, p, true);
  return r;
}
