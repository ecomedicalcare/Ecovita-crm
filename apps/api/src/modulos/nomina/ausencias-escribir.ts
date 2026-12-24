import {
  CON_SUBSIDIO, NOMBRE_AUSENCIA, anularAusenciaSchema, ausenciaSchema, cobroSubsidioSchema, diasAusencia, diasPagoVacaciones,
  nombreQuincena, quincenaDe, revisarAusenciasSchema, subsidioEsperado, sumarQuincenas, type TipoAusencia,
} from '@ecovita/shared';
import type { PoolClient } from 'pg';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { candadoQuincenas } from './quincenas-escribir';
import { exigir, exigirEditar, hoyRD, idDe, validar, type Quien } from './comun';
import { SALARIO_HOY } from './empleados-leer';
import { calendario, paramsVac, rangoTxt, saldoEmpleado } from './ausencias-datos';

/**
 * Escrituras de nom-8v. Registrar: puede_calcular_nomina. Aprobar, rechazar y anular: puede_aprobar_nomina y nunca lo
 * propio (D7). Aprobar crea la ausencia del médico en la Agenda (D8) y fija la quincena del pago de vacaciones (D4).
 * Lo que mueve dinero no entra en una quincena ya aprobada: se reabre o se registra desde la siguiente.
 */
const M = 'nomina';
type Fila = { id: number; empleado_id: number; tipo: TipoAusencia; desde: string; hasta: string; horas: string | null; dias: string;
  con_goce: boolean; estado: string; medico: number | null; usuario: number | null; registrado_por: number | null; nombre: string;
  quincena_pago: string | null; medico_ausencia_id: number | null };
const mueveDinero = (a: { tipo: TipoAusencia; con_goce: boolean }) =>
  a.tipo === 'vacaciones' || (a.tipo === 'permiso' && !a.con_goce) || (CON_SUBSIDIO.includes(a.tipo) && !a.con_goce);
const ultimaAprobada = async (c?: PoolClient) =>
  (await uno<{ q: string | null }>(`SELECT max(quincena)::text AS q FROM nomina.periodos WHERE tipo = 'quincena' AND estado <> 'calculada'`, {}, c))?.q ?? null;
const leer = (id: number, c?: PoolClient) => uno<Fila>(`SELECT a.id::int, a.empleado_id::int, a.tipo, a.desde::text AS desde, a.hasta::text AS hasta,
    a.horas::text, a.dias::text, a.con_goce, a.estado, e.medico_id::int AS medico, e.usuario_id::int AS usuario, a.registrado_por::int,
    e.nombres || ' ' || e.apellidos AS nombre, a.quincena_pago::text AS quincena_pago, a.medico_ausencia_id::int
  FROM nomina.ausencias a JOIN nomina.empleados e ON e.id = a.empleado_id WHERE a.id = :id AND a.deleted_at IS NULL FOR UPDATE OF a`, { id }, c);

