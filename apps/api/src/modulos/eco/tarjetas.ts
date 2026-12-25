import { METODOS_COBRO, type AccionEco, type TarjetaEco } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { movimientos } from '../agenda/dinero';
import { hoyRd, sumarDias, type Quien } from '../agenda/comun';
import { resumenInv } from '../inventario/leer';
import { SQL_POR_FIRMAR } from '../medicos/por-firmar';
import { enCache } from '../tablero/cache';
import { panelMedico } from '../tablero/medico';
import { panelRecepcion } from '../tablero/recepcion';
import { aviso } from '../tareas/bandeja';
import { decirDia } from './fechas';

/**
 * eco-1b · El resultado de cada módulo para la esfera. Siempre que el panel o el módulo ya tienen esa cuenta, se usa la
 * misma, para que Eco y la pantalla digan lo mismo. Las `frase` se leen en voz alta: solo cuentas, nunca nombres.
 * El permiso de cada una lo revisa resumen.ts antes de llamarla.
 */
export type SinPregunta = Omit<TarjetaEco, 'pregunta'>;
const FILAS = 4;
const n = (v: unknown) => Number(v ?? 0);
const num = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 0 });
const pesos = (v: number) => `RD$ ${num(Math.round(v))}`;
const de = (c: number, uno1: string, varios: string) => `${num(c)} ${c === 1 ? uno1 : varios}`;
const abrir = (clave: string, nombre: string): AccionEco => ({ tipo: 'modulo', clave, txt: `Abrir ${nombre}` });
const hora = (hm: string) => { const [h, m] = hm.split(':').map(Number) as [number, number]; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
const cuando = (dia: string) => { const h = hoyRd(); return dia === h ? 'hoy' : dia === sumarDias(h, -1) ? 'ayer' : dia < h || dia > sumarDias(h, 1) ? decirDia(dia) : 'mañana'; };

/** Las citas de hoy; con médico, solo las suyas (como responde el chat a «¿cuántas citas tengo?»). */
export async function agenda(med: number | null): Promise<SinPregunta> {
  const f = await uno<Record<string, unknown>>(`SELECT count(*) AS total, count(*) FILTER (WHERE c.estado = 'completada') AS hechas,
      count(*) FILTER (WHERE c.estado = 'pendiente') AS sin, count(*) FILTER (WHERE c.estado IN ('cancelada', 'no_show')) AS fuera,
      count(*) FILTER (WHERE c.estado IN ('pendiente', 'confirmada') AND c.hora_llegada IS NOT NULL AND c.hora_inicio_atencion IS NULL) AS sala,
      to_char(min(c.fecha) FILTER (WHERE c.estado IN ('pendiente', 'confirmada') AND c.hora_inicio_atencion IS NULL AND c.fecha >= now()), 'HH24:MI') AS sigue
    FROM agenda.citas c WHERE c.deleted_at IS NULL AND c.fecha >= :hoy::date AND c.fecha < :hoy::date + 1
      AND (:med::bigint IS NULL OR c.medico_id = :med OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :med AND x.deleted_at IS NULL))`, { hoy: hoyRd(), med });
  const total = n(f?.total), sin = n(f?.sin), sigue = f?.sigue ? hora(String(f.sigue)) : null;
  return {
    clave: 'agenda', titulo: 'Agenda', valor: total, dinero: false, texto: total === 1 ? 'cita hoy' : 'citas hoy', aviso: false,
    detalle: sin ? `${sin} por confirmar` : total ? 'Nada por confirmar' : 'El día está libre',
    frase: total ? `Hoy ${med ? 'tienes' : 'hay'} ${de(total, 'cita', 'citas')}${sin ? ` y ${sin === 1 ? 'falta 1' : `faltan ${sin}`} por confirmar` : ''}.` : `Hoy no ${med ? 'tienes' : 'hay'} citas.`,
    filas: [{ txt: 'Atendidas', valor: num(n(f?.hechas)) }, { txt: 'En sala de espera', valor: num(n(f?.sala)) }, { txt: 'Por confirmar', valor: num(sin) },
      ...(n(f?.fuera) ? [{ txt: 'Canceladas o no vinieron', valor: num(n(f?.fuera)) }] : []), { txt: 'Próxima cita', valor: sigue ?? 'No hay más hoy' }],
    accion: abrir('agenda', 'Agenda'),
  };
}

/** El dinero que entró hoy: la misma cuenta del recibo de cierre (agenda/dinero.ts), con las anulaciones restadas. */
export async function ventas(): Promise<SinPregunta> {
  const hoy = hoyRd(), m = await enCache(`eco:dinero:${hoy}`, 60_000, () => movimientos(hoy, hoy));
  const total = Math.round(m.reduce((s, x) => s + x.monto, 0)), cobros = m.filter((x) => x.monto > 0).length;
  const por = METODOS_COBRO.map(([k, txt]) => ({ txt, v: m.filter((x) => x.metodo === k).reduce((s, x) => s + x.monto, 0) })).filter((x) => Math.round(x.v)).sort((a, b) => b.v - a.v);
  const otros = total - Math.round(por.reduce((s, x) => s + x.v, 0));
  return {
    clave: 'ventas', titulo: 'Ventas', valor: total, dinero: true, texto: 'cobrado hoy', aviso: false,
    detalle: cobros ? de(cobros, 'cobro', 'cobros') : 'Sin cobros todavía',
    frase: cobros ? `Hoy se han cobrado ${num(total)} pesos en ${de(cobros, 'cobro', 'cobros')}.` : 'Hoy todavía no se ha cobrado nada.',
    filas: [...por.map((x) => ({ txt: x.txt, valor: pesos(x.v) })), ...(otros ? [{ txt: 'Otros', valor: pesos(otros) }] : [])],
    accion: abrir('ventas', 'Ventas'),
  };
}

/** Informes de PACS en borrador: cuántos y de qué estudio, sin decir de quién. */
export async function pacs(): Promise<SinPregunta> {
  const f = await sel<{ estudio: string; dia: string | null; total: number; viejo: string | null }>(`SELECT coalesce(nullif(trim(e.tipo_estudio), ''), nullif(trim(e.region_anatomica), ''), 'Estudio de imagen') AS estudio,
      (d.f AT TIME ZONE 'America/Santo_Domingo')::date::text AS dia, count(*) OVER ()::int AS total, (min(d.f) OVER () AT TIME ZONE 'America/Santo_Domingo')::date::text AS viejo
    FROM (${SQL_POR_FIRMAR.informe}) d JOIN pacs.estudios e ON e.id = d.id ORDER BY d.f NULLS LAST, d.id LIMIT ${FILAS}`, { id: null });
  const total = n(f[0]?.total), viejo = f[0]?.viejo ? cuando(f[0].viejo) : null;
  return {
    clave: 'pacs', titulo: 'PACS', valor: total, dinero: false, texto: total === 1 ? 'informe por firmar' : 'informes por firmar', aviso: total > 0,
    detalle: !total ? 'Todo firmado' : viejo ? `El más antiguo, ${viejo === 'hoy' || viejo === 'ayer' ? `de ${viejo}` : `del ${viejo}`}` : 'Sin fecha',
    frase: total ? `${total === 1 ? 'Queda' : 'Quedan'} ${de(total, 'informe', 'informes')} por firmar.` : 'No quedan informes por firmar.',
    filas: f.map((x) => ({ txt: x.estudio, valor: x.dia ? cuando(x.dia) : 'sin fecha' })),
    accion: abrir('pacs', 'PACS'),
  };
}

export async function pacientes(): Promise<SinPregunta> {
  const DIA = `(creado_en AT TIME ZONE 'America/Santo_Domingo')::date`;
  const f = await uno<Record<string, unknown>>(`SELECT count(*) FILTER (WHERE creado_en >= now() - interval '7 days') AS sem, count(*) FILTER (WHERE ${DIA} = :hoy::date) AS hoy,
      count(*) FILTER (WHERE ${DIA} >= date_trunc('month', :hoy::date)) AS mes, count(*) AS act FROM clinico.pacientes WHERE deleted_at IS NULL AND activo`, { hoy: hoyRd() });
  const sem = n(f?.sem), act = n(f?.act);
  return {
    clave: 'pacientes', titulo: 'Pacientes', valor: sem, dinero: false, texto: sem === 1 ? 'paciente nuevo' : 'pacientes nuevos', aviso: false, detalle: 'En los últimos 7 días',
    frase: sem ? `En los últimos 7 días ${sem === 1 ? 'entró 1 paciente nuevo' : `entraron ${num(sem)} pacientes nuevos`}.` : 'En los últimos 7 días no entraron pacientes nuevos.',
    filas: [{ txt: 'Nuevos hoy', valor: num(n(f?.hoy)) }, { txt: 'Nuevos este mes', valor: num(n(f?.mes)) }, { txt: 'Pacientes activos', valor: num(act) }],
    accion: abrir('pacientes', 'Pacientes'),
  };
}

export async function tareas(q: Quien): Promise<SinPregunta> {
  const a = await aviso(q), hoy = hoyRd();
  return {
    clave: 'tareas', titulo: 'Tareas', valor: a.total, dinero: false, texto: a.total === 1 ? 'tarea por hacer' : 'tareas por hacer', aviso: a.vencidas > 0,
    detalle: a.vencidas ? de(a.vencidas, 'vencida', 'vencidas') : a.total ? 'Para hoy' : 'Estás al día',
    frase: !a.total ? 'No tienes tareas para hoy.' : `Tienes ${de(a.total, 'tarea', 'tareas')} por hacer${a.vencidas ? `, ${a.vencidas === 1 ? 'una vencida' : `${num(a.vencidas)} vencidas`}` : ''}.`,
    filas: a.tareas.slice(0, FILAS).map((x) => ({ txt: x.titulo, valor: x.fecha < hoy ? 'vencida' : x.hora ? hora(x.hora) : 'hoy' })),
    accion: abrir('tareas', 'Tareas'),
  };
}

export async function inventario(): Promise<SinPregunta> {
  const r = await enCache('eco:inventario', 60_000, resumenInv), c = n(r.kpi.reponer), agotados = n(r.kpi.agotados), vencer = n(r.kpi.por_vencer);
  return {
    clave: 'inventario', titulo: 'Inventario', valor: c, dinero: false, texto: c === 1 ? 'artículo por reponer' : 'artículos por reponer', aviso: c > 0,
    detalle: agotados ? de(agotados, 'agotado', 'agotados') : vencer ? `${num(vencer)} por vencer` : c ? 'Ninguno agotado' : 'Todo en orden',
    frase: c ? `En el inventario hay ${de(c, 'artículo', 'artículos')} por reponer${agotados ? `, ${agotados === 1 ? 'uno agotado' : `${num(agotados)} agotados`}` : ''}.` : 'El inventario está en orden.',
    filas: r.alertas.slice(0, FILAS).map((x) => ({ txt: x.nombre, valor: x.tipo === 'vencido' ? 'vencido' : x.tipo === 'vence' ? 'por vencer' : `${num(x.stock_actual)} de ${num(x.stock_minimo)}` })),
    accion: abrir('inventario', 'Inventario'),
  };
}

// ── El médico: lo suyo, con las mismas tarjetas de su panel (con-5) ──
const listo = <T>(b: { ok: true; d: T } | { ok: false; error: string } | null): T | null => { if (b && !b.ok) throw new Error(b.error); return b?.d ?? null; };

export async function consultas(q: Quien): Promise<SinPregunta | null> {
  const d = listo((await panelMedico(q, false, ['med_consulta'])).consulta);
  return d && {
    clave: 'consultorio', titulo: 'Consultorio', valor: d.total, dinero: false, texto: d.total === 1 ? 'consulta abierta' : 'consultas abiertas', aviso: d.destacadas > 0,
    detalle: d.destacadas ? `${num(d.destacadas)} sin completar` : d.total ? 'Listas para cerrar' : 'Todas cerradas',
    frase: d.total ? `Tienes ${de(d.total, 'consulta abierta', 'consultas abiertas')}.` : 'No tienes consultas abiertas.',
    filas: [{ txt: 'Sin completar', valor: num(d.destacadas) }, { txt: 'Listas para cerrar', valor: num(d.total - d.destacadas) }],
    accion: abrir('consultorio', 'Consultorio'),
  };
}

export async function firmar(q: Quien): Promise<SinPregunta | null> {
  const d = listo((await panelMedico(q, false, ['med_firmar'])).firmar);
  const NOMBRE = { evaluacion: 'Evaluación médica', nota: 'Nota de evolución', informe: 'Informe de PACS' };
  return d && {
    clave: 'firmar', titulo: 'Por firmar', valor: d.total, dinero: false, texto: d.total === 1 ? 'documento por firmar' : 'documentos por firmar', aviso: d.total > 0,
    detalle: d.total ? 'En borrador, a tu nombre' : 'Todo firmado',
    frase: d.total ? `Te ${d.total === 1 ? 'espera' : 'esperan'} ${de(d.total, 'documento', 'documentos')} por firmar.` : 'No tienes documentos por firmar.',
    filas: d.filas.slice(0, FILAS).map((x) => ({ txt: `${NOMBRE[x.clase]}${x.codigo ? ` ${x.codigo}` : ''}`, valor: x.fecha ? cuando(x.fecha.slice(0, 10)) : 'sin fecha' })),
    accion: { tipo: 'ir', ruta: '/', txt: 'Abrir mi panel' },
  };
}

// ── Recepción: lo de su mostrador (con-7) ──
export async function cobrar(q: Quien): Promise<SinPregunta | null> {
  const d = listo((await panelRecepcion(q, ['rec_cobrar'])).cobrar);
  return d && {
    clave: 'cobros', titulo: 'Cobros', valor: d.total, dinero: false, texto: d.total === 1 ? 'cita por cobrar' : 'citas por cobrar', aviso: d.total > 0,
    detalle: d.total ? pesos(d.monto) : 'Todo cobrado',
    frase: d.total ? `${d.total === 1 ? 'Falta' : 'Faltan'} ${de(d.total, 'cita', 'citas')} por cobrar hoy.` : 'No falta ninguna cita por cobrar.',
    filas: d.filas.slice(0, FILAS).map((x) => ({ txt: `${x.fecha.slice(11, 16) === '00:00' ? '' : `${hora(x.fecha.slice(11, 16))}, `}${x.estudio ?? 'consulta'}`, valor: pesos(x.monto) })),
    accion: abrir('agenda', 'Agenda'),
  };
}

export async function confirmar(q: Quien): Promise<SinPregunta | null> {
  const d = listo((await panelRecepcion(q, ['rec_confirmar'])).confirmar);
  return d && {
    clave: 'manana', titulo: 'Citas de mañana', valor: d.total, dinero: false, texto: 'por confirmar mañana', aviso: d.total > 0,
    detalle: d.nota ?? (d.citas ? `De ${de(d.citas, 'cita', 'citas')}` : 'Sin citas mañana'),
    frase: d.total ? `De mañana ${d.total === 1 ? 'falta 1 cita' : `faltan ${num(d.total)} citas`} por confirmar.` : 'Las citas de mañana están confirmadas.',
    filas: d.filas.slice(0, FILAS).map((x) => ({ txt: x.estudio ?? 'Consulta', valor: x.fecha.slice(11, 16) === '00:00' ? 'sin hora' : hora(x.fecha.slice(11, 16)) })),
    accion: { tipo: 'ir', ruta: `/agenda?dia=${d.dia}`, txt: 'Abrir Agenda' },
  };
}
