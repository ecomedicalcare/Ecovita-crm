import { c, n2 } from './csv';
import {
  AVISOS_CON_NOTA, AVISOS_DUROS, nombrePeriodo, quincenaDe, sumarQuincenas,
  type AvisoRecibo, type DetallePeriodo, type PermisosPeriodo, type EstadoPeriodo, type LineaGuardada, type ListaPeriodos, type PeriodoFila,
  type ReciboDetalle, type ReciboFila, type TipoLinea,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigirDetalle, hoyRD, puede, veRecibos, type Quien } from './comun';
import { armarEspecial } from './especiales-datos';
import { avisosLiquidaciones, detalleGuardado } from './liquidacion-escribir';
import { motivoNoAprobar } from './quincenas-escribir';
import { motivoNoPagar } from './quincenas-pago';
import { faltaCatalogo } from './quincenas-asiento';

/** Lecturas de las quincenas (nom-3): lista, detalle con sus recibos, un recibo línea por línea y el CSV con bitácora. */
const QUIEN = (col: string) => `coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ${col}), '')`;
const HORA = (col: string) => `to_char(${col} AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI')`;
const BLOQUEOS = `((SELECT count(*) FROM jsonb_array_elements(p.avisos) a WHERE (a->>'bloquea')::boolean)
  + (SELECT count(*) FROM nomina.recibos r, jsonb_array_elements(r.avisos) a WHERE r.periodo_id = p.id AND (a->>'bloquea')::boolean))::int`;
const BASE = `SELECT p.id::int, to_char(p.quincena, 'YYYY-MM-DD') AS quincena, p.estado, p.tipo, p.anio, p.etiqueta, p.utilidad::float,
    p.utilidad_fuente AS fuente, p.nota_utilidad AS "notaUtilidad", p.empleados, p.bruto::float, p.descuentos::float,
    p.neto::float, p.costo::float, ${QUIEN('p.calculado_por')} AS "calculadoPor", ${HORA('p.calculado_en')} AS "calculadoEn",
    ${QUIEN('p.aprobado_por')} AS "aprobadoPor", ${HORA('p.aprobado_en')} AS "aprobadoEn", ${BLOQUEOS} AS bloqueos,
    p.calculado_por::int AS calculado_id, p.aprobado_por::int AS aprobado_id, p.avisos, p.nota, p.nota_reabrir AS "notaReabrir",
    ${QUIEN('p.reabierto_por')} AS "reabiertoPor", ${HORA('p.reabierto_en')} AS "reabiertoEn"
  FROM nomina.periodos p`;
type Fila = Omit<PeriodoFila, 'nombre'> & { etiqueta: string | null; utilidad: number | null; fuente: 'contabilidad' | 'manual' | null; notaUtilidad: string | null; calculado_id: number | null; aprobado_id: number | null; avisos: AvisoRecibo[]; nota: string | null;
  notaReabrir: string | null; reabiertoPor: string; reabiertoEn: string | null };
const fila = ({ calculado_id: _c, aprobado_id: _ap, avisos: _a, nota: _n, notaReabrir: _r, reabiertoPor: _p, reabiertoEn: _e, utilidad: _u, fuente: _f,
  notaUtilidad: _nu, etiqueta, ...f }: Fila): PeriodoFila => ({ ...f, nombre: nombrePeriodo(f.tipo, f.quincena, f.anio, etiqueta) });

export async function listarQuincenas(): Promise<ListaPeriodos> {
  const filas = await sel<Fila>(`${BASE} ORDER BY p.quincena DESC LIMIT 48`);
  const qs = filas.filter((f) => f.tipo === 'quincena');
  const abierta = [...qs].reverse().find((f) => f.estado === 'calculada');
  const ultima = qs.find((f) => f.estado !== 'calculada');
  const hoy = hoyRD(), anio = Number(hoy.slice(0, 4));
  const siguiente = abierta?.quincena ?? (ultima ? sumarQuincenas(ultima.quincena, 1) : quincenaDe(hoy));
  return { filas: filas.map(fila), siguiente, especiales: { regalia: anio, bonificacion: anio - 1, aviso: avisoPlazo(filas, hoy) }, liquidaciones: await avisosLiquidaciones(hoy) };
}