export async function guardarAusencia(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(ausenciaSchema, i);
  const e = await uno<{ nombre: string; estado: string; usuario: number | null; salario: string | null }>(`SELECT e.nombres || ' ' || e.apellidos AS nombre,
      e.estado, e.usuario_id::int AS usuario, ${SALARIO_HOY}::text AS salario FROM nomina.empleados e WHERE e.id = :id AND e.deleted_at IS NULL`, { id: d.empleado_id, hoy: hoyRD() });
  if (!e) throw new HttpError(404, 'Ese empleado ya no existe: actualiza la lista.', 'empleado_id');
  if (e.usuario === q.uid) throw new HttpError(403, 'No registras ausencias a tu nombre: las registra otra persona (control interno).', 'propia');
  if (e.estado !== 'activo') throw new HttpError(400, 'Ese empleado está de baja: no lleva ausencias nuevas.', 'empleado_id');
  const conGoce = d.tipo === 'permiso' || CON_SUBSIDIO.includes(d.tipo) ? d.con_goce : true;
  const dias = d.horas ? 0 : diasAusencia(d.desde, d.hasta, await calendario(d.desde, d.hasta));
  if (!d.horas && dias === 0 && d.tipo !== 'maternidad') throw new HttpError(400, 'Esos días no son laborables (domingos o feriados): elige otros.', 'desde');
  if (await uno(`SELECT 1 FROM nomina.ausencias WHERE empleado_id = :e AND id <> :id AND deleted_at IS NULL AND estado IN ('pendiente', 'aprobada')
    AND desde <= :h::date AND hasta >= :d::date`, { e: d.empleado_id, id: d.id ?? 0, d: d.desde, h: d.hasta }))
    throw new HttpError(409, 'Ya tiene otra ausencia en esos días: revísala antes de registrar esta.', 'desde');
  let diasPago = 0;
  if (d.tipo === 'vacaciones') {
    const s = await saldoEmpleado(d.empleado_id, d.desde, d.id ?? 0);
    const libre = s.disponible - s.pendientes;
    if (dias > libre) throw new HttpError(400, `Le quedan ${Math.max(0, libre)} día(s) de vacaciones a esa fecha${s.pendientes ? ` (${s.pendientes} ya pedidos por aprobar)` : ''}; pidió ${dias}.`, 'hasta');
    diasPago = diasPagoVacaciones(dias, s);
  }
  const ult = await ultimaAprobada();
  if (mueveDinero({ tipo: d.tipo, con_goce: conGoce }) && ult && quincenaDe(d.desde) <= ult)
    throw new HttpError(409, `Empieza en la ${nombreQuincena(quincenaDe(d.desde))}, que ya está aprobada: reábrela o regístrala desde la siguiente.`, 'desde');
  const sub = subsidioEsperado(d.tipo, d.desde, d.hasta, Number(e.salario) || 0, d.hospitalizado, await paramsVac(d.desde));
  const v = { id: d.id ?? 0, e: d.empleado_id, t: d.tipo, d: d.desde, h: d.hasta, ho: d.horas, di: dias, dp: diasPago, g: conGoce,
    hp: d.tipo === 'enfermedad' && d.hospitalizado, s: sub, m: d.motivo || null, u: q.uid };
  if (d.id) {
    const ok = await ej(`UPDATE nomina.ausencias SET empleado_id = :e, tipo = :t, desde = :d, hasta = :h, horas = :ho, dias = :di, dias_pago = :dp,
        con_goce = :g, hospitalizado = :hp, subsidio_esperado = :s, motivo = :m, registrado_por = :u, registrado_en = now()
      WHERE id = :id AND estado = 'pendiente' AND deleted_at IS NULL`, v);
    if (!ok) throw new HttpError(409, 'Esa ausencia ya fue revisada: no se puede cambiar.', 'estado');
  } else {
    await ej(`INSERT INTO nomina.ausencias (empleado_id, tipo, desde, hasta, horas, dias, dias_pago, con_goce, hospitalizado, subsidio_esperado, motivo, registrado_por)
      VALUES (:e, :t, :d, :h, :ho, :di, :dp, :g, :hp, :s, :m, :u)`, v);
  }
  const cuanto = d.horas ? `${d.horas} h` : `${dias} día(s) laborable(s)`;
  await registrarLog(q.uid, 'ausencia', M, `${NOMBRE_AUSENCIA[d.tipo]} de ${e.nombre}, ${rangoTxt(d.desde, d.hasta)} (${cuanto}) ${d.id ? 'cambiada' : 'registrada'}`, p, { referencia: d.empleado_id });
  // Frase neutra: el tipo puede ser masculino («Permiso») o femenino («Licencia»)
  return { mensaje: `Ausencia ${d.id ? 'guardada' : 'registrada'} (${NOMBRE_AUSENCIA[d.tipo]}): ${cuanto}. Queda por aprobar.` };
}

const propia = (a: Fila, uid: number) => a.registrado_por === uid || a.usuario === uid;

async function aprobarUna(c: PoolClient, a: Fila, q: Quien, ult: string | null) {
  if (mueveDinero(a) && ult && quincenaDe(a.desde) <= ult)
    throw new HttpError(409, `La de ${a.nombre} empieza en una quincena ya aprobada: recházala y regístrala desde la siguiente.`, 'quincena');
  let qp: string | null = null, tarde = false;
  if (a.tipo === 'vacaciones') {
    const s = await saldoEmpleado(a.empleado_id, a.desde, a.id, c);
    if (Number(a.dias) > s.disponible) throw new HttpError(409, `A ${a.nombre} le quedan ${s.disponible} día(s) de vacaciones; pidió ${Number(a.dias)}.`, 'saldo');
    qp = sumarQuincenas(quincenaDe(a.desde), -1);
    if (ult && qp <= ult) { qp = quincenaDe(a.desde); tarde = true; }
  }
  let ma: number | null = null;
  if (a.medico && !a.horas) {
    ma = (await uno<{ id: number }>(`INSERT INTO clinico.medico_ausencias (medico_id, desde, hasta, motivo, creado_por) VALUES (:m, :d::date, :h::date, :mo, :u)
      RETURNING id::int AS id`, { m: a.medico, d: a.desde, h: a.hasta, mo: `${NOMBRE_AUSENCIA[a.tipo]} (Nómina)`, u: q.uid }, c))!.id;
  }
  await ej(`UPDATE nomina.ausencias SET estado = 'aprobada', revisado_por = :u, revisado_en = now(), quincena_pago = :qp::date, medico_ausencia_id = :ma
    WHERE id = :id`, { id: a.id, u: q.uid, qp, ma }, c);
  return tarde ? a.nombre : null;
}

