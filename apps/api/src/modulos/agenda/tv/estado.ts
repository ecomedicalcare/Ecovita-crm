import type { EstadoTv, LlamadoTv, ModoNombreTv, OpcionesTv, TurnoTv } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto } from '../../acceso/config';
import { ahoraRd, hoyRd } from '../comun';
import { cerradoAhora } from './horario';
import { medicoTv, nombreTv } from './nombres';
import { imgPara } from '../../docmed/archivo';

/**
 * Estado de la sala hoy para la pantalla de turnos (tvEstado de agenda-tv.php): quién pasa ahora, la cola por orden de
 * LLEGADA (no por la hora agendada), los llamados de los últimos 10 minutos y, fuera de horario, cuándo abre.
 * El turno (T-01…) es el que se fijó al marcar la llegada (agenda.sala_turnos): no se corre si alguien se cancela.
 */
export async function opcionesTv(): Promise<OpcionesTv> {
  const modo = await cfgTexto('tv_nombre_modo', 'nombre_apellido');
  const voz = (await cfgTexto('tv_voz_texto', '')).trim();
  return {
    titulo: (await cfgTexto('tv_titulo', 'Turnos')).trim() || 'Turnos',
    mensaje: await cfgTexto('tv_mensaje', 'Le llamaremos por su nombre. Gracias por su paciencia.'),
    nombreModo: (['iniciales', 'nombre_apellido', 'completo'].includes(modo) ? modo : 'nombre_apellido') as ModoNombreTv,
    estudio: await cfgBool('tv_mostrar_estudio', true), medico: await cfgBool('tv_mostrar_medico', true), turno: await cfgBool('tv_mostrar_turno', true),
    sonido: await cfgBool('tv_sonido', true), voz: await cfgBool('tv_voz', false), refresco: await cfgNum('tv_refresco', 5, 3, 60),
    vozTexto: voz ? voz.slice(0, 200) : 'Turno {turno}. {nombre}. Favor pasar con {medico}.',
    vozRepetir: await cfgNum('tv_voz_repetir', 2, 1, 3), vozVel: Math.max(0.7, Math.min(1.3, Number(await cfgTexto('tv_voz_velocidad', '0.9')) || 0.9)),
    aviso: await cfgNum('tv_aviso_segundos', 10, 5, 30),
  };
}

/**
 * Logo de la pantalla (logo-2, Carlos 13-dic-2026): el «logo para fondos oscuros» de Mi empresa › Identidad en
 * documentos; si falta, el que se cargaba aparte para la TV y, al final, el principal.
 */
async function logoTv(): Promise<string | null> {
  for (const k of ['clinic_logo_white_path', 'tv_logo_path', 'clinic_logo_path']) {
    const p = (await imgPara((await cfgTexto(k, '')).trim())).trim();
    if (p) return p;
  }
  return null;
}

export async function estadoTv(): Promise<EstadoTv> {
  const o = await opcionesTv();
  const hoy = hoyRd();
  const cab = await cfgTexto('tv_cabecera', 'logo');
  const logo = ['logo', 'ambos'].includes(cab) ? await logoTv() : null;
  const clinica = (await cfgTexto('clinic_nombre_com', '')) || (await cfgTexto('clinic_name', '')) || 'Ecognia';
  const filas = await sel<Record<string, unknown>>(`SELECT c.id, c.nombre, c.paciente_nombre, c.paciente_apellido, c.estudio, c.estado,
      c.hora_inicio_atencion IS NOT NULL AS llamado, floor(extract(epoch FROM now() - c.hora_llegada) / 60)::int AS min_espera,
      floor(extract(epoch FROM now() - c.hora_inicio_atencion))::int AS seg_llamado, t.turno, m.nombre AS mn, m.apellido AS ma, m.sexo AS ms
    FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id
    LEFT JOIN agenda.sala_turnos t ON t.cita_id = c.id AND t.fecha = :f::date
    WHERE c.deleted_at IS NULL AND c.fecha >= :f::date AND c.fecha < :f::date + 1 AND c.hora_llegada IS NOT NULL
    ORDER BY c.hora_llegada, c.id`, { f: hoy });
  const porId = new Map<number, TurnoTv>();
  const atencion: TurnoTv[] = [], espera: TurnoTv[] = [];
  for (const c of filas) {
    const n = Number(c.turno ?? 0);
    const it: TurnoTv = { id: Number(c.id), n, turno: n ? `T-${String(n).padStart(2, '0')}` : '—', nombre: nombreTv(c, o.nombreModo) };
    if (o.estudio) it.estudio = String(c.estudio ?? '');
    if (o.medico) { it.medico = medicoTv(c.mn, c.ma, c.ms); it.medicoVoz = medicoTv(c.mn, c.ma, c.ms, true); }
    porId.set(it.id, it);
    if (!['pendiente', 'confirmada'].includes(String(c.estado))) continue;
    if (c.llamado) atencion.push({ ...it, seg: Math.max(0, Number(c.seg_llamado) || 0) });
    else { const { medicoVoz: _v, ...sinVoz } = it; espera.push({ ...sinVoz, min: Math.max(0, Number(c.min_espera) || 0) }); }
  }
  atencion.sort((a, b) => (a.seg ?? 0) - (b.seg ?? 0)); // el llamado más reciente primero
  const proximas = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.citas WHERE deleted_at IS NULL AND fecha >= :f::date AND fecha < :f::date + 1
      AND estado IN ('pendiente', 'confirmada') AND hora_llegada IS NULL AND fecha >= :a::timestamp`, { f: hoy, a: ahoraRd() }))?.n ?? 0);
  const seq = Number((await uno<{ s: number }>('SELECT coalesce(max(id), 0)::int AS s FROM agenda.sala_llamados WHERE fecha = :f', { f: hoy }))?.s ?? 0);
  const llamados: LlamadoTv[] = [];
  for (const l of await sel<{ s: number; cita_id: number | null; edad: number }>(`SELECT id::int AS s, cita_id, floor(extract(epoch FROM now() - creado_en))::int AS edad
      FROM agenda.sala_llamados WHERE fecha = :f AND creado_en > now() - interval '10 minutes' ORDER BY id`, { f: hoy })) {
    if (!l.cita_id) { llamados.push({ s: l.s, edad: l.edad, prueba: true }); continue; }
    const it = porId.get(Number(l.cita_id));
    if (it) llamados.push({ s: l.s, edad: l.edad, ...it }); // cita que ya no está (eliminada o sin llegada): no se anuncia
  }
  const cerrado = (await cfgBool('tv_fuera_horario', false)) ? await cerradoAhora().catch(() => null) : null;
  return { opc: o, atencion, espera, proximas, seq, llamados, cerrado, clinica, logo, verNombre: cab !== 'logo' || !logo, marca: ['logo', 'ambos'].includes(cab) && !logo };
}
