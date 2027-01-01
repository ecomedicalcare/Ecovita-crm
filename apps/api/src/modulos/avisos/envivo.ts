import { METODOS_COBRO, tienePermiso, redondear2, type EnVivo } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { movimientos } from '../agenda/dinero';
import { diaClinica } from '../tablero/dia';
import { temasDe, type Quien } from './comun';
import { porHora } from './envivo-horas';

/**
 * Pantalla «En vivo» (av-2, plan §4.7; como la app del dueño de Toast y el «Quién está trabajando» de Square): lo de hoy
 * en la clínica, en hora de Santo Domingo. Cada bloque sale solo si el tema de aviso de la persona lo permite. El
 * paciente va abreviado («Juan P.»): el detalle está en la factura, con su permiso.
 */
const ZONA = 'America/Santo_Domingo';
const HOY = `(now() AT TIME ZONE '${ZONA}')::date`;
const esHoy = (col: string) => `(${col} AT TIME ZONE '${ZONA}')::date = ${HOY}`;
const nombreUsuario = (col: string) => `coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ${col}), '')`;

/** «Juan Pérez Gómez» → «Juan P.»; consumidor final queda igual. */
export function abreviar(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  if (p.length < 2 || /consumidor/i.test(nombre)) return nombre.trim();
  return `${p[0]} ${p[1]!.charAt(0).toUpperCase()}.`;
}

