import { ej, sel } from '@/lib/pg';
import { cfgNum, cfgTexto, recargarConfig } from '../acceso/config';
import { imgPara } from '../docmed/archivo';
import type { Peticion } from '../acceso/registro';
import { err, esFecha, exigir, log, nombreMedico, puede, type Quien } from './comun';

/**
 * Funciones nuevas del «Resumen» (tanda L de la auditoría de la Agenda, 29-dic-2026):
 * - ocupación por médico: las horas de su horario en el período (sin feriados de día entero ni ausencias) frente a las
 *   horas de sus citas (sin canceladas ni «no vino»);
 * - meta de citas por día: la fija quien configura el sistema y se dibuja como línea en la serie diaria.
 */
export async function ocupacion(d: string, h: string, medico: number) {
  const filas = await sel<Record<string, unknown>>(`WITH dias AS (
      SELECT g::date AS f FROM generate_series(:d::date, :h::date, interval '1 day') g
      WHERE NOT EXISTS (SELECT 1 FROM sistema.dias_festivos x WHERE x.fecha = g::date AND x.activo AND x.deleted_at IS NULL AND x.hora_cierre IS NULL)),
    disp AS (SELECT mh.medico_id AS m, sum(extract(epoch FROM mh.hora_fin - mh.hora_inicio) / 60)::int AS min
      FROM dias JOIN clinico.medico_horarios mh ON mh.activo AND mh.dia_semana = extract(isodow FROM dias.f)
      WHERE NOT EXISTS (SELECT 1 FROM clinico.medico_ausencias a WHERE a.medico_id = mh.medico_id AND a.deleted_at IS NULL AND dias.f BETWEEN a.desde AND a.hasta)
      GROUP BY 1),
    ag AS (SELECT coalesce(ce.medico_id, c.medico_id) AS m, sum(coalesce(ce.duracion_minutos, c.duracion_manual, 30))::int AS min
      FROM agenda.citas c LEFT JOIN agenda.cita_estudios ce ON ce.cita_id = c.id AND ce.deleted_at IS NULL
      WHERE c.deleted_at IS NULL AND c.fecha >= :d::date AND c.fecha < :h::date + 1 AND c.estado NOT IN ('cancelada', 'no_show') GROUP BY 1)
    SELECT m.id, m.nombre, m.apellido, m.sexo, coalesce(disp.min, 0) AS disponibles, coalesce(ag.min, 0) AS agendadas
    FROM clinico.medicos m LEFT JOIN disp ON disp.m = m.id LEFT JOIN ag ON ag.m = m.id
    WHERE m.deleted_at IS NULL AND coalesce(disp.min, 0) > 0 AND (:m = 0 OR m.id = :m)
    ORDER BY disponibles DESC, m.nombre LIMIT 8`, { d, h, m: medico });
  return filas.map((f) => ({ id: Number(f.id), nombre: nombreMedico(f) ?? '', disponibles_min: Number(f.disponibles), agendadas_min: Number(f.agendadas) }));
}

export const metaDia = () => cfgNum('agenda_meta_citas_dia', 0, 0, 1000);

export async function guardarMeta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_configurar_sistema'), 'Necesitas el permiso «Configurar el sistema» para fijar la meta.');
  const n = Math.round(Number(i.meta));
  if (!Number.isFinite(n) || n < 0 || n > 1000) throw err('La meta va de 0 a 1.000 citas por día (0 la quita).', 422, 'validacion');
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
      VALUES ('agenda_meta_citas_dia', :v, 'int', 'agenda', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { v: String(n), u: q.uid });
  recargarConfig();
  await log(q, 'agenda_meta', n ? `Meta de la Agenda: ${n} citas por día` : 'Meta de la Agenda quitada', p);
  return { ok: true as const, meta: n, msg: n ? `Meta guardada: ${n} citas por día.` : 'Meta quitada.' };
}

/** «Descargar PDF» del Resumen: queda en la bitácora (docs/seguridad.md) y devuelve los datos de la clínica para el encabezado. */
export async function exportarResumen(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const d = String(i.desde ?? '').slice(0, 10), h = String(i.hasta ?? '').slice(0, 10), m = Number(i.medico) || 0;
  if (!esFecha(d) || !esFecha(h)) throw err('Período inválido.', 422, 'validacion');
  await log(q, 'exportar_resumen', `Resumen de la Agenda en PDF (${d} a ${h}${m ? `, médico #${m}` : ''})`, p);
  return {
    nombre: await cfgTexto('clinic_name', 'Ecognia'), direccion: await cfgTexto('clinic_address', ''), telefono: await cfgTexto('clinic_phone', ''),
    logo: (await imgPara(await cfgTexto('clinic_logo_path', ''))) || null,
  };
}
