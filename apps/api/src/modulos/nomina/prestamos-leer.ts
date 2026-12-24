import {
  cuotaMaxima, netoEstimadoQuincena, parametroVigente, escalaVigente, quincenaDe,
  type CuotaPrestamo, type ListaPrestamos, type MovimientoPrestamo, type PrestamoDetalle, type PrestamoFila,
  type ResumenNovedades, type TopeEmpleado,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { T } from '../tesoreria/comun';
import { hoyRD, type Quien } from './comun';
import { SALARIO_HOY } from './empleados-leer';
import { parametros } from './leer';

/**
 * Lecturas de préstamos y avances (nom-2, §3.3): lista con filtros, detalle con su tabla de cuotas y sus movimientos, el
 * tope de la cuota de un empleado (30 % del neto estimado) y las cifras del resumen de Novedades y Préstamos.
 */
const POR_PAGINA = 25;
const QUIEN = (col: string) => `(SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ${col})`;
const BASE = `SELECT p.id::int, p.empleado_id::int, e.nombres || ' ' || e.apellidos AS empleado, e.codigo, p.tipo, p.monto::float,
    p.cuotas, to_char(p.primera, 'YYYY-MM-DD') AS primera, p.saldo::float, p.motivo, p.estado, p.nota_estado,
    ${QUIEN('p.registrado_por')} AS registrado_por, to_char(p.registrado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS registrado_en,
    p.registrado_por = :uid AS propia, coalesce(e.usuario_id = :uid, false) AS suyo, coalesce(p.aprobado_por = :uid, false) AS aprobo,
    (SELECT count(*)::int FROM nomina.prestamo_cuotas k WHERE k.prestamo_id = p.id AND k.estado = 'cobrada') AS cobradas,
    (SELECT to_char(min(k.quincena), 'YYYY-MM-DD') FROM nomina.prestamo_cuotas k WHERE k.prestamo_id = p.id AND k.estado = 'pendiente') AS proxima,
    coalesce((SELECT k.monto::float FROM nomina.prestamo_cuotas k WHERE k.prestamo_id = p.id AND k.estado = 'pendiente' ORDER BY k.quincena LIMIT 1), 0) AS cuota
  FROM nomina.prestamos p JOIN nomina.empleados e ON e.id = p.empleado_id`;

export async function listarPrestamos(q: Quien, s: URLSearchParams): Promise<ListaPrestamos> {
  const estado = s.get('estado') ?? '', tipo = s.get('tipo') ?? '', emp = Number(s.get('empleado')) || 0;
  const pag = Math.max(1, Number(s.get('p')) || 1);
  const w = ['p.deleted_at IS NULL'];
  if (estado === 'vigentes') w.push(`p.estado IN ('registrado', 'aprobado', 'activo')`);
  else if (['registrado', 'aprobado', 'activo', 'saldado', 'rechazado', 'anulado'].includes(estado)) w.push('p.estado = :estado');
  if (tipo === 'avance' || tipo === 'prestamo') w.push('p.tipo = :tipo');
  if (emp) w.push('p.empleado_id = :emp');
  const r = { estado, tipo, emp, uid: q.uid, lim: POR_PAGINA, off: (pag - 1) * POR_PAGINA };
  const [filas, t] = await Promise.all([
    sel<PrestamoFila>(`${BASE} WHERE ${w.join(' AND ')}
      ORDER BY array_position(ARRAY['registrado','aprobado','activo','saldado','rechazado','anulado'], p.estado), p.id DESC LIMIT :lim OFFSET :off`, r),
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.prestamos p WHERE ${w.join(' AND ')}`, r),
  ]);
  return { filas, total: t?.n ?? 0, porPagina: POR_PAGINA };
}

export async function verPrestamo(q: Quien, id: number): Promise<PrestamoDetalle> {
  const p = await uno<PrestamoFila>(`${BASE} WHERE p.id = :id AND p.deleted_at IS NULL`, { id, uid: q.uid });
  if (!p) throw new HttpError(404, 'Ese préstamo ya no existe: actualiza la lista.', 'no_encontrado');
  const [tabla, movimientos] = await Promise.all([
    sel<CuotaPrestamo>(`SELECT numero, to_char(quincena, 'YYYY-MM-DD') AS quincena, monto::float, cobrado::float, estado
      FROM nomina.prestamo_cuotas WHERE prestamo_id = :id ORDER BY numero`, { id }),
    sel<MovimientoPrestamo>(`SELECT m.id::int, m.tipo, to_char(m.fecha, 'YYYY-MM-DD') AS fecha, m.monto::float,
        CASE m.origen_tipo WHEN 'caja' THEN (SELECT ${T.caja.nombre} FROM ${T.caja.tabla} b WHERE b.id = m.origen_id)
          WHEN 'banco' THEN (SELECT ${T.banco.nombre} FROM ${T.banco.tabla} b WHERE b.id = m.origen_id) END AS origen,
        (SELECT a.numero FROM contabilidad.asientos a WHERE a.id = m.asiento_id) AS asiento, m.nota, ${QUIEN('m.creado_por')} AS por
      FROM nomina.prestamo_movimientos m WHERE m.prestamo_id = :id ORDER BY m.fecha, m.id`, { id }),
  ]);
  return { ...p, tabla, movimientos };
}

/** Salario vigente, neto estimado de la quincena y cuota máxima del 30 %, para proponer el número de cuotas. */
export async function topeEmpleado(id: number): Promise<TopeEmpleado> {
  const hoy = hoyRD();
  const e = await uno<{ salario: string | null; saldo: number }>(`SELECT ${SALARIO_HOY}::text AS salario,
      coalesce((SELECT sum(p.saldo) FROM nomina.prestamos p WHERE p.empleado_id = e.id AND p.estado IN ('aprobado', 'activo') AND p.deleted_at IS NULL), 0)::float AS saldo
    FROM nomina.empleados e WHERE e.id = :id AND e.deleted_at IS NULL`, { id, hoy });
  if (!e) throw new HttpError(404, 'Ese empleado ya no existe: actualiza la lista.', 'empleado');
  const salario = e.salario === null ? null : Number(e.salario);
  const par = await parametros();
  const pct = (c: string) => parametroVigente(par.parametros, c, hoy)?.valor ?? 0;
  const neto = salario ? netoEstimadoQuincena(salario, pct('afp_empleado'), pct('sfs_empleado'), escalaVigente(par.isr, hoy)) : 0;
  return { salario, neto, cuota_max: cuotaMaxima(neto), saldo_activo: e.saldo };
}

export async function resumenNovedades(): Promise<ResumenNovedades> {
  const quincena = quincenaDe(hoyRD());
  const r = await uno<Omit<ResumenNovedades, 'quincena'>>(`SELECT
      (SELECT count(*)::int FROM nomina.novedades WHERE estado = 'pendiente' AND deleted_at IS NULL)
        + (SELECT count(*)::int FROM nomina.prestamos WHERE estado = 'registrado' AND deleted_at IS NULL) AS por_aprobar,
      (SELECT count(*)::int FROM nomina.prestamos WHERE estado = 'activo' AND deleted_at IS NULL) AS prestamos_activos,
      coalesce((SELECT sum(saldo) FROM nomina.prestamos WHERE estado = 'activo' AND deleted_at IS NULL), 0)::float AS saldo_prestado,
      coalesce((SELECT sum(k.monto - k.cobrado) FROM nomina.prestamo_cuotas k JOIN nomina.prestamos p ON p.id = k.prestamo_id
        WHERE k.quincena = :q::date AND k.estado = 'pendiente' AND p.estado = 'activo' AND p.deleted_at IS NULL), 0)::float AS cuotas_quincena`, { q: quincena });
  return { ...r!, quincena };
}
