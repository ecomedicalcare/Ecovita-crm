import { PERMISOS_TARJETA_RECEPCION, type BloqueDash, type CitaRecepcion, type CobroRecepcion, type MananaRecepcion, type RecepcionDash, type RiesgoRecepcion, type SalaRecepcion, type TarjetaPanel, type TarjetaRecepcion } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { fechaSql, hoyRd, nombreMedico, puede, sumarDias, type Quien } from '../agenda/comun';
import { aviso } from '../tareas/bandeja';
import { bloque } from './cache';
import { riesgoManana } from './extras';

/**
 * Panel de Recepción (con-7 · docs/plan-consultorio.md §4.3): quién llegó, a quién cobrarle antes de atender, a quién
 * confirmar y a quién llamar primero. Solo consulta las tarjetas otorgadas y con permiso. No pasa por la caché del
 * tablero: la sala cambia a cada minuto y las tareas son de cada quien.
 */
const FILAS = 6;
/** La sala lleva dos grupos: con cuatro en cada uno la tarjeta no le saca tanto a su vecina. */
const FILAS_SALA = 4;
type F = Record<string, unknown>;
const t = (v: unknown) => String(v ?? '').trim() || null;

/** Lo que Recepción necesita para reconocer y llamar al paciente; ni cédula, ni alergias, ni notas. */
const CITA = `c.id, coalesce(nullif(trim(c.nombre), ''), nullif(trim(concat_ws(' ', c.paciente_nombre, c.paciente_apellido)), ''), 'Sin nombre') AS nombre,
    coalesce(nullif(trim(c.telefono), ''), nullif(trim(p.telefono), '')) AS telefono, c.estudio, ${fechaSql('c.fecha')} AS fecha, c.estado, c.hora_llegada, c.hora_inicio_atencion,
    CASE WHEN c.hora_llegada::date = current_date THEN floor(extract(epoch FROM now() - c.hora_llegada) / 60)::int END AS minutos,
    c.fecha < now() - interval '30 minutes' AND c.fecha::time <> '00:00' AS tarde,
    m.nombre AS m_nombre, m.apellido AS m_apellido, m.sexo AS m_sexo`;
const DE = `FROM agenda.citas c LEFT JOIN clinico.pacientes p ON p.id = c.paciente_id AND p.deleted_at IS NULL LEFT JOIN clinico.medicos m ON m.id = c.medico_id`;
const DEL_DIA = `c.deleted_at IS NULL AND c.estado IN ('pendiente', 'confirmada') AND c.fecha >= :dia::date AND c.fecha < :dia::date + 1`;

const cita = (x: F): CitaRecepcion => ({
  id: Number(x.id), nombre: String(x.nombre), telefono: t(x.telefono), estudio: t(x.estudio), medico: nombreMedico({ nombre: x.m_nombre, apellido: x.m_apellido, sexo: x.m_sexo }),
  fecha: String(x.fecha), estado: x.hora_inicio_atencion ? 'atencion' : x.hora_llegada ? 'sala' : x.estado === 'confirmada' ? 'confirmada' : 'pendiente',
  minutos: x.minutos === null || x.minutos === undefined ? null : Number(x.minutos), tarde: !!x.tarde,
});

export async function panelRecepcion(q: Quien, otorgadas: readonly TarjetaPanel[]): Promise<RecepcionDash> {
  const hoy = hoyRd(), manana = sumarDias(hoy, 1);
  const si = <T>(k: TarjetaRecepcion, fn: () => Promise<T>): Promise<BloqueDash<T>> | null =>
    (otorgadas.includes(k) && PERMISOS_TARJETA_RECEPCION[k].some((x) => puede(q, x)) ? bloque(fn) : null);
  const [sala, cobrar, confirmar, riesgo, tareas] = await Promise.all([
    si('rec_sala', () => salaDe(hoy)), si('rec_cobrar', () => porCobrar(hoy)), si('rec_confirmar', () => porConfirmar(manana)), si('rec_riesgo', () => riesgoDe(hoy)),
    si('rec_tareas', async () => {
      const a = await aviso(q);
      return { total: a.total, vencidas: a.vencidas, filas: a.tareas.map((x) => ({ id: x.id, titulo: x.titulo, fecha: x.fecha, hora: x.hora, prioridad: x.prioridad, vencida: x.vencida, paciente: x.paciente, puede_completar: x.puede_completar })) };
    }),
  ]);
  return { puede: { estado: puede(q, 'puede_cambiar_estado'), ventas: puede(q, 'puede_ver_facturas') }, sala, cobrar, confirmar, riesgo, tareas };
}

