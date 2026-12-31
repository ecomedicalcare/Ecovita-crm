import { puedeCorregir } from './cobros';
import { extrasCita } from './detalleExtra';
import { CANALES_CITA, sistemaVascular, type RegionMapa, type AnioAgenda, type DetalleCita, type EventosAgenda, type KpisAgenda, type OpcionesAgenda } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cacheCorta } from '../../lib/cacheCorta';
import { SQL_CITA, citaDe, duraciones, err, esFecha, estudiosDe, fechaSql, festivos, hoyRd, nombreMedico, puede, sumarDias, titulo, turnosDe, type Quien } from './comun';

/** Lecturas de la Agenda: opciones, citas de un rango (mes, semana, día, lista), detalle, KPIs, año y búsqueda. */
const V = 'c.deleted_at IS NULL';

/**
 * Catálogo de la Agenda (médicos con su horario, horario de atención, ARS y estudios): igual para todos. cap-2: 60 s en la
 * memoria del servidor (lib/cacheCorta.ts; cualquier cambio en la API lo borra). Lo de cada persona va en opciones().
 */
const catalogo = () => cacheCorta('agenda:catalogo', 60_000, async () => {
  const [d, meds, hor, horarios, ars, estudios] = await Promise.all([
    duraciones(),
    sel<Record<string, unknown>>(`SELECT m.id, m.nombre, m.apellido, m.sexo, e.nombre AS especialidad FROM clinico.medicos m LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id
      WHERE m.activo AND m.deleted_at IS NULL ORDER BY m.nombre, m.apellido`),
    sel<Record<string, unknown>>(`SELECT medico_id, dia_semana, to_char(hora_inicio,'HH24:MI') AS i, to_char(hora_fin,'HH24:MI') AS f FROM clinico.medico_horarios WHERE activo`),
    sel<Record<string, unknown>>(`SELECT dia_semana, activo, to_char(hora_inicio,'HH24:MI') AS hi, to_char(hora_fin,'HH24:MI') AS hf, to_char(pausa_inicio,'HH24:MI') AS pi, to_char(pausa_fin,'HH24:MI') AS pf, max_citas_dia
         FROM sistema.horarios_atencion WHERE deleted_at IS NULL ORDER BY dia_semana`),
    sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM finanzas.ars WHERE activa AND deleted_at IS NULL ORDER BY nombre`), // fin-9a
    sel<Record<string, unknown>>(`SELECT id, nombre, duracion_minutos, precio, recurso_id, mapeo_region, vascular_region, vascular_sistema FROM finanzas.items WHERE activo AND tipo_item = 'servicio' AND deleted_at IS NULL ORDER BY nombre`),
  ]);
  return {
    duracion: d.duracion, slot: d.slot, extraPorEstudio: d.extra,
    medicos: meds.map((m) => ({ id: Number(m.id), nombre: String(m.nombre), apellido: String(m.apellido ?? ''), sexo: (m.sexo as string) ?? null, especialidad: (m.especialidad as string) ?? null,
      titulo: titulo(m.sexo), horario: hor.filter((h) => Number(h.medico_id) === Number(m.id)).map((h) => ({ dia: Number(h.dia_semana), inicio: String(h.i), fin: String(h.f) })) })),
    horarios: horarios.map((h) => ({
      dia_semana: Number(h.dia_semana), activo: !!h.activo, hora_inicio: (h.hi as string) ?? null, hora_fin: (h.hf as string) ?? null, pausa_inicio: (h.pi as string) ?? null,
      pausa_fin: (h.pf as string) ?? null, max_citas_dia: h.max_citas_dia == null ? null : Number(h.max_citas_dia) })),
    ars,
    estudios: estudios.map((e) => ({ id: Number(e.id), nombre: String(e.nombre), duracion_minutos: Number(e.duracion_minutos ?? 0) || d.duracion, precio: e.precio == null ? null : Number(e.precio),
      recurso_id: e.recurso_id == null ? null : Number(e.recurso_id), // ag-1c: su sala o equipo
      // map-6b: lo vascular del ítem, para que el tiempo del mapeo se sume al de su Doppler también en el formulario
      ...(e.mapeo_region || e.vascular_region ? { vascular: { mapeo: (e.mapeo_region as RegionMapa) ?? null, doppler: e.mapeo_region ? null : (e.vascular_region as RegionMapa) ?? null,
        sistema: sistemaVascular(e.vascular_sistema) } } : {}) })),
  };
});

export async function opciones(q: Quien): Promise<OpcionesAgenda> {
  const [c, yo] = await Promise.all([
    catalogo(),
    uno<{ id: number }>('SELECT id FROM clinico.medicos WHERE usuario_id = :u AND activo AND deleted_at IS NULL ORDER BY id LIMIT 1', { u: q.uid }),
  ]);
  return {
    hoy: hoyRd(), ...c,
    perm: {
      ver: puede(q, 'puede_ver_citas'), crear: puede(q, 'puede_crear_citas'), editar: puede(q, 'puede_editar_citas'), eliminar: puede(q, 'puede_eliminar_citas'),
      cambiarEstado: puede(q, 'puede_cambiar_estado'), anularCobro: puede(q, 'puede_anular_facturas'), sobrecupo: puede(q, 'puede_agendar_sobrecupo'), precios: puede(q, 'puede_cambiar_precios'), recordatorio: puede(q, 'puede_enviar_recordatorios'), configurar: puede(q, 'puede_configurar_sistema'),
      hc: puede(q, 'puede_ver_historia_clinica'), pacientes: puede(q, 'puede_ver_pacientes'), tareas: puede(q, 'puede_ver_tareas'), corregirCobro: puedeCorregir(q),
    },
    medico: yo ? { id: Number(yo.id) } : null,
  };
}

/** Rango de la vista: semana ISO (lunes a domingo), día, mes o lista (desde/hasta; por defecto este mes + 90 días). */
export function rango(vista: string, fecha: string, desde?: string | null, hasta?: string | null): [string, string] {
  const f = esFecha(fecha) ? fecha : hoyRd();
  if (vista === 'week') { const dw = (new Date(`${f}T00:00:00Z`).getUTCDay() + 6) % 7; const l = sumarDias(f, -dw); return [l, sumarDias(l, 6)]; }
  if (['day', 'medicos', 'sala'].includes(vista)) return [f, f];
  if (vista === 'list') return [esFecha(desde) ? desde : `${hoyRd().slice(0, 8)}01`, esFecha(hasta) ? hasta : sumarDias(hoyRd(), 90)];
  const ini = `${f.slice(0, 8)}01`;
  const fin = new Date(Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)), 0)).toISOString().slice(0, 10);
  return [ini, fin];
}

export async function eventos(f: { vista: string; fecha: string; desde?: string | null; hasta?: string | null; estado?: string; origen?: string; medico?: number; buscar?: string }): Promise<EventosAgenda> {
  const [desde, hasta] = rango(f.vista, f.fecha, f.desde, f.hasta);
  const r: Record<string, unknown> = { d: desde, h: hasta };
  const W = [V, 'c.fecha >= :d::date AND c.fecha < :h::date + 1'];
  if (f.estado) (W.push('c.estado = :e'), (r.e = f.estado));
  if (f.origen === 'web' || f.origen === 'admin') (W.push('c.origen = :o'), (r.o = f.origen));
  else if (f.origen && f.origen in CANALES_CITA) (W.push('c.canal = :o'), (r.o = f.origen)); // Quién agenda: un canal
  if (f.medico) (W.push('(c.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :m AND x.deleted_at IS NULL))'), (r.m = f.medico));
  if (f.buscar) (W.push('(c.nombre ILIKE :b OR c.email ILIKE :b OR c.telefono ILIKE :b OR c.estudio ILIKE :b OR c.cedula_pasaporte ILIKE :b)'), (r.b = `%${f.buscar.replace(/[\\%_]/g, '\\$&')}%`));
  const filas = await sel<Record<string, unknown>>(`${SQL_CITA} WHERE ${W.join(' AND ')} ORDER BY c.fecha, c.id`, r);
  const hoy = hoyRd();
  const [est, d, tur, fes] = await Promise.all([estudiosDe(filas.map((x) => Number(x.id))), duraciones(), turnosDe(hoy), festivos(desde, hasta)]);
  return { citas: filas.map((c) => citaDe(c, est.get(Number(c.id)) ?? [], d, tur, hoy)), festivos: fes, desde, hasta };
}

export async function cita(id: number, q?: Quien): Promise<DetalleCita> {
  const c = await uno<Record<string, unknown>>(`${SQL_CITA} WHERE c.id = :id AND ${V}`, { id });
  if (!c) throw err('Cita no encontrada.', 404, 'no_encontrado');
  const hoy = hoyRd();
  const [est, d, tur, extra, logs, hist] = await Promise.all([
    estudiosDe([id]), duraciones(), turnosDe(hoy),
    uno<Record<string, unknown>>(`SELECT (SELECT nombre FROM seguridad.usuarios WHERE id = :pp) AS pagado_por, (SELECT numero::text FROM contabilidad.asientos WHERE id = :a) AS asiento,
        (SELECT h.id FROM clinico.historias_clinicas h WHERE h.paciente_id = :p AND h.deleted_at IS NULL ORDER BY h.id LIMIT 1) AS hc_id,
        (SELECT codigo FROM clinico.pacientes WHERE id = :p) AS pcod`, { pp: Number(c.pagado_por) || 0, a: Number(c.asiento_id) || 0, p: Number(c.paciente_id) || 0 }),
    sel<{ tipo: string; canal: string; fecha_envio: string; estado: string | null; error: string | null }>(`SELECT tipo, canal, estado, error_detalle AS error, ${fechaSql('fecha_envio')} AS fecha_envio FROM sistema.notificaciones_log WHERE cita_id = :id AND deleted_at IS NULL ORDER BY fecha_envio DESC LIMIT 20`, { id }),
    sel<Record<string, unknown>>(`SELECT h.accion, h.estado_anterior, h.estado_nuevo, h.comentario, ${fechaSql('h.fecha_cambio')} AS fecha, u.nombre AS usuario
        FROM agenda.historial_citas h LEFT JOIN seguridad.usuarios u ON u.id = h.usuario_id WHERE h.cita_id = :id AND h.deleted_at IS NULL ORDER BY h.fecha_cambio DESC, h.id DESC LIMIT 30`, { id }),
  ]);
  const base = citaDe(c, est.get(id) ?? [], d, tur, hoy);
  const fn = c.fecha_nacimiento ? String(c.fecha_nacimiento).slice(0, 10) : null;
  const edad = fn ? Math.floor((Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${fn}T00:00:00Z`)) / (365.25 * 86400_000)) : null;
  return {
    cita: { ...base, direccion: (c.direccion as string) || null, fecha_nacimiento: fn, sexo: (c.sexo as string) || null, nacionalidad: (c.nacionalidad as string) || null, edad,
      pagado_por_nombre: (extra?.pagado_por as string) ?? null, asiento_numero: (extra?.asiento as string) ?? null, hc_id: extra?.hc_id ? Number(extra.hc_id) : null,
      paciente_codigo: (extra?.pcod as string) ?? null },
    extras: q ? await extrasCita(q, id, Number(c.paciente_id) || null) : undefined, // ag-3
    logs, historial: hist.map((h) => ({ accion: String(h.accion ?? ''), estado_anterior: (h.estado_anterior as string) ?? null, estado_nuevo: (h.estado_nuevo as string) ?? null,
      comentario: (h.comentario as string) ?? null, fecha: String(h.fecha ?? ''), usuario: (h.usuario as string) ?? null })),
  };
}

