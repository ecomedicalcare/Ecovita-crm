import type { BandejaConsultorio, EstadoConsultorio, FilaConsultorio } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { cfgBool } from '../acceso/config';
import { nombreMedico, pagada } from '../agenda/comun';
import { esAdmin, medicosActivos, nombreMed, puede, type Quien } from '../historia/comun';
import { edadTxt, fecha as esFecha, fechaSql, hoyRd } from '../historia/util';
import { medicoPedido, puedeAtender } from './comun';

/**
 * Bandeja del consultorio (con-2): cuatro listas sobre las tablas que ya existen (citas, consultas y sus controles).
 * Siempre filtradas por médico en la consulta SQL; `:med` nulo (todos) solo llega si lo pidió el superadmin.
 */
type F = Record<string, unknown>;
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const t = (v: unknown) => (String(v ?? '').trim() || null);
const VC = 'c.deleted_at IS NULL';
/** Datos del paciente que lleva cada fila; `p` es el paciente y `h` su historia. */
const PACIENTE = `p.id AS paciente_id, p.nombre AS p_nombre, p.apellido AS p_apellido, p.sexo, p.fecha_nacimiento::text AS nacio, p.telefono, h.id AS hc_id, h.numero_expediente,
  (SELECT array_agg(a.agente ORDER BY array_position(ARRAY['anafilaxia','severa','moderada','leve'], a.severidad), a.agente)
     FROM clinico.hc_alergias a WHERE a.historia_clinica_id = h.id AND a.deleted_at IS NULL) AS alergias,
  m.id AS medico_id, m.nombre AS m_nombre, m.apellido AS m_apellido, m.sexo AS m_sexo`;
const DE_CONSULTA = `FROM clinico.hc_consultas c JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id AND h.deleted_at IS NULL
  JOIN clinico.pacientes p ON p.id = h.paciente_id AND p.deleted_at IS NULL LEFT JOIN clinico.medicos m ON m.id = c.medico_id`;
const DEL_MEDICO = '(:med::bigint IS NULL OR c.medico_id = :med)';

function fila(x: F, estado: EstadoConsultorio, mas: Partial<FilaConsultorio> = {}): FilaConsultorio {
  return {
    cita_id: n(x.cita_id), consulta_id: n(x.consulta_id), paciente_id: n(x.paciente_id), hc_id: n(x.hc_id),
    nombre: t(`${x.p_nombre ?? ''} ${x.p_apellido ?? ''}`) ?? t(x.nombre) ?? 'Sin nombre', edad: edadTxt(x.nacio as string), sexo: t(x.sexo), expediente: t(x.numero_expediente),
    telefono: t(x.telefono) ?? t(x.c_telefono), alergias: (x.alergias as string[]) ?? [], motivo: t(x.motivo), tipo: t(x.tipo),
    medico_id: n(x.medico_id), medico: nombreMedico({ nombre: x.m_nombre, apellido: x.m_apellido, sexo: x.m_sexo }), fecha: String(x.fecha), estado,
    minutos: n(x.minutos), sin_pagar: false, falta: [], guardada: null, dias: null, ...mas,
  };
}

/** Citas del día sin consulta: primero quien ya está en atención, luego la sala por orden de llegada y al final por hora. */
export async function porAtender(med: number | null, fecha: string): Promise<FilaConsultorio[]> {
  const r = await sel<F>(
    `SELECT c.id AS cita_id, c.nombre, c.telefono AS c_telefono, ${fechaSql('c.fecha')} AS fecha, c.estudio AS motivo, c.estado, c.hora_llegada, c.hora_inicio_atencion, c.pagado_at, c.asiento_id, c.metodo_pago_id, c.costo_final,
            CASE WHEN c.hora_llegada::date = current_date THEN floor(extract(epoch FROM now() - c.hora_llegada) / 60)::int END AS minutos, ${PACIENTE}
       FROM agenda.citas c LEFT JOIN clinico.pacientes p ON p.id = c.paciente_id AND p.deleted_at IS NULL
       LEFT JOIN LATERAL (SELECT x.id, x.numero_expediente FROM clinico.historias_clinicas x WHERE x.paciente_id = p.id AND x.deleted_at IS NULL ORDER BY x.id LIMIT 1) h ON true
       LEFT JOIN clinico.medicos m ON m.id = c.medico_id
      WHERE ${VC} AND ${DEL_MEDICO} AND c.fecha >= :f::date AND c.fecha < :f::date + 1 AND c.estado IN ('pendiente', 'confirmada')
        AND NOT EXISTS (SELECT 1 FROM clinico.hc_consultas x WHERE x.cita_id = c.id AND x.deleted_at IS NULL)
      ORDER BY (c.hora_inicio_atencion IS NULL), (c.hora_llegada IS NULL), c.hora_llegada, c.fecha, c.id LIMIT 200`, { med, f: fecha });
  return r.map((x) => fila(x, x.hora_inicio_atencion ? 'atencion' : x.hora_llegada ? 'sala' : x.estado === 'confirmada' ? 'confirmada' : 'pendiente',
    { sin_pagar: Number(x.costo_final) > 0 && !pagada(x) }));
}

