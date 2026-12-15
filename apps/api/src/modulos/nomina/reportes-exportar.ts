import { NOMBRE_AGRUPAR, type ReporteNomina } from '@ecovita/shared';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import type { Quien } from './comun';
import { verReporte } from './reportes';

/**
 * nom-9 (D7): «Exportar a Excel» (CSV con BOM, punto y coma) e «Imprimir» de los reportes de Nómina. Llevan salarios:
 * cada salida queda en la bitácora antes de entregarse.
 */
const NOMBRE = { costo: 'costo de la nómina', provisiones: 'provisiones', vacaciones: 'vacaciones', vencimientos: 'vencimientos' } as const;
const c = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`;
const n2 = (v: number) => v.toFixed(2);

export function csvReporte(r: ReporteNomina): string[] {
  if (r.tipo === 'costo') {
    const x = r.costo;
    return [[NOMBRE_AGRUPAR[x.por], 'Personas', 'Salario', 'Otros ingresos', 'Regalía y bonificación', 'Prestaciones', 'Bruto', 'AFP clínica', 'SFS clínica', 'SRL', 'INFOTEP',
      'Aportes', 'Costo total', '% del total', ...x.meses].join(';'),
    ...[...x.filas, x.total].map((f) => [c(f.nombre), f.personas, ...[f.salario, f.otros, f.especiales, f.prestaciones, f.bruto, f.afp, f.sfs, f.srl, f.infotep, f.aportes, f.costo, f.parte,
      ...f.meses.map((m) => m.costo)].map(n2)].join(';'))];
  }
  if (r.tipo === 'provisiones') {
    const p = r.provisiones;
    return ['Empleado;Antigüedad;Salario diario;Regalía acumulada;Días de vacaciones;Vacaciones;Días de preaviso;Preaviso (referencia);Días de cesantía;Cesantía (referencia)',
      ...p.filas.map((f) => [c(f.nombre), c(f.antiguedad), n2(f.diario), n2(f.regalia), f.vacDias, n2(f.vacaciones), f.preDias, n2(f.preaviso), f.cesDias, n2(f.cesantia)].join(';')),
      [c('Total'), '', '', n2(p.total.regalia), p.total.vacDias, n2(p.total.vacaciones), p.total.preDias, n2(p.total.preaviso), p.total.cesDias, n2(p.total.cesantia)].join(';')];
  }
  if (r.tipo === 'vacaciones')
    return ['Empleado;Ingreso;Año de servicio;Días ganados;Tomados;Por tomar;Vencidos;Pendientes de aprobar',
      ...r.vacaciones.map((f) => [c(f.nombre), f.ingreso, f.anio, f.derecho, f.tomados, f.disponible, f.vencidos, f.pendientes].join(';'))];
  return ['Empleado;Tipo;Descripción;Número;Vence;Días;Estado',
    ...r.vencimientos.map((f) => [c(f.nombre), c(f.tipo), c(f.descripcion), c(f.numero), f.vence, f.dias, f.estado === 'vencido' ? 'Vencido' : 'Por vencer'].join(';'))];
}

const rango = (r: ReporteNomina) => (r.tipo === 'vencimientos' ? '' : r.desde === r.hasta ? ` de ${r.hasta}` : ` de ${r.desde} a ${r.hasta}`);

export async function exportarReporte(q: Quien, s: URLSearchParams, p: Peticion): Promise<Response> {
  const r = await verReporte(q, s), lineas = csvReporte(r);
  await registrarLog(q.uid, 'exportar_reporte_nomina', 'nomina', `Exportó el reporte de ${NOMBRE[r.tipo]}${rango(r)} en CSV (${lineas.length - 1} filas)`, p, { estricto: true });
  return new Response(`﻿${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="nomina-${r.tipo}-${r.hasta}.csv"` } });
}

/** Imprimir: el mismo reporte, con la bitácora antes de entregarlo. */
export async function reporteParaImprimir(q: Quien, s: URLSearchParams, p: Peticion): Promise<ReporteNomina> {
  const r = await verReporte(q, s);
  await registrarLog(q.uid, 'imprimir_reporte_nomina', 'nomina', `Imprimió el reporte de ${NOMBRE[r.tipo]}${rango(r)}`, p, { estricto: true });
  return r;
}
