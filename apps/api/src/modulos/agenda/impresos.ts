import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfg } from '../acceso/config';
import { err, exigir, fechaSql, hoyRd, log, pagada, puede, type Quien } from './comun';
import { imgPara } from '../docmed/archivo';

/**
 * Datos de los impresos térmicos de la Agenda: recibo de pago (agenda-recibo.php) y ticket de turno (agenda-ticket.php).
 * La web arma el papel (80 o 58 mm) y lo imprime; aquí solo se leen y validan los datos. No son comprobantes fiscales.
 */
const txt = async (k: string, d = '') => String((await cfg(k, d)) ?? d).trim();
const si = async (k: string, d = true) => { const v = await cfg(k, d); return v === true || v === 1 || v === '1'; };

/** Encabezado común: clínica, RNC, dirección, teléfono, ancho del papel y logo. */
export async function papel() {
  const logo = await imgPara(await txt('clinic_logo_path'));
  return {
    ancho: Number(await cfg('tv_ticket_ancho', 80)) === 58 ? 58 : 80, conLogo: await si('tv_ticket_logo'),
    logo: logo.startsWith('data:image/') || (/^[\w./-]+\.(png|jpe?g|webp|gif|svg)$/i.test(logo) && !logo.includes('..')) ? logo : null,
    clinica: (await txt('clinic_nombre_com')) || (await txt('clinic_name', 'ECOMEDICC')),
    rnc: await txt('clinic_rnc'), direccion: await txt('clinic_address'), telefono: await txt('clinic_phone'), especialidad: await txt('clinic_specialty'),
  };
}

export async function recibo(q: Quien, id: number, p: Peticion) {
  exigir(puede(q, 'puede_ver_citas'));
  const c = await uno<Record<string, unknown>>(`SELECT c.*, ${fechaSql('c.fecha')} AS fecha_txt, ${fechaSql('coalesce(c.pagado_at, c.fecha)')} AS pago_txt,
      tp.nombre AS metodo, cch.nombre AS caja, bk.nombre_banco AS banco, u.nombre AS cobro,
      (SELECT coalesce(nullif(ud.nombre, ''), ud.usuario) FROM seguridad.usuarios ud WHERE ud.id = c.descuento_por) AS descuento_por_nombre
    FROM agenda.citas c LEFT JOIN contabilidad.tipos_pago tp ON tp.id = c.metodo_pago_id
    LEFT JOIN contabilidad.caja_chica cch ON c.cuenta_destino_tipo = 'caja' AND cch.id = c.caja_destino_id
    LEFT JOIN contabilidad.bancos bk ON c.cuenta_destino_tipo = 'banco' AND bk.id = c.banco_destino_id
    LEFT JOIN seguridad.usuarios u ON u.id = c.pagado_por
    WHERE c.id = :id AND c.deleted_at IS NULL`, { id });
  if (!c) throw err('No se encontró la cita.', 404, 'no_encontrado');
  if (!pagada(c)) throw err('Esta cita todavía no está cobrada, así que no tiene recibo.', 409, 'sin_cobro');
  let lineas = (await sel<{ estudio: string; costo: string }>('SELECT estudio, costo FROM agenda.cita_estudios WHERE cita_id = :id AND deleted_at IS NULL ORDER BY orden, id', { id }))
    .map((l) => ({ estudio: l.estudio, costo: Number(l.costo) || 0 }));
  if (!lineas.length) lineas = [{ estudio: String(c.estudio ?? ''), costo: Number(c.costo_original ?? c.costo_final ?? 0) }];
  const subtotal = lineas.reduce((s, l) => s + l.costo, 0);
  const total = Number(c.monto_pagado ?? c.costo_final ?? 0);
  await log(q, 'imprimir_recibo', `Recibo de la cita #${id} impreso`, p, id);
  return {
    papel: await papel(), numero: `R-${String(id).padStart(6, '0')}`, pago: String(c.pago_txt), cita: String(c.fecha_txt),
    paciente: String(c.nombre ?? '').trim() || `${String(c.paciente_nombre ?? '')} ${String(c.paciente_apellido ?? '')}`.trim() || 'Paciente', documento: String(c.cedula_pasaporte ?? '').trim() || null, lineas, subtotal, total,
    descuento: Math.max(0, Math.round((subtotal - total) * 100) / 100), motivoDescuento: (c.descuento_motivo as string) || null, descuentoPor: (c.descuento_por_nombre as string) || null,
    metodo: (c.metodo as string) ?? '—', cuenta: c.cuenta_destino_tipo === 'caja' ? String(c.caja ?? 'Caja') : String(c.banco ?? 'Banco'), cobro: (c.cobro as string) || null,
  };
}