/** Quien espera, por orden de llegada; y quien falta por llegar, por hora, con los
 * atrasados al final: así quien no vino en la mañana no tapa a quien viene ahora. Quien ya pasó a atención solo se cuenta. */
async function salaDe(dia: string): Promise<SalaRecepcion> {
  const f = (await sel<F>(`SELECT ${CITA} ${DE} WHERE ${DEL_DIA} ORDER BY c.hora_llegada NULLS LAST, c.fecha, c.id LIMIT 300`, { dia })).map(cita);
  const sala = f.filter((x) => x.estado === 'sala'), llegar = f.filter((x) => x.estado === 'confirmada' || x.estado === 'pendiente').sort((a, b) => Number(a.tarde) - Number(b.tarde));
  return { sala: sala.slice(0, FILAS_SALA), por_llegar: llegar.slice(0, FILAS_SALA), total_sala: sala.length, total_por_llegar: llegar.length, en_atencion: f.length - sala.length - llegar.length };
}

/**
 * Citas de hoy con costo y sin pagar, primero quien ya llegó. Misma idea de «pagada» que la Agenda (agenda/comun.ts). Con
 * factura emitida cuenta su saldo; si es a crédito (vence después de hoy), no se le cobra al paciente antes de atender.
 * La cita que cubre completa la ARS queda en costo 0 y no sale.
 */
async function porCobrar(dia: string) {
  const f = await sel<F>(`SELECT ${CITA}, coalesce(d.saldo, c.costo_final)::float AS monto, d.id AS doc, d.numero, d.origen IS DISTINCT FROM 'cita' AS en_ventas ${DE}
      LEFT JOIN LATERAL (SELECT x.id, coalesce(x.numero, 'sin número') AS numero, x.origen, x.vence, x.total - x.acreditado - x.pagado AS saldo FROM ventas.documentos x
        WHERE x.cita_id = c.id AND x.tipo = 'factura' AND x.estado NOT IN ('borrador', 'anulada') AND x.deleted_at IS NULL ORDER BY x.id DESC LIMIT 1) d ON true
      WHERE ${DEL_DIA} AND c.pagado_at IS NULL AND c.asiento_id IS NULL AND c.costo_final > 0
        AND (d.id IS NULL OR (d.saldo > 0 AND (d.vence IS NULL OR d.vence <= :dia::date)))
      ORDER BY c.hora_llegada NULLS LAST, c.fecha, c.id LIMIT 300`, { dia });
  const filas: CobroRecepcion[] = f.map((x) => ({ ...cita(x), monto: Number(x.monto), factura: x.doc ? { id: Number(x.doc), numero: String(x.numero), en_ventas: !!x.en_ventas } : null }));
  return { total: filas.length, monto: Math.round(filas.reduce((s, x) => s + x.monto, 0) * 100) / 100, filas: filas.slice(0, FILAS) };
}

/** Las de mañana que siguen sin confirmar, por hora, y si ese día es feriado. */
async function porConfirmar(dia: string): Promise<MananaRecepcion> {
  const [f, n, fer] = await Promise.all([
    sel<F>(`SELECT ${CITA}, count(*) OVER ()::int AS total ${DE} WHERE ${DEL_DIA} AND c.estado = 'pendiente' ORDER BY c.fecha, c.id LIMIT ${FILAS}`, { dia }),
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.citas c WHERE ${DEL_DIA}`, { dia }),
    uno<{ nombre: string }>('SELECT nombre FROM sistema.dias_festivos WHERE activo AND deleted_at IS NULL AND fecha = :dia::date LIMIT 1', { dia }),
  ]);
  return { dia, citas: Number(n?.n ?? 0), total: Number(f[0]?.total ?? 0), filas: f.map(cita), nota: fer ? `Feriado: ${fer.nombre}` : null };
}

/** Las de mañana con motivo de verdad (faltas anteriores o primera vez por la web). Las que solo faltan por confirmar ya salen en su tarjeta. */
async function riesgoDe(hoy: string): Promise<{ total: number; filas: RiesgoRecepcion[] }> {
  const r = await riesgoManana(hoy, true);
  const ids = r.slice(0, FILAS).map((x) => x.id);
  if (!ids.length) return { total: 0, filas: [] };
  const c = new Map((await sel<F>(`SELECT ${CITA} ${DE} WHERE c.id IN (:ids)`, { ids })).map((x) => [Number(x.id), cita(x)]));
  return { total: r.length, filas: r.flatMap((x) => { const f = c.get(x.id); return f ? [{ ...f, nivel: x.nivel, motivo: x.motivo }] : []; }) };
}