/** Aprueba o rechaza varias. Las propias se saltan y se avisa; un choque con una quincena aprobada detiene todo. */
export async function revisarAusencias(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_aprobar_nomina', 'Solo quien aprueba la nómina puede aprobar o rechazar ausencias.');
  const d = validar(revisarAusenciasSchema, i);
  const aprobar = d.decision === 'aprobar';
  const r = await tx(async (c) => {
    await candadoQuincenas(c);
    const ult = await ultimaAprobada(c);
    let n = 0, propias = 0;
    const tardes: string[] = [];
    for (const id of [...new Set(d.ids)]) {
      const a = await leer(id, c);
      if (!a || a.estado !== 'pendiente') continue;
      if (propia(a, q.uid)) { propias++; continue; }
      if (aprobar) { const t = await aprobarUna(c, a, q, ult); if (t) tardes.push(t); }
      else await ej(`UPDATE nomina.ausencias SET estado = 'rechazada', nota_estado = :nota, revisado_por = :u, revisado_en = now() WHERE id = :id`, { id, u: q.uid, nota: d.nota }, c);
      n++;
    }
    return { n, propias, tardes };
  });
  if (!r.n && r.propias) throw new HttpError(403, 'No apruebas ni rechazas las ausencias que registraste tú o que son a tu nombre: tiene que hacerlo otra persona.', 'propia');
  await registrarLog(q.uid, aprobar ? 'aprobar_ausencias' : 'rechazar_ausencias', M, `${r.n} ausencia(s) ${aprobar ? 'aprobada(s)' : `rechazada(s): ${d.nota}`}`, p);
  const salto = r.propias ? ` ${r.propias} tuya(s) se saltó: la revisa otra persona.` : '';
  const tarde = r.tardes.length ? ` Las vacaciones de ${r.tardes.join(', ')} se pagan en la quincena en que empiezan: la anterior ya está aprobada.` : '';
  return { mensaje: `${r.n} ausencia(s) ${aprobar ? 'aprobada(s)' : 'rechazada(s)'}.${salto}${tarde}` };
}

/** Anula una aprobada con su nota (D7) y la quita de la Agenda. No si ya entró en una quincena aprobada. */
export async function anularAusencia(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_aprobar_nomina', 'Solo quien aprueba la nómina puede anular una ausencia aprobada.');
  const d = validar(anularAusenciaSchema, i);
  const a = await tx(async (c) => {
    await candadoQuincenas(c);
    const a = await leer(d.id, c);
    if (!a || a.estado !== 'aprobada') throw new HttpError(409, 'Solo se anula una ausencia aprobada.', 'estado');
    if (propia(a, q.uid)) throw new HttpError(403, 'No anulas una ausencia tuya o que registraste tú: tiene que hacerlo otra persona.', 'propia');
    const ult = await ultimaAprobada(c), primera = a.quincena_pago ?? quincenaDe(a.desde);
    if (mueveDinero(a) && ult && primera <= ult)
      throw new HttpError(409, `Ya entró en la ${nombreQuincena(primera)}, que está aprobada: reábrela antes de anular.`, 'quincena');
    if (a.medico_ausencia_id) await ej(`UPDATE clinico.medico_ausencias SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL`, { id: a.medico_ausencia_id, u: q.uid }, c);
    await ej(`UPDATE nomina.ausencias SET estado = 'anulada', nota_estado = :nota, anulado_por = :u, anulado_en = now() WHERE id = :id`, { id: a.id, u: q.uid, nota: d.nota }, c);
    return a;
  });
  await registrarLog(q.uid, 'anular_ausencia', M, `${NOMBRE_AUSENCIA[a.tipo]} de ${a.nombre} (${rangoTxt(a.desde, a.hasta)}) anulada: ${d.nota}`, p, { referencia: a.empleado_id });
  return { mensaje: `Ausencia anulada.${a.medico_ausencia_id ? ' Se quitó de la Agenda del médico.' : ''}` };
}

/** Quita una pendiente (quien prepara la nómina). La revisada no se borra: se anula con su nota. */
export async function quitarAusencia(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const id = idDe(i.id);
  const ok = await ej(`UPDATE nomina.ausencias SET deleted_at = now(), deleted_by = :u WHERE id = :id AND estado = 'pendiente' AND deleted_at IS NULL`, { id, u: q.uid });
  if (!ok) throw new HttpError(409, 'Solo se quita una ausencia que está por aprobar.', 'estado');
  await registrarLog(q.uid, 'quitar_ausencia', M, `Ausencia #${id} quitada`, p, { referencia: id });
  return { mensaje: 'Ausencia quitada.' };
}

/** D5: el subsidio que pagó la SISALRIL se anota al cobrarlo. */
export async function cobrarSubsidio(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(cobroSubsidioSchema, i);
  const ok = await ej(`UPDATE nomina.ausencias SET subsidio_cobrado = :m, subsidio_cobrado_en = :f::date
    WHERE id = :id AND estado = 'aprobada' AND tipo IN ('enfermedad', 'maternidad') AND deleted_at IS NULL`, { id: d.id, m: d.monto, f: d.fecha });
  if (!ok) throw new HttpError(409, 'Solo se anota el cobro de una licencia aprobada con subsidio del SFS.', 'estado');
  await registrarLog(q.uid, 'cobro_subsidio', M, `Subsidio del SFS de la ausencia #${d.id}: RD$ ${d.monto.toFixed(2)} cobrado el ${d.fecha}`, p, { referencia: d.id });
  return { mensaje: 'Cobro del subsidio anotado.' };
}
