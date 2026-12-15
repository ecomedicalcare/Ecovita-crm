import {
  AVISOS_CON_NOTA, AVISOS_DUROS, nombreQuincena, quincenaDe, sumarQuincenas,
  type AvisoRecibo, type DetallePeriodo, type EstadoPeriodo, type LineaGuardada, type ListaPeriodos, type PeriodoFila,
  type ReciboDetalle, type ReciboFila, type TipoLinea,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { hoyRD, puede, type Quien } from './comun';
import { motivoNoAprobar } from './quincenas-escribir';
import { motivoNoPagar } from './quincenas-pago';

/** Lecturas de las quincenas (nom-3): lista, detalle con sus recibos, un recibo línea por línea y el CSV con bitácora. */
const QUIEN = (col: string) => `coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ${col}), '')`;
const HORA = (col: string) => `to_char(${col} AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI')`;
const BLOQUEOS = `((SELECT count(*) FROM jsonb_array_elements(p.avisos) a WHERE (a->>'bloquea')::boolean)
  + (SELECT count(*) FROM nomina.recibos r, jsonb_array_elements(r.avisos) a WHERE r.periodo_id = p.id AND (a->>'bloquea')::boolean))::int`;
const BASE = `SELECT p.id::int, to_char(p.quincena, 'YYYY-MM-DD') AS quincena, p.estado, p.empleados, p.bruto::float, p.descuentos::float,
    p.neto::float, p.costo::float, ${QUIEN('p.calculado_por')} AS "calculadoPor", ${HORA('p.calculado_en')} AS "calculadoEn",
    ${QUIEN('p.aprobado_por')} AS "aprobadoPor", ${HORA('p.aprobado_en')} AS "aprobadoEn", ${BLOQUEOS} AS bloqueos,
    p.calculado_por::int AS calculado_id, p.aprobado_por::int AS aprobado_id, p.avisos, p.nota, p.nota_reabrir AS "notaReabrir",
    ${QUIEN('p.reabierto_por')} AS "reabiertoPor", ${HORA('p.reabierto_en')} AS "reabiertoEn"
  FROM nomina.periodos p`;
type Fila = Omit<PeriodoFila, 'nombre'> & { calculado_id: number | null; aprobado_id: number | null; avisos: AvisoRecibo[]; nota: string | null;
  notaReabrir: string | null; reabiertoPor: string; reabiertoEn: string | null };
const fila = ({ calculado_id: _c, aprobado_id: _ap, avisos: _a, nota: _n, notaReabrir: _r, reabiertoPor: _p, reabiertoEn: _e, ...f }: Fila): PeriodoFila =>
  ({ ...f, nombre: nombreQuincena(f.quincena) });

export async function listarQuincenas(): Promise<ListaPeriodos> {
  const filas = await sel<Fila>(`${BASE} ORDER BY p.quincena DESC LIMIT 48`);
  const abierta = [...filas].reverse().find((f) => f.estado === 'calculada');
  const ultima = filas.find((f) => f.estado !== 'calculada');
  const siguiente = abierta?.quincena ?? (ultima ? sumarQuincenas(ultima.quincena, 1) : quincenaDe(hoyRD()));
  return { filas: filas.map(fila), siguiente };
}

const ORIGEN = `CASE r.pago_origen_tipo WHEN 'caja' THEN (SELECT nombre FROM contabilidad.caja_chica WHERE id = r.pago_origen_id)
  ELSE (SELECT nombre_banco FROM contabilidad.bancos WHERE id = r.pago_origen_id) END`;
const PAGO = `CASE WHEN r.pagado_en IS NULL THEN NULL ELSE json_build_object('forma', r.forma_pago, 'fecha', r.pagado_en::text,
  'referencia', coalesce(r.referencia, ''), 'origen', coalesce(${ORIGEN}, ''), 'pagadoPor', ${QUIEN('r.pagado_por')}) END`;
const RECIBOS = `SELECT r.id::int, r.empleado_id::int AS "empleadoId", coalesce(e.codigo, '') AS codigo,
    e.nombres || ' ' || e.apellidos AS nombre, r.dias::float, r.bruto::float, (r.afp + r.sfs + r.dependientes)::float AS tss,
    r.isr::float, (r.descuentos - r.afp - r.sfs - r.dependientes - r.isr)::float AS otros, r.neto::float, r.costo::float,
    r.avisos, coalesce(e.usuario_id = :uid, false) AS suyo, ${PAGO} AS pago
  FROM nomina.recibos r JOIN nomina.empleados e ON e.id = r.empleado_id`;

export async function verQuincena(q: Quien, id: number): Promise<DetallePeriodo> {
  const p = await uno<Fila>(`${BASE} WHERE p.id = :id`, { id });
  if (!p) throw new HttpError(404, 'Quincena no encontrada.', 'no_encontrado');
  const recibos = await sel<ReciboFila>(`${RECIBOS} WHERE r.periodo_id = :id ORDER BY e.apellidos, e.nombres`, { id, uid: q.uid });
  const vistos = new Set<string>(), avisos: AvisoRecibo[] = [];
  for (const a of [...p.avisos, ...recibos.flatMap((r) => r.avisos)]) if (!vistos.has(a.clave)) { vistos.add(a.clave); avisos.push(a); }
  const aprobar = puede(q, 'puede_aprobar_nomina'), pagar = puede(q, 'puede_pagar_nomina');
  const motivoPagar = pagar && p.estado === 'aprobada' ? motivoNoPagar({ aprobo: p.aprobado_id }, q.uid) : null;
  const duro = avisos.find((a) => (AVISOS_DUROS as readonly string[]).includes(a.clave));
  let motivo: string | null = null;
  if (aprobar && p.estado === 'calculada')
    motivo = await motivoNoAprobar(q, { id: p.id, quincena: p.quincena, estado: p.estado, calculado_por: p.calculado_id }) ?? duro?.texto ?? null;
  return {
    periodo: { ...fila(p), nota: p.nota, notaReabrir: p.notaReabrir, reabiertoPor: p.reabiertoPor, reabiertoEn: p.reabiertoEn },
    avisos, recibos,
    permisos: {
      calcular: puede(q, 'puede_calcular_nomina') && p.estado === 'calculada',
      aprobar: aprobar && p.estado === 'calculada' && motivo === null,
      reabrir: aprobar && p.estado === 'aprobada',
      exportar: true,
      pagar: pagar && p.estado === 'aprobada' && !motivoPagar,
      banco: pagar && p.estado === 'aprobada',
      volantes: pagar && p.estado !== 'calculada',
    },
    motivo, motivoPagar, pideNota: avisos.some((a) => (AVISOS_CON_NOTA as readonly string[]).includes(a.clave)),
  };
}

export async function verRecibo(q: Quien, id: number): Promise<ReciboDetalle> {
  const r = await uno<ReciboDetalle['recibo']>(`SELECT x.*, to_char(p.quincena, 'YYYY-MM-DD') AS quincena, d.salario_mensual::float AS "salarioMensual",
      d.cotizable::float, d.gravable::float, d.afp::float, d.sfs::float, d.dependientes::float, d.afp_empleador::float AS "afpEmpleador",
      d.sfs_empleador::float AS "sfsEmpleador", d.srl::float, d.infotep::float
    FROM (${RECIBOS} WHERE r.id = :id) x JOIN nomina.recibos d ON d.id = x.id JOIN nomina.periodos p ON p.id = d.periodo_id`, { id, uid: q.uid });
  if (!r) throw new HttpError(404, 'Recibo no encontrado.', 'no_encontrado');
  const lineas = await sel<{ clave: string; nombre: string; tipo: TipoLinea; monto: number; explica: string; ot: 'novedad' | 'cuota' | null; oi: number | null; onum: number | null }>(
    `SELECT clave, nombre, tipo, monto::float, explica, origen_tipo AS ot, origen_id::int AS oi, origen_numero AS onum
     FROM nomina.recibo_lineas WHERE recibo_id = :id ORDER BY orden`, { id });
  return { recibo: r, lineas: lineas.map((l): LineaGuardada => ({ clave: l.clave, nombre: l.nombre, tipo: l.tipo, monto: l.monto,
    explica: l.explica, origen: l.ot && l.oi ? { tipo: l.ot, id: l.oi, numero: l.onum } : null })) };
}

/** Celda de texto; lo que empieza como fórmula (=, +, −, @) lleva un apóstrofo para que Excel no lo ejecute. */
export const c = (v: unknown) => { const t = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; }, n2 = (v: number) => v.toFixed(2);

/** CSV de la quincena para Excel («;» con BOM). Lleva salarios: cada descarga queda en la bitácora. */
export async function exportarQuincena(q: Quien, id: number, p: Peticion): Promise<Response> {
  const per = await uno<{ quincena: string; estado: EstadoPeriodo }>(`SELECT to_char(quincena, 'YYYY-MM-DD') AS quincena, estado
    FROM nomina.periodos WHERE id = :id`, { id });
  if (!per) throw new HttpError(404, 'Quincena no encontrada.', 'no_encontrado');
  const filas = await sel<Record<string, string>>(`SELECT coalesce(e.codigo, '') AS codigo, e.nombres || ' ' || e.apellidos AS nombre,
      coalesce(r.dias::text, '') AS dias, r.bruto::text, r.afp::text, r.sfs::text, r.dependientes::text, r.isr::text,
      (r.descuentos - r.afp - r.sfs - r.dependientes - r.isr)::text AS otros, r.neto::text, r.afp_empleador::text AS afpp,
      r.sfs_empleador::text AS sfsp, r.srl::text, r.infotep::text, r.costo::text
    FROM nomina.recibos r JOIN nomina.empleados e ON e.id = r.empleado_id WHERE r.periodo_id = :id ORDER BY e.apellidos, e.nombres`, { id });
  const num = ['bruto', 'afp', 'sfs', 'dependientes', 'isr', 'otros', 'neto', 'afpp', 'sfsp', 'srl', 'infotep', 'costo'];
  const lineas = ['Código;Empleado;Días;Bruto;AFP;SFS;SFS dependientes;ISR;Otros descuentos;Neto;AFP empleador;SFS empleador;SRL;INFOTEP;Costo empleador',
    ...filas.map((f) => [c(f.codigo), c(f.nombre), f.dias, ...num.map((k) => n2(Number(f[k])))].join(';'))];
  await registrarLog(q.uid, 'exportar_quincena', 'nomina', `Exportó la ${nombreQuincena(per.quincena)} (${filas.length} recibos) en CSV`, p, { referencia: id, estricto: true });
  return new Response(`﻿${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="nomina-${per.quincena}.csv"` } });
}