const cap = (s: string) => s.toLocaleLowerCase('es').replace(/(^|\s)\p{L}/gu, (m) => m.toLocaleUpperCase('es'));
const primera = (s: unknown) => String(s ?? '').trim().split(/\s+/)[0] ?? '';

export async function ticket(q: Quien, id: number, p: Peticion) {
  exigir(puede(q, 'puede_ver_citas'));
  const c = await uno<Record<string, unknown>>(`SELECT c.*, to_char(c.fecha, 'YYYY-MM-DD') AS dia, to_char(c.fecha, 'HH24:MI') AS hora, ${fechaSql('c.hora_llegada')} AS llegada,
      m.nombre AS mn, m.apellido AS ma, m.sexo AS ms, t.turno
    FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id
    LEFT JOIN agenda.sala_turnos t ON t.cita_id = c.id AND t.fecha = to_char(c.fecha, 'YYYY-MM-DD')::date
    WHERE c.id = :id AND c.deleted_at IS NULL`, { id });
  if (!c) throw err('Cita no encontrada.', 404, 'no_encontrado');
  if (c.dia !== hoyRd()) throw err('El ticket de turno es solo para las citas de hoy.', 409, 'no_hoy');
  if (!c.llegada || !c.turno) throw err('Primero marca la llegada del paciente: ahí se le asigna el turno.', 409, 'sin_llegada');
  const turno = Number(c.turno);
  await log(q, 'imprimir_ticket', `Ticket de turno T-${String(turno).padStart(2, '0')} de la cita #${id} impreso`, p, id); // ag-5 R2
  const delante = c.hora_inicio_atencion ? null : Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.citas x JOIN agenda.sala_turnos t ON t.cita_id = x.id AND t.fecha = :f
      WHERE x.deleted_at IS NULL AND x.estado IN ('pendiente', 'confirmada') AND x.hora_llegada IS NOT NULL AND x.hora_inicio_atencion IS NULL AND x.id <> :id AND t.turno < :t`,
  { f: hoyRd(), id, t: turno }))?.n ?? 0);
  let nom = String(c.paciente_nombre ?? '').trim();
  let ape = String(c.paciente_apellido ?? '').trim();
  if (!nom || !ape) { const pp = String(c.nombre ?? '').trim().split(/\s+/); nom = pp[0] ?? ''; ape = pp.length > 2 ? pp[pp.length - 2]! : (pp[1] ?? ''); }
  return {
    papel: await papel(), turno: `T-${String(turno).padStart(2, '0')}`, delante,
    nombre: await si('tv_ticket_nombre') ? cap(`${primera(nom)} ${primera(ape)}`) : null,
    estudio: await si('tv_ticket_estudio') ? String(c.estudio ?? '') : null,
    medico: await si('tv_ticket_medico') && c.mn ? `${c.ms === 'F' ? 'Dra.' : 'Dr.'} ${cap(primera(c.mn))} ${cap(primera(c.ma))}` : null,
    cita: c.hora === '00:00' ? null : String(c.hora), llegada: String(c.llegada),
    mensaje: (await txt('tv_ticket_mensaje')) || 'Esté atento a la pantalla: le llamaremos por su número de turno.',
    pie: (await txt('tv_ticket_pie')) || 'Gracias por preferirnos',
  };
}