/** KPIs: citas de hoy (por estado y sala), inasistencia, ingreso promedio y estudio más pedido del mes en curso. */
export async function kpis(): Promise<KpisAgenda> {
  const hoy = hoyRd(), ini = `${hoy.slice(0, 8)}01`, fin = rango('month', hoy)[1];
  const iniAnt = rango('month', sumarDias(ini, -1))[0], finAnt = sumarDias(ini, -1);
  const k = (await uno<Record<string, number>>(`SELECT
      count(*) FILTER (WHERE fecha::date = :hoy) AS hoy_n,
      count(*) FILTER (WHERE fecha::date = :hoy AND estado = 'pendiente' AND hora_llegada IS NULL) AS p,
      count(*) FILTER (WHERE fecha::date = :hoy AND estado = 'confirmada' AND hora_llegada IS NULL) AS c,
      count(*) FILTER (WHERE fecha::date = :hoy AND estado IN ('pendiente','confirmada') AND hora_llegada IS NOT NULL AND hora_inicio_atencion IS NULL) AS sala,
      count(*) FILTER (WHERE fecha::date = :hoy AND estado IN ('pendiente','confirmada') AND hora_inicio_atencion IS NOT NULL) AS aten,
      count(*) FILTER (WHERE fecha::date = :hoy AND estado = 'completada') AS x,
      count(*) FILTER (WHERE fecha::date BETWEEN :ini AND :fin AND estado = 'no_show') AS ns,
      count(*) FILTER (WHERE fecha::date BETWEEN :ini AND :fin AND estado = 'cancelada') AS can,
      count(*) FILTER (WHERE fecha::date BETWEEN :ini AND :fin AND estado = 'completada') AS com,
      count(*) FILTER (WHERE fecha::date BETWEEN :ia AND :fa AND estado = 'cancelada') AS can_ant,
      avg(costo_final) FILTER (WHERE fecha::date BETWEEN :ini AND :fin AND estado IN ('confirmada','completada') AND costo_final IS NOT NULL) AS prom,
      count(*) FILTER (WHERE fecha::date BETWEEN :ini AND :fin AND estado IN ('confirmada','completada') AND costo_final IS NOT NULL) AS prom_n
    FROM agenda.citas WHERE deleted_at IS NULL AND fecha >= least(:ia::date, :hoy::date) AND fecha < greatest(:fin::date, :hoy::date) + 1`, { hoy, ini, fin, ia: iniAnt, fa: finAnt })) ?? {};
  const top = await uno<{ estudio: string; n: number }>(`SELECT estudio, count(*) AS n FROM agenda.citas WHERE deleted_at IS NULL AND fecha >= :ini::date AND fecha < :fin::date + 1 AND coalesce(estudio,'') <> ''
      GROUP BY estudio ORDER BY n DESC LIMIT 1`, { ini, fin });
  const sig = await uno<Record<string, unknown>>(`${SQL_CITA} WHERE ${V} AND c.fecha >= :hoy::date AND c.fecha < :hoy::date + 1 AND c.estado IN ('pendiente','confirmada') AND c.hora_inicio_atencion IS NULL
      ORDER BY (c.fecha < now() - interval '30 minutes'), c.fecha, c.id LIMIT 1`, { hoy });
  const sigue = sig ? citaDe(sig, (await estudiosDe([Number(sig.id)])).get(Number(sig.id)) ?? [], await duraciones(), await turnosDe(hoy), hoy) : null;
  const N = (x: unknown) => Number(x ?? 0);
  const base = N(k.ns) + N(k.can) + N(k.com);
  return {
    citas_hoy: N(k.hoy_n), hoy: { pendientes: N(k.p), confirmadas: N(k.c), completadas: N(k.x), en_sala: N(k.sala), en_atencion: N(k.aten) },
    no_show_count: N(k.ns), canceladas_count: N(k.can), canceladas_mes_anterior: N(k.can_ant),
    tasa_inasistencia: base ? Math.round(((N(k.ns) + N(k.can)) / base) * 1000) / 10 : null,
    ingreso_promedio: k.prom == null ? null : Math.round(Number(k.prom) * 100) / 100, ingreso_citas: N(k.prom_n),
    estudio_top: top ? { nombre: top.estudio, n: Number(top.n) } : null, sigue,
  };
}

