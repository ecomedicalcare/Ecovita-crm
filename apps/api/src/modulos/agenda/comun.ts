import { tienePermiso, type AccessClaims, type CanalCita, type CitaAgenda, type EstudioCita, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/** Piezas comunes de la Agenda: permisos, fechas de Santo Domingo, duración, festivos y la fila de cita. */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const exigir = (ok: boolean, msg = 'No tienes permiso para esta acción.') => { if (!ok) throw new HttpError(403, msg, 'sin_permiso'); };
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'agenda', desc, p, { referencia: ref });

export const ahoraRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 19).replace('T', ' ');
export const hoyRd = () => ahoraRd().slice(0, 10);
export const esFecha = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
export const sumarDias = (f: string, n: number) => { const d = new Date(`${f}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const fechaSql = (col: string) => `to_char(${col}, 'YYYY-MM-DD HH24:MI:SS')`;
export const titulo = (sexo: unknown) => (sexo === 'F' ? 'Dra.' : 'Dr.');
export const nombreMedico = (m: { nombre?: unknown; apellido?: unknown; sexo?: unknown }) =>
  m.nombre ? `${titulo(m.sexo)} ${String(m.nombre)} ${String(m.apellido ?? '')}`.trim() : null;

/** Duraciones de Configuraciones (appointment_duration, slot_interval_minutos, minutos_extra_por_estudio_adicional). */
export async function duraciones() {
  return {
    duracion: await cfgNum('appointment_duration', 30, 5, 600), slot: await cfgNum('slot_interval_minutos', 30, 5, 240),
    extra: await cfgNum('minutos_extra_por_estudio_adicional', 10, 0, 240),
  };
}

/** Festivos de día completo (los de medio día, con hora_cierre, no bloquean el día). */
export async function festivos(desde: string, hasta: string) {
  const r = await sel<{ f: string; n: string }>(
    `SELECT fecha::text AS f, nombre AS n FROM sistema.dias_festivos WHERE activo AND deleted_at IS NULL AND hora_cierre IS NULL AND fecha BETWEEN :d AND :h`, { d: desde, h: hasta });
  return Object.fromEntries(r.map((x) => [x.f, x.n]));
}

/** Columnas de una cita para el calendario y el detalle (con médico, cobro y destino del dinero). */
export const SQL_CITA = `SELECT c.*, ${fechaSql('c.fecha')} AS fecha_txt, ${fechaSql('c.hora_llegada')} AS llegada_txt, ${fechaSql('c.hora_inicio_atencion')} AS atencion_txt,
    ${fechaSql('c.pagado_at')} AS pagado_txt, ${fechaSql('c.fecha_registro')} AS registro_txt, ${fechaSql('c.ultimo_recordatorio')} AS recordatorio_txt,
    m.nombre AS m_nombre, m.apellido AS m_apellido, m.sexo AS m_sexo, tp.nombre AS metodo_pago_nombre, ars.nombre AS ars_nombre,
    (SELECT coalesce(nullif(trim(uc.nombre), ''), uc.usuario) FROM seguridad.usuarios uc WHERE uc.id = c.creado_por) AS creado_por_nombre,
    CASE c.cuenta_destino_tipo WHEN 'caja' THEN cch.nombre || ' (Caja Chica)' WHEN 'banco' THEN bk.nombre_banco || coalesce(' — ' || bk.numero_cuenta, '') END AS cuenta_destino_nombre
  FROM agenda.citas c
  LEFT JOIN clinico.medicos m ON m.id = c.medico_id
  LEFT JOIN contabilidad.tipos_pago tp ON tp.id = c.metodo_pago_id
  LEFT JOIN finanzas.ars ars ON ars.id = c.ars_id
  LEFT JOIN contabilidad.caja_chica cch ON c.cuenta_destino_tipo = 'caja' AND cch.id = c.caja_destino_id
  LEFT JOIN contabilidad.bancos bk ON c.cuenta_destino_tipo = 'banco' AND bk.id = c.banco_destino_id`;

const n = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
export const pagada = (c: Record<string, unknown>) => !!c.pagado_at || !!c.asiento_id || (c.estado === 'completada' && !!c.metodo_pago_id);
/** flu-2 / H9: número de la factura vigente de la cita (si la tiene): mientras exista, la cita no se cancela ni se borra. */
export const facturaVigente = async (id: number, c?: Cliente) => (await uno<{ n: string }>(`SELECT coalesce(numero, 'borrador') AS n FROM ventas.documentos
  WHERE cita_id = :id AND tipo = 'factura' AND estado <> 'anulada' AND deleted_at IS NULL LIMIT 1`, { id }, c))?.n ?? '';

/** ¿Ya se aplicó la migración 016 (descuento por estudio)? Hasta que el superadmin la corra desde /migracion, todo
 * funciona como antes (sin descuento por línea). Se pregunta una vez. */
let desc16: Promise<boolean> | null = null;
export const hayDescEstudio = () => (desc16 ??= uno<{ n: number }>(`SELECT count(*)::int AS n FROM information_schema.columns
    WHERE table_schema = 'agenda' AND table_name = 'cita_estudios' AND column_name = 'descuento_tipo'`).then((r) => Number(r?.n ?? 0) > 0).catch(() => false));

/** Estudios de varias citas de una vez (sin N+1). */
export async function estudiosDe(ids: number[], q?: Cliente) {
  const por = new Map<number, EstudioCita[]>();
  if (!ids.length) return por;
  for (const e of await sel<Record<string, unknown>>(
    `SELECT ce.cita_id, ce.item_id, ce.estudio, ce.costo, ce.cobertura, ce.medico_id, ce.duracion_minutos, m.nombre, m.apellido, m.sexo${(await hayDescEstudio()) ? ', ce.costo_bruto, ce.descuento_tipo, ce.descuento_valor' : ''}
       FROM agenda.cita_estudios ce LEFT JOIN clinico.medicos m ON m.id = ce.medico_id
      WHERE ce.cita_id IN (:ids) AND ce.deleted_at IS NULL ORDER BY ce.orden, ce.id`, { ids }, q)) {
    const l = por.get(Number(e.cita_id)) ?? [];
    l.push({ item_id: n(e.item_id), estudio: String(e.estudio ?? ''), costo: Number(e.costo ?? 0), medico_id: n(e.medico_id), medico_nombre: nombreMedico(e), duracion_minutos: Number(e.duracion_minutos ?? 0),
      costo_bruto: e.costo_bruto == null ? null : Number(e.costo_bruto), descuento_tipo: (e.descuento_tipo as EstudioCita['descuento_tipo']) ?? null, descuento_valor: e.descuento_valor == null ? null : Number(e.descuento_valor), cobertura: Number(e.cobertura ?? 0) });
    por.set(Number(e.cita_id), l);
  }
  return por;
}

/** Fila → cita del calendario. Duración: la fijada a mano, la de sus estudios (mayor + extra por cada adicional) o la global. */
export function citaDe(c: Record<string, unknown>, est: EstudioCita[], d: { duracion: number; extra: number }, turnos: Map<number, { turno: number; veces: number }>, hoy: string): CitaAgenda {
  const fecha = String(c.fecha_txt ?? '');
  const hora = fecha.slice(11, 16);
  const durs = est.map((e) => e.duracion_minutos).filter((x) => x > 0);
  const manual = Number(c.duracion_manual) > 0 ? Number(c.duracion_manual) : null;
  const t = fecha.slice(0, 10) === hoy ? turnos.get(Number(c.id)) : undefined;
  return {
    id: Number(c.id), nombre: String(c.nombre || [c.paciente_nombre, c.paciente_apellido].filter(Boolean).join(' ') || 'Sin nombre'), estudio: (c.estudio as string) ?? null, estudios: est, email: (c.email as string) || null, telefono: (c.telefono as string) || null,
    fecha, hora: hora === '00:00' ? null : hora, estado: String(c.estado ?? 'pendiente'), notas: (c.notas as string) || null, origen: (c.origen as string) || null, canal: (c.canal as CanalCita) || 'admin', creado_por_nombre: (c.creado_por_nombre as string) || null, urgente: !!c.urgente,
    item_id: n(c.item_id), costo_original: n(c.costo_original), descuento_tipo: (c.descuento_tipo as string) || null, descuento_valor: n(c.descuento_valor),
    descuento_motivo: (c.descuento_motivo as string) || null, costo_final: n(c.costo_final), cedula_pasaporte: (c.cedula_pasaporte as string) || null,
    medico_id: n(c.medico_id), medico_nombre: nombreMedico({ nombre: c.m_nombre, apellido: c.m_apellido, sexo: c.m_sexo }), paciente_id: n(c.paciente_id),
    metodo_pago_nombre: (c.metodo_pago_nombre as string) || null, cuenta_destino_nombre: (c.cuenta_destino_nombre as string) || null, asiento_id: n(c.asiento_id),
    ars_id: n(c.ars_id), ars_nombre: (c.ars_nombre as string) || null, ars_afiliado: (c.ars_afiliado as string) || null, ars_autorizacion: (c.ars_autorizacion as string) || null, ars_plan: (c.ars_plan as string) || null,
    serie_id: n(c.serie_id), serie_n: n(c.serie_n), // ag-1d
    cobertura: Number(c.cobertura ?? 0),
    metodo_pago_id: n(c.metodo_pago_id), cuenta_destino_tipo: c.cuenta_destino_tipo === 'caja' || c.cuenta_destino_tipo === 'banco' ? c.cuenta_destino_tipo : null,
    caja_destino_id: n(c.caja_destino_id), banco_destino_id: n(c.banco_destino_id),
    pagado: pagada(c), pagado_at: (c.pagado_txt as string) || null, monto_pagado: n(c.monto_pagado), hora_llegada: (c.llegada_txt as string) || null,
    hora_inicio_atencion: (c.atencion_txt as string) || null, turno: t ? `T-${String(t.turno).padStart(2, '0')}` : null, llamados: t?.veces ?? 0,
    duracion: manual ?? (durs.length ? Math.max(...durs) + d.extra * (durs.length - 1) : d.duracion), duracion_manual: manual,
    imagen_receta: (c.imagen_receta as string) || null, mensaje_contacto: (c.mensaje_contacto as string) || null,
    fecha_registro: (c.registro_txt as string) || null, ultimo_recordatorio: (c.recordatorio_txt as string) || null,
  };
}

/** Turnos de hoy en la sala (cita → número y veces que se le llamó). */
export async function turnosDe(fecha: string, q?: Cliente) {
  return new Map((await sel<{ cita_id: number; turno: number; veces: number }>('SELECT cita_id, turno, veces FROM agenda.sala_turnos WHERE fecha = :f', { f: fecha }, q))
    .map((t) => [Number(t.cita_id), { turno: Number(t.turno), veces: Number(t.veces) }]));
}

/** flu-1 / D2 (Carlos): una cita cobrada con factura cuyo cobro está en un turno de Ventas cuenta SOLO en el cierre de Ventas. */
export const SOLO_EN_VENTAS = `AND NOT EXISTS (SELECT 1 FROM ventas.documentos vd JOIN ventas.cobros vc ON vc.documento_id = vd.id AND vc.anulado_en IS NULL AND vc.caja_sesion_id IS NOT NULL
        WHERE vd.cita_id = c.id AND vd.tipo = 'factura' AND vd.estado <> 'anulada' AND vd.deleted_at IS NULL)`;
