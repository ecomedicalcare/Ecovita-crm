import { METODOS_COBRO, redondear2 } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { movimientos } from '../agenda/dinero';

/**
 * Datos del cierre automático del día (av-4, plan §4.4) y del resumen semanal. El dinero sale de la misma fuente que el
 * cierre de la Agenda (`movimientos`, ag-2d), para que los dos digan lo mismo. Solo cifras y nombres del equipo: de los
 * pacientes no va nada (Ley 172-13); el detalle está en Ecognia con su permiso. El cierre informa, no cierra turnos.
 */
const ZONA = 'America/Santo_Domingo';
const enRango = (col: string) => `(${col} AT TIME ZONE '${ZONA}')::date BETWEEN :d::date AND :h::date`;
const nombreUsuario = (col: string) => `coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ${col}), 'Sin usuario')`;

export interface Cifra { nombre: string; total: number; cantidad: number }
export interface Cierre {
  desde: string; hasta: string;
  total: number; cobros: number; metodos: Cifra[];
  seguros: Cifra[]; notas: Cifra; anulaciones: Cifra; descuentos: Cifra & { por: Cifra[] };
  porCobrar: Cifra;
  turnos: { numero: string; usuario: string; estado: string; diferencia: number | null }[];
  origenes: Cifra[];
  ponche?: { nombre: string; entrada: string; salida: string }[];
}

const cifra = (f: { total?: number | null; cantidad?: number | null } | null | undefined, nombre = ''): Cifra =>
  ({ nombre, total: redondear2(Number(f?.total ?? 0)), cantidad: Number(f?.cantidad ?? 0) });

/** ¿Ya existe agenda.citas.canal (quién o por dónde se agendó)? Si no, se agrupa por el origen de la cita. */
async function hayCanal() {
  return !!(await uno(`SELECT 1 FROM information_schema.columns WHERE table_schema = 'agenda' AND table_name = 'citas' AND column_name = 'canal'`));
}