export async function anio(year: number, medico = 0): Promise<AnioAgenda> {
  const y = year >= 2000 && year <= 2100 ? year : Number(hoyRd().slice(0, 4));
  const r = await sel<Record<string, unknown>>(`SELECT fecha::date::text AS dia, count(*) AS t, count(*) FILTER (WHERE estado='pendiente') AS p, count(*) FILTER (WHERE estado='confirmada') AS c,
      count(*) FILTER (WHERE estado='completada') AS x, count(*) FILTER (WHERE estado='cancelada') AS k FROM agenda.citas c
      WHERE deleted_at IS NULL AND fecha >= :d::date AND fecha < :h::date + 1${medico ? ' AND (c.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :m AND x.deleted_at IS NULL))' : ''} GROUP BY 1`, { d: `${y}-01-01`, h: `${y}-12-31`, m: medico });
  return {
    year: y, festivos: await festivos(`${y}-01-01`, `${y}-12-31`),
    dias: Object.fromEntries(r.map((x) => [String(x.dia), { total: Number(x.t), pendientes: Number(x.p), confirmadas: Number(x.c), completadas: Number(x.x), canceladas: Number(x.k) }])),
  };
}

export async function buscar(texto: string, medico = 0) {
  const t = texto.trim();
  if ([...t].length < 2) return [];
  return (await sel<Record<string, unknown>>(`SELECT c.id, c.nombre, c.estudio, c.telefono, ${fechaSql('c.fecha')} AS fecha, c.estado, m.nombre, m.apellido, m.sexo
      FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id
     WHERE ${V} AND (sistema.sin_tildes(c.nombre) LIKE sistema.sin_tildes(:l) OR c.email ILIKE :l OR c.telefono ILIKE :l OR c.estudio ILIKE :l OR c.cedula_pasaporte ILIKE :l)${medico ? ' AND (c.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :m AND x.deleted_at IS NULL))' : ''}
     ORDER BY c.fecha DESC LIMIT 30`, { l: `%${t.replace(/[\\%_]/g, '\\$&')}%`, m: medico }))
    .map((r) => ({ id: Number(r.id), nombre: String(r.nombre ?? ''), estudio: (r.estudio as string) ?? null, telefono: (r.telefono as string) ?? null, fecha: String(r.fecha), estado: String(r.estado), medico: nombreMedico(r) }));
}