export async function enConsulta(med: number | null): Promise<FilaConsultorio[]> {
  const pideDx = await cfgBool('hc_cerrar_requiere_diagnostico', true);
  const r = await sel<F>(
    `SELECT c.id AS consulta_id, c.cita_id, ${fechaSql('c.fecha_consulta')} AS fecha, c.motivo_consulta AS motivo, c.tipo_consulta AS tipo, ${fechaSql('c.actualizado_en')} AS guardada,
            coalesce(c.diagnostico_nombre, c.diagnostico_cie10, '') AS dx, ${PACIENTE} ${DE_CONSULTA}
      WHERE ${VC} AND ${DEL_MEDICO} AND c.estado = 'borrador' ORDER BY c.fecha_consulta DESC, c.id DESC LIMIT 200`, { med });
  return r.map((x) => fila(x, 'borrador', { guardada: t(x.guardada), falta: [...(t(x.motivo) ? [] : ['motivo']), ...(pideDx && !t(x.dx) ? ['diagnóstico'] : [])] }));
}

/** Controles de los próximos 14 días y los vencidos de los últimos 60, si el paciente no volvió después con el mismo médico. */
export async function seguimiento(med: number | null): Promise<FilaConsultorio[]> {
  const r = await sel<F>(
    `SELECT c.id AS consulta_id, NULL AS cita_id, to_char(c.proximo_control, 'YYYY-MM-DD') AS fecha, coalesce(nullif(c.diagnostico_nombre, ''), c.motivo_consulta) AS motivo,
            (c.proximo_control - current_date)::int AS dias, ${PACIENTE} ${DE_CONSULTA}
      WHERE ${VC} AND ${DEL_MEDICO} AND c.estado = 'cerrada' AND c.proximo_control BETWEEN current_date - 60 AND current_date + 14
        AND NOT EXISTS (SELECT 1 FROM clinico.hc_consultas y WHERE y.historia_clinica_id = c.historia_clinica_id AND y.medico_id = c.medico_id AND y.deleted_at IS NULL
                          AND (y.fecha_consulta, y.id) > (c.fecha_consulta, c.id))
      ORDER BY c.proximo_control, c.id LIMIT 200`, { med });
  return r.map((x) => fila(x, Number(x.dias) < 0 ? 'vencido' : 'proximo', { dias: Number(x.dias) }));
}

async function finalizadas(med: number | null, fecha: string): Promise<FilaConsultorio[]> {
  const r = await sel<F>(
    `SELECT c.id AS consulta_id, c.cita_id, ${fechaSql('c.fecha_consulta')} AS fecha, coalesce(nullif(c.diagnostico_nombre, ''), c.motivo_consulta) AS motivo, c.tipo_consulta AS tipo,
            CASE WHEN ci.hora_inicio_atencion::date = c.cerrada_en::date THEN greatest(1, round(extract(epoch FROM c.cerrada_en - ci.hora_inicio_atencion) / 60))::int END AS minutos, ${PACIENTE}
       ${DE_CONSULTA} LEFT JOIN agenda.citas ci ON ci.id = c.cita_id
      WHERE ${VC} AND ${DEL_MEDICO} AND c.estado = 'cerrada' AND coalesce(c.cerrada_en, c.fecha_consulta) >= :f::date AND coalesce(c.cerrada_en, c.fecha_consulta) < :f::date + 1
      ORDER BY coalesce(c.cerrada_en, c.fecha_consulta) DESC, c.id DESC LIMIT 200`, { med, f: fecha });
  return r.map((x) => fila(x, 'finalizada'));
}

/** El primero que ya espera en la sala. Quien todavía no ha llegado no se llama solo, y a quien falta registrar lo ve Recepción. */
export const siguienteDe = (filas: FilaConsultorio[]): BandejaConsultorio['siguiente'] => {
  const s = filas.find((x) => x.estado === 'sala' && x.cita_id && x.paciente_id);
  return s ? { cita_id: s.cita_id!, nombre: s.nombre } : null;
};

export async function bandeja(q: Quien, s: URLSearchParams): Promise<BandejaConsultorio> {
  const hoy = hoyRd();
  const fecha = esFecha(s.get('fecha')) ?? hoy;
  const med = medicoPedido(q, s.get('medico'));
  const sinMedico = med === 0;
  const [atender, consulta, sigue, hechas, medicos] = await Promise.all([
    sinMedico ? [] : porAtender(med, fecha), sinMedico ? [] : enConsulta(med), sinMedico ? [] : seguimiento(med), sinMedico ? [] : finalizadas(med, fecha),
    esAdmin(q) ? medicosActivos() : [],
  ]);
  return {
    hoy, fecha, medico_id: med || null, sin_medico: sinMedico, medicos: medicos.map((m) => ({ id: Number(m.id), nombre: nombreMed(m) })),
    filas: { atender, consulta, seguimiento: sigue, finalizadas: hechas },
    siguiente: fecha === hoy ? siguienteDe(atender) : null,
    puede: { atender: puedeAtender(q), agendar: puede(q, 'puede_crear_citas') },
  };
}
