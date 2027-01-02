import { anotar } from '@/lib/http';
import { DIAS_CFG, HORARIO_DEF, PARAMS_AGENDA, feriadosOficialesRD, type DatosHorarios, type FeriadoCfg, type HorarioDiaCfg, type ParamAgenda } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { hoyRd, sumarDias } from '../agenda/comun';
import { cerradoAhora, horaTxt } from '../agenda/tv/horario';
import { registrarLog } from '../perfil/registro';
import { exigirCfg, limpio, olvidarTodo, type Quien } from './comun';
import { ponerCfg } from './escribir';

/**
 * Mi empresa › Horarios y feriados = pestaña Horarios del CRM (guardar_horarios + RONDA 33/44): horario por día con
 * pausa, parámetros de agendamiento y feriados en el mismo «Guardar». Lo leen la Agenda, la reserva web y la pantalla
 * de turnos (sistema.horarios_atencion, sistema.dias_festivos y las claves de configuracion_clinica de siempre).
 * Los feriados borrados quedan con deleted_at (el CRM los borraba).
 */
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
type FilaDia = { dia: number; activo: boolean; inicio: string; fin: string; pi: string | null; pf: string | null; max: number };

export async function leerHorarios(q: Quien): Promise<DatosHorarios> {
  exigirCfg(q, 'horarios');
  const filas = new Map((await sel<FilaDia>(`SELECT dia_semana::int AS dia, coalesce(activo, false) AS activo, to_char(hora_inicio,'HH24:MI') AS inicio,
      to_char(hora_fin,'HH24:MI') AS fin, to_char(pausa_inicio,'HH24:MI') AS pi, to_char(pausa_fin,'HH24:MI') AS pf, coalesce(max_citas_dia, 50)::int AS max
    FROM sistema.horarios_atencion WHERE deleted_at IS NULL ORDER BY id DESC`)).map((f) => [f.dia, f]));
  const dias: HorarioDiaCfg[] = HORARIO_DEF.map((d) => {
    const f = filas.get(d.dia);
    return f ? { dia: d.dia, activo: f.activo, inicio: f.inicio || d.inicio, fin: f.fin || d.fin, pausaInicio: f.pi ?? '', pausaFin: f.pf ?? '', max: f.max } : { ...d };
  });
  const params = {} as Record<ParamAgenda, number>;
  for (const [k, [min, max, def]] of Object.entries(PARAMS_AGENDA)) params[k as ParamAgenda] = Math.round(await cfgNum(k, def, min, max));
  // pap-5: el plazo de las citas borradas es el de la pestaña Agenda de la Papelera; aquí solo se ve y se cambia
  params.papelera_citas_dias = Number((await uno<{ dias: number }>("SELECT dias FROM sistema.papelera_plazos WHERE pestana = 'agenda'"))?.dias ?? params.papelera_citas_dias);
  const feriados = await sel<FeriadoCfg>(`SELECT id::int, fecha::text AS fecha, coalesce(nombre, descripcion, '') AS nombre,
      CASE WHEN tipo = 'interno' THEN 'interno' ELSE 'nacional' END AS tipo, coalesce(activo, true) AS activo, coalesce(to_char(hora_cierre,'HH24:MI'), '') AS cierre
    FROM sistema.dias_festivos WHERE deleted_at IS NULL AND fecha IS NOT NULL ORDER BY fecha`);
  const hoy = hoyRd(), y = Number(hoy.slice(0, 4));
  // Pulso: abierto ahora (agEstadoAhora), cupos de la semana y citas de esta semana (lunes a domingo)
  const cerrado = await cerradoAhora().catch(() => ({ abre: null }));
  const dHoy = ((new Date(`${hoy}T00:00:00Z`).getUTCDay() + 6) % 7) + 1, h = dias[dHoy - 1]!;
  const ferHoy = feriados.find((f) => f.fecha === hoy && f.activo);
  const cierra = ferHoy?.cierre && ferHoy.cierre < h.fin ? ferHoy.cierre : h.fin;
  const lunes = sumarDias(hoy, -(dHoy - 1));
  const citas = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.citas WHERE deleted_at IS NULL AND estado <> 'cancelada'
      AND fecha::date BETWEEN :a AND :b`, { a: lunes, b: sumarDias(lunes, 6) }).then((r) => r?.n ?? 0).catch(anotar('configuracion/horarios', 0));
  const ultimo = await uno<{ fecha: string; por: string }>(`SELECT to_char(a.creado_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH24:MI') AS fecha,
      coalesce((SELECT coalesce(nullif(x.nombre, ''), x.usuario) FROM seguridad.usuarios x WHERE x.id = a.usuario_id), '') AS por
    FROM sistema.auditoria a WHERE a.modulo = 'configuracion' AND a.accion = 'cfg:horarios' ORDER BY a.creado_en DESC LIMIT 1`).catch(anotar('configuracion/horarios', null));
  return {
    dias, params, feriados,
    oficiales: { [y]: feriadosOficialesRD(y), [y + 1]: feriadosOficialesRD(y + 1) },
    pulso: { abierto: cerrado === null, cierra: horaTxt(cierra), abre: cerrado?.abre ?? null, citas, hoy },
    ultimo: ultimo ?? null,
  };
}

/** Un día validado como en guardar_horarios: horas HH:MM, máximo 1–500 y la pausa solo si va en orden y cabe. */
function diaValido(d: Partial<HorarioDiaCfg>, def: HorarioDiaCfg) {
  const ini = HM.test(String(d.inicio)) ? String(d.inicio) : '08:00', fin = HM.test(String(d.fin)) ? String(d.fin) : '18:00';
  let pi = HM.test(String(d.pausaInicio)) ? String(d.pausaInicio) : null, pf = HM.test(String(d.pausaFin)) ? String(d.pausaFin) : null;
  if (!pi || !pf || pi >= pf || pi < ini || pf > fin) { pi = null; pf = null; }
  return { dia: def.dia, activo: d.activo === true, ini, fin, pi, pf, max: Math.max(1, Math.min(500, Math.round(Number(d.max)) || 50)) };
}

export async function guardarHorarios(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'horarios');
  const notas: string[] = [];
  const dias = Array.isArray(i.dias) ? (i.dias as Partial<HorarioDiaCfg>[]) : null;
  const fer = (i.feriados ?? {}) as { cambios?: { id: unknown; activo: unknown }[]; borrar?: unknown[]; nuevos?: Partial<FeriadoCfg>[] };
  let nFer = 0;
  await tx(async (t) => {
    if (dias) {
      for (const def of HORARIO_DEF) {
        const v = diaValido(dias.find((x) => Number(x.dia) === def.dia) ?? {}, def);
        const n = await ej(`UPDATE sistema.horarios_atencion SET activo = :activo, hora_inicio = :ini, hora_fin = :fin, pausa_inicio = :pi, pausa_fin = :pf,
            max_citas_dia = :max WHERE dia_semana = :dia AND deleted_at IS NULL`, v, t);
        if (!n) await ej(`INSERT INTO sistema.horarios_atencion (dia_semana, activo, hora_inicio, hora_fin, pausa_inicio, pausa_fin, max_citas_dia)
            VALUES (:dia, :activo, :ini, :fin, :pi, :pf, :max)`, v, t);
      }
      notas.push('horario semanal');
    }
    const borrar = [...new Set((fer.borrar ?? []).map(Number).filter((x) => Number.isInteger(x) && x > 0))];
    if (borrar.length) nFer += await ej(`UPDATE sistema.dias_festivos SET deleted_at = now(), deleted_by = :uid, motivo_borrado = 'Configuración › Horarios'
        WHERE id IN (:ids) AND deleted_at IS NULL`, { ids: borrar, uid: q.uid || null }, t);
    for (const c of (fer.cambios ?? []).slice(0, 400)) {
      const id = Number(c.id);
      if (Number.isInteger(id) && id > 0 && !borrar.includes(id)) nFer += await ej(`UPDATE sistema.dias_festivos SET activo = :a, fecha_actualizacion = now()
          WHERE id = :id AND deleted_at IS NULL AND activo IS DISTINCT FROM :a`, { id, a: c.activo === true }, t);
    }
    for (const f of (fer.nuevos ?? []).slice(0, 60)) {
      const fecha = String(f.fecha ?? ''), nombre = limpio(f.nombre, 120);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(Date.parse(`${fecha}T00:00:00Z`)) || !nombre) continue;
      const v = { fecha, nombre, tipo: f.tipo === 'interno' ? 'interno' : 'nacional', cierre: HM.test(String(f.cierre)) ? String(f.cierre) : null };
      const n = await ej(`UPDATE sistema.dias_festivos SET nombre = :nombre, tipo = :tipo, activo = true, hora_cierre = :cierre, fecha_actualizacion = now()
          WHERE fecha = :fecha AND deleted_at IS NULL`, v, t);
      if (!n) await ej(`INSERT INTO sistema.dias_festivos (fecha, nombre, tipo, activo, hora_cierre, fecha_creacion) VALUES (:fecha, :nombre, :tipo, true, :cierre, now())`, v, t);
      nFer++;
    }
  });
  if (nFer) notas.push(`${nFer} cambio(s) en feriados`);
  // Parámetros de agendamiento: mismas claves y límites (min_booking_days sin tope en el CRM: aquí 0–30, como la pantalla)
  const params = (i.params ?? {}) as Record<string, unknown>;
  const filas = Object.entries(PARAMS_AGENDA).filter(([k]) => k in params).map(([k, [min, max, def]]) => {
    const n = Math.round(Number(params[k]));
    return { clave: k, valor: String(Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def), tipo: 'int' as const };
  });
  const nP = await ponerCfg(q, 'horarios', filas, 'Horarios: parámetros de agendamiento', p);
  if (nP) notas.push('parámetros de agendamiento');
  olvidarTodo();
  if (dias || nFer) await registrarLog(q.uid, 'cfg:horarios', 'configuracion', `Horarios: ${notas.join(', ')}`, p);
  return { mensaje: notas.length ? 'Configuración de horarios guardada.' : 'No había cambios que guardar.' };
}