/** D2: la regalía se paga a más tardar el 20 de diciembre (CT art. 220); la bonificación, entre 90 y 120 días del cierre (art. 224). */
function avisoPlazo(filas: Fila[], hoy: string): string | null {
  const anio = Number(hoy.slice(0, 4)), pagada = (tipo: string, a: number) => filas.some((f) => f.tipo === tipo && f.anio === a && f.estado === 'pagada');
  if (hoy >= `${anio}-12-01` && !pagada('regalia', anio))
    return hoy > `${anio}-12-20` ? `Venció el plazo de la regalía ${anio} (20 de diciembre): págala cuanto antes.` : `La regalía ${anio} se paga a más tardar el 20 de diciembre.`;
  if (hoy >= `${anio}-03-31` && hoy <= `${anio}-04-30` && !pagada('bonificacion', anio - 1))
    return `La bonificación ${anio - 1} se paga a más tardar el 30 de abril (entre 90 y 120 días después del cierre).`;
  return null;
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

/** Lo que se imprimió, para la bitácora (BTN-005, Carlos 15-dic-2026). */
const DOC_IMPRESO: Record<string, string> = { descargo: 'el recibo de descargo', dgt: 'la comunicación a Trabajo' };

export async function verQuincena(q: Quien, id: number, reporte?: Peticion, doc?: string | null): Promise<DetallePeriodo> {
  const p = await uno<Fila>(`${BASE} WHERE p.id = :id`, { id });
  if (!p) throw new HttpError(404, 'Esa quincena ya no existe: actualiza la lista.', 'no_encontrado');
  // D5 (nom-9): quien solo ve Nómina recibe los totales de la corrida, sin recibos ni detalle por persona
  const detalle = veRecibos(q);
  if (reporte && !detalle) exigirDetalle(q, true);
  // nom-7: el reporte impreso lleva salarios: cada impresión queda en la bitácora
  if (reporte) await registrarLog(q.uid, 'imprimir_corrida', 'nomina', `Imprimió ${DOC_IMPRESO[doc ?? ''] ?? 'el reporte'} de la ${nombrePeriodo(p.tipo, p.quincena, p.anio, p.etiqueta)}`, reporte, { referencia: id, estricto: true });
  const liquidacion = detalle && p.tipo === 'liquidacion' ? await detalleGuardado(p.id) : null;
  const especial = detalle && (p.tipo === 'regalia' || p.tipo === 'bonificacion') ? (await armarEspecial({ tipo: p.tipo, anio: p.anio!, quincena: p.quincena, utilidad: p.utilidad, fuente: p.fuente, nota: p.notaUtilidad })).detalle : null;
  const recibos = await sel<ReciboFila>(`${RECIBOS} WHERE r.periodo_id = :id ORDER BY e.apellidos, e.nombres`, { id, uid: q.uid });
  const vistos = new Set<string>(), avisos: AvisoRecibo[] = [];
  for (const a of [...p.avisos, ...recibos.flatMap((r) => r.avisos)]) if (!vistos.has(a.clave)) { vistos.add(a.clave); avisos.push(a); }
  const aprobar = puede(q, 'puede_aprobar_nomina'), pagar = puede(q, 'puede_pagar_nomina');
  const motivoPagar = pagar && p.estado === 'aprobada' ? motivoNoPagar({ aprobo: p.aprobado_id }, q.uid) : null;
  const duro = avisos.find((a) => (AVISOS_DUROS as readonly string[]).includes(a.clave));
  let motivo: string | null = null;
  if (aprobar && p.estado === 'calculada')
    motivo = await motivoNoAprobar(q, { id: p.id, quincena: p.quincena, estado: p.estado, calculado_por: p.calculado_id, tipo: p.tipo, anio: p.anio, etiqueta: p.etiqueta }) ?? duro?.texto
      ?? (await faltaCatalogo(p.id, p.tipo).then((f) => f && `${f} Cárgalo antes de aprobar.`)) ?? null;
  return {
    periodo: { ...fila(p), nota: p.nota, notaReabrir: p.notaReabrir, reabiertoPor: p.reabiertoPor, reabiertoEn: p.reabiertoEn },
    avisos, recibos: detalle ? recibos : [],
    permisos: {
      calcular: puede(q, 'puede_calcular_nomina') && p.estado === 'calculada',
      aprobar: aprobar && p.estado === 'calculada' && motivo === null,
      // quien cobra en la corrida no la reabre (quincenas-escribir lo rechaza con 403)
      reabrir: aprobar && p.estado === 'aprobada' && !recibos.some((r) => r.suyo),
      exportar: detalle,
      pagar: pagar && p.estado === 'aprobada' && !motivoPagar,
      banco: pagar && p.estado === 'aprobada' && !motivoPagar,
      volantes: pagar && p.estado !== 'calculada',
    } satisfies PermisosPeriodo,
    especial, liquidacion, motivo, motivoPagar,
    permisosLiquidacion: liquidacion ? { editar: puede(q, 'puede_calcular_nomina') && p.estado === 'calculada', anular: puede(q, 'puede_calcular_nomina') && p.estado === 'calculada' } : null, pideNota: avisos.some((a) => (AVISOS_CON_NOTA as readonly string[]).includes(a.clave)),
  };
}

export async function verRecibo(q: Quien, id: number): Promise<ReciboDetalle> {
  exigirDetalle(q, true);
  const r = await uno<ReciboDetalle['recibo']>(`SELECT x.*, to_char(p.quincena, 'YYYY-MM-DD') AS quincena, d.salario_mensual::float AS "salarioMensual",
      d.cotizable::float, d.gravable::float, d.afp::float, d.sfs::float, d.dependientes::float, d.afp_empleador::float AS "afpEmpleador",
      d.sfs_empleador::float AS "sfsEmpleador", d.srl::float, d.infotep::float
    FROM (${RECIBOS} WHERE r.id = :id) x JOIN nomina.recibos d ON d.id = x.id JOIN nomina.periodos p ON p.id = d.periodo_id`, { id, uid: q.uid });
  if (!r) throw new HttpError(404, 'Ese recibo ya no existe: actualiza la lista.', 'no_encontrado');
  const lineas = await sel<{ clave: string; nombre: string; tipo: TipoLinea; monto: number; explica: string; ot: 'novedad' | 'cuota' | null; oi: number | null; onum: number | null }>(
    `SELECT clave, nombre, tipo, monto::float, explica, origen_tipo AS ot, origen_id::int AS oi, origen_numero AS onum
     FROM nomina.recibo_lineas WHERE recibo_id = :id ORDER BY orden`, { id });
  return { recibo: r, lineas: lineas.map((l): LineaGuardada => ({ clave: l.clave, nombre: l.nombre, tipo: l.tipo, monto: l.monto,
    explica: l.explica, origen: l.ot && l.oi ? { tipo: l.ot, id: l.oi, numero: l.onum } : null })) };
}



/** CSV de la quincena para Excel («;» con BOM). Lleva salarios: cada descarga queda en la bitácora. */
export async function exportarQuincena(q: Quien, id: number, p: Peticion): Promise<Response> {
  exigirDetalle(q, true);
  const per = await uno<{ quincena: string; estado: EstadoPeriodo; tipo: PeriodoFila['tipo']; anio: number | null; etiqueta: string | null }>(`SELECT
    to_char(quincena, 'YYYY-MM-DD') AS quincena, estado, tipo, anio, etiqueta FROM nomina.periodos WHERE id = :id`, { id });
  if (!per) throw new HttpError(404, 'Esa quincena ya no existe: actualiza la lista.', 'no_encontrado');
  const filas = await sel<Record<string, string>>(`SELECT coalesce(e.codigo, '') AS codigo, e.nombres || ' ' || e.apellidos AS nombre,
      coalesce(r.dias::text, '') AS dias, r.bruto::text, r.afp::text, r.sfs::text, r.dependientes::text, r.isr::text,
      (r.descuentos - r.afp - r.sfs - r.dependientes - r.isr)::text AS otros, r.neto::text, r.afp_empleador::text AS afpp,
      r.sfs_empleador::text AS sfsp, r.srl::text, r.infotep::text, r.costo::text
    FROM nomina.recibos r JOIN nomina.empleados e ON e.id = r.empleado_id WHERE r.periodo_id = :id ORDER BY e.apellidos, e.nombres`, { id });
  const num = ['bruto', 'afp', 'sfs', 'dependientes', 'isr', 'otros', 'neto', 'afpp', 'sfsp', 'srl', 'infotep', 'costo'];
  const lineas = ['Código;Empleado;Días;Bruto;AFP;SFS;SFS dependientes;ISR;Otros descuentos;Neto;AFP empleador;SFS empleador;SRL;INFOTEP;Costo empleador',
    ...filas.map((f) => [c(f.codigo), c(f.nombre), f.dias, ...num.map((k) => n2(Number(f[k])))].join(';'))];
  await registrarLog(q.uid, 'exportar_quincena', 'nomina', `Exportó la ${nombrePeriodo(per.tipo, per.quincena, per.anio, per.etiqueta)} (${filas.length} recibos) en CSV`, p, { referencia: id, estricto: true });
  return new Response(`﻿${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="nomina-${per.tipo === 'quincena' ? per.quincena : `${per.tipo}-${per.tipo === 'liquidacion' ? id : per.anio}`}.csv"` } });
}