export async function datosCierre(desde: string, hasta: string, conPonche: boolean): Promise<Cierre> {
  const p = { d: desde, h: hasta };
  const origen = (await hayCanal()) ? `coalesce(nullif(c.canal, ''), c.origen, 'otro')` : `coalesce(c.origen, 'otro')`;
  const [mov, seguros, notas, anulaciones, desc, descPor, porCobrar, turnos, origenes, ponche] = await Promise.all([
    movimientos(desde, hasta),
    sel<Cifra>(`SELECT a.nombre, sum(r.monto)::float AS total, count(*)::int AS cantidad FROM finanzas.ars_reclamos r JOIN finanzas.ars a ON a.id = r.ars_id
      WHERE r.estado <> 'anulado' AND r.fecha_servicio BETWEEN :d::date AND :h::date GROUP BY a.nombre ORDER BY 2 DESC`, p),
    uno<{ total: number; cantidad: number }>(`SELECT coalesce(sum(total), 0)::float AS total, count(*)::int AS cantidad FROM ventas.documentos
      WHERE tipo = 'nota_credito' AND estado NOT IN ('borrador', 'anulada') AND deleted_at IS NULL AND ${enRango('creado_en')}`, p),
    uno<{ total: number; cantidad: number }>(`SELECT coalesce(sum(t), 0)::float AS total, count(*)::int AS cantidad FROM (
        SELECT d.total AS t FROM ventas.documentos d WHERE d.tipo = 'factura' AND d.anulada_en IS NOT NULL AND ${enRango('d.anulada_en')}
        UNION ALL SELECT c.monto FROM ventas.cobros c WHERE c.anulado_en IS NOT NULL AND c.monto > 0 AND ${enRango('c.anulado_en')}
          AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.id = c.documento_id AND d.anulada_en IS NOT NULL AND ${enRango('d.anulada_en')})) x`, p),
    uno<{ total: number; cantidad: number }>(`SELECT coalesce(sum(c.costo_original - c.costo_final), 0)::float AS total, count(*)::int AS cantidad FROM agenda.citas c
      WHERE c.deleted_at IS NULL AND c.estado NOT IN ('cancelada', 'no_show') AND c.costo_original > c.costo_final AND ${enRango('c.fecha')}`, p),
    sel<Cifra>(`SELECT ${nombreUsuario('c.descuento_por')} AS nombre, sum(c.costo_original - c.costo_final)::float AS total, count(*)::int AS cantidad FROM agenda.citas c
      WHERE c.deleted_at IS NULL AND c.estado NOT IN ('cancelada', 'no_show') AND c.costo_original > c.costo_final AND ${enRango('c.fecha')}
      GROUP BY c.descuento_por ORDER BY 2 DESC LIMIT 10`, p),
    uno<{ total: number; cantidad: number }>(`SELECT coalesce(sum(coalesce(c.costo_final, 0)), 0)::float AS total, count(*)::int AS cantidad FROM agenda.citas c
      WHERE c.deleted_at IS NULL AND c.estado = 'completada' AND c.pagado_at IS NULL AND coalesce(c.costo_final, 0) > 0 AND ${enRango('c.fecha')}`, p),
    sel<Cierre['turnos'][number]>(`SELECT s.numero, ${nombreUsuario('s.usuario_id')} AS usuario, s.estado, s.diferencia::float AS diferencia
      FROM ventas.caja_sesiones s WHERE (s.estado = 'abierta' AND (s.abierta_en AT TIME ZONE '${ZONA}')::date <= :h::date) OR ${enRango('s.cerrada_en')}
      ORDER BY s.estado, s.abierta_en LIMIT 50`, p),
    sel<Cifra>(`SELECT ${origen} AS nombre, 0::float AS total, count(*)::int AS cantidad FROM agenda.citas c
      WHERE c.deleted_at IS NULL AND ${enRango('c.fecha_registro')} GROUP BY 1 ORDER BY 3 DESC`, p),
    conPonche ? sel<{ nombre: string; entrada: string; salida: string }>(`SELECT e.nombres || ' ' || e.apellidos AS nombre,
        coalesce(to_char(min(m.hora) FILTER (WHERE m.tipo = 'entrada') AT TIME ZONE '${ZONA}', 'HH24:MI'), '—') AS entrada,
        coalesce(to_char(max(m.hora) FILTER (WHERE m.tipo = 'salida') AT TIME ZONE '${ZONA}', 'HH24:MI'), 'sin salida') AS salida
      FROM nomina.marcas m JOIN nomina.empleados e ON e.id = m.empleado_id AND e.deleted_at IS NULL
      WHERE ${enRango('m.hora')} AND NOT EXISTS (SELECT 1 FROM nomina.marcas x WHERE x.reemplaza_id = m.id)
      GROUP BY e.id, e.nombres, e.apellidos ORDER BY 2`, p) : Promise.resolve(undefined),
  ]);
  const metodos = METODOS_COBRO.map(([k, nombre]) => {
    const f = mov.filter((m) => m.metodo === k);
    return { nombre, total: redondear2(f.reduce((a, m) => a + m.monto, 0)), cantidad: f.length };
  }).filter((m) => m.cantidad > 0);
  return {
    desde, hasta, total: redondear2(metodos.reduce((a, m) => a + m.total, 0)), cobros: mov.length, metodos,
    seguros: seguros.map((x) => cifra(x, x.nombre)), notas: cifra(notas), anulaciones: cifra(anulaciones),
    descuentos: { ...cifra(desc), por: descPor.map((x) => cifra(x, x.nombre)) }, porCobrar: cifra(porCobrar), turnos,
    origenes: origenes.map((x) => cifra(x, ORIGEN[x.nombre] ?? x.nombre)), ponche,
  };
}

const ORIGEN: Record<string, string> = { admin: 'Personal de la clínica', web: 'Reserva en línea', recepcionista: 'Recepcionista en línea', eco: 'Eco', conversaciones: 'Conversaciones', serie: 'Cita repetida', jornada: 'Jornada de empresa', pos: 'Punto de venta', otro: 'Otro' };