export async function enVivo(q: Quien): Promise<EnVivo> {
  const temas = temasDe(q.claims.rol, q.claims.permisos);
  const r: EnVivo = { actualizado: new Date().toISOString(), temas };
  const tareas: Promise<void>[] = [];

  if (temas.includes('cobros')) tareas.push((async () => {
    // Total y métodos de la misma fuente que el cierre (cobros de Ventas y de citas sin factura, menos lo anulado)
    const dias = (await uno<{ d: string; a: string; t: string }>(`SELECT to_char(${HOY}, 'YYYY-MM-DD') AS d, to_char(${HOY} - 7, 'YYYY-MM-DD') AS a,
      to_char(now() AT TIME ZONE '${ZONA}', 'HH24:MI:SS') AS t`))!;
    const [hoy, antes, ultimos, pend] = await Promise.all([
      movimientos(dias.d, dias.d),
      // El mismo día de la semana pasada: se compara contra lo cobrado hasta esta misma hora
      movimientos(dias.a, dias.a),
      sel<{ id: number; hora: string; monto: number; moneda: string; metodo: string; cliente: string; cajero: string; documento: string }>(`SELECT * FROM (
          SELECT c.id::int AS id, to_char(c.fecha AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora, c.monto::float AS monto, d.moneda, c.metodo, d.cliente_nombre AS cliente,
            ${nombreUsuario('c.creado_por')} AS cajero, coalesce(d.ncf, d.numero, '') AS documento, c.fecha AS t
          FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.anulado_en IS NULL AND c.monto > 0 AND ${esHoy('c.fecha')}
          UNION ALL
          SELECT -p.id::int, to_char(p.creado_en AT TIME ZONE '${ZONA}', 'HH24:MI'), p.monto::float, 'DOP', coalesce(p.metodo, 'otro'),
            coalesce(nullif(trim(ci.nombre), ''), trim(coalesce(ci.paciente_nombre, '') || ' ' || coalesce(ci.paciente_apellido, ''))), ${nombreUsuario('p.creado_por')}, 'Cita sin factura', p.creado_en
          FROM agenda.cita_pagos p JOIN agenda.citas ci ON ci.id = p.cita_id WHERE p.deleted_at IS NULL AND p.anulado_en IS NULL AND ${esHoy('p.creado_en')}
            AND NOT EXISTS (SELECT 1 FROM ventas.documentos vd WHERE vd.cita_id = p.cita_id AND vd.tipo = 'factura' AND vd.estado <> 'anulada' AND vd.deleted_at IS NULL)
        ) x ORDER BY t DESC LIMIT 25`),
      // Atendidas hoy y sin cobrar (misma regla que el Resumen de la Agenda)
      uno<{ n: number; m: number }>(`SELECT count(*)::int AS n, coalesce(sum(c.costo_final), 0)::float AS m FROM agenda.citas c
        WHERE c.deleted_at IS NULL AND ${esHoy('c.fecha')} AND c.estado = 'completada' AND c.pagado_at IS NULL AND c.costo_final > 0`),
    ]);
    const metodos = METODOS_COBRO.map(([k]) => {
      const f = hoy.filter((m) => m.metodo === k);
      return { metodo: k as string, total: redondear2(f.reduce((a, m) => a + m.monto, 0)), cobros: f.filter((m) => m.monto > 0).length };
    }).filter((m) => m.cobros > 0 || m.total !== 0);
    r.cobros = { total: redondear2(metodos.reduce((a, m) => a + m.total, 0)), cantidad: hoy.filter((m) => m.monto > 0).length, metodos,
      ultimos: ultimos.map(({ t: _t, ...x }: typeof ultimos[number] & { t?: unknown }) => ({ ...x, cliente: abreviar(x.cliente) })),
      ...porHora(hoy, antes, dias.t), por_cobrar: { citas: pend?.n ?? 0, monto: redondear2(pend?.m ?? 0) } };
  })());

  if (tienePermiso(q.claims.permisos, q.claims.rol, 'puede_ver_citas')) tareas.push(diaClinica().then((x) => { r.dia = x; }));

  if (temas.includes('anulaciones')) tareas.push((async () => {
    r.excepciones = await sel<{ tipo: string; hora: string; monto: number; detalle: string; quien: string }>(`
      SELECT 'Cobro anulado' AS tipo, to_char(c.anulado_en AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora, c.monto::float AS monto,
        coalesce(c.motivo_anulacion, '') AS detalle, ${nombreUsuario('c.anulado_por')} AS quien, c.anulado_en AS t
      FROM ventas.cobros c WHERE c.anulado_en IS NOT NULL AND ${esHoy('c.anulado_en')}
      UNION ALL
      SELECT 'Factura anulada', to_char(d.anulada_en AT TIME ZONE '${ZONA}', 'HH24:MI'), d.total::float, coalesce(d.ncf, d.numero, ''), ${nombreUsuario('d.anulada_por')}, d.anulada_en
      FROM ventas.documentos d WHERE d.tipo = 'factura' AND d.anulada_en IS NOT NULL AND ${esHoy('d.anulada_en')}
      UNION ALL
      SELECT 'Nota de crédito', to_char(d.creado_en AT TIME ZONE '${ZONA}', 'HH24:MI'), d.total::float, coalesce(d.ncf, d.numero, ''), ${nombreUsuario('d.creado_por')}, d.creado_en
      FROM ventas.documentos d WHERE d.tipo = 'nota_credito' AND d.estado <> 'borrador' AND d.deleted_at IS NULL AND ${esHoy('d.creado_en')}
      ORDER BY t DESC LIMIT 25`);
  })());

  if (temas.includes('caja')) tareas.push((async () => {
    r.caja = await sel<{ numero: string; usuario: string; estado: string; abierta: string; diferencia: number | null }>(`SELECT c.numero, ${nombreUsuario('c.usuario_id')} AS usuario,
        c.estado, to_char(c.abierta_en AT TIME ZONE '${ZONA}', 'HH24:MI') AS abierta, c.diferencia::float AS diferencia
      FROM ventas.caja_sesiones c WHERE c.estado <> 'cerrada' OR ${esHoy('c.cerrada_en')} ORDER BY c.abierta_en DESC LIMIT 20`);
  })());

  if (temas.includes('asistencia')) tareas.push((async () => {
    r.asistencia = await sel<{ nombre: string; entrada: string; salida: string; dentro: boolean }>(`SELECT e.nombres || ' ' || e.apellidos AS nombre,
        to_char(min(m.hora) FILTER (WHERE m.tipo = 'entrada') AT TIME ZONE '${ZONA}', 'HH24:MI') AS entrada,
        coalesce(to_char(max(m.hora) FILTER (WHERE m.tipo = 'salida') AT TIME ZONE '${ZONA}', 'HH24:MI'), '') AS salida,
        (array_agg(m.tipo ORDER BY m.hora DESC))[1] <> 'salida' AS dentro
      FROM nomina.marcas m JOIN nomina.empleados e ON e.id = m.empleado_id AND e.deleted_at IS NULL
      WHERE ${esHoy('m.hora')} AND NOT EXISTS (SELECT 1 FROM nomina.marcas x WHERE x.reemplaza_id = m.id)
      GROUP BY e.id, e.nombres, e.apellidos ORDER BY dentro DESC, entrada`);
  })());

  await Promise.all(tareas);
  return r;
}
