import { ESTADO_PACS, type EstadoPacs } from '@ecovita/shared';
import { tituloEstudioPacs } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { diasVigSql, log, nombreMed, s, vigenciaMeses, type Quien } from '../comun';
import { DESDE, filtros, type FiltrosCrudos } from './filtros';
import { INFORME } from './filas';

/**
 * exportar_csv del CRM: el listado con los filtros (o solo la selección con `ids`), sin paginar, con BOM para Excel y
 * celdas seguras (una celda que empieza con = + - @ no se ejecuta como fórmula). Queda en la bitácora.
 * Mejoras: el estado sale con su nombre («En proceso», no «en_proceso») y la vigencia usa pacs_vigencia_meses.
 */
const celda = (v: unknown) => {
  let t = s(v);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",;\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export async function csv(q: Quien, f: FiltrosCrudos, p: Peticion): Promise<{ nombre: string; cuerpo: string }> {
  const meses = await vigenciaMeses();
  const { where, p: par } = filtros(f, meses);
  const filas = await sel<Record<string, unknown>>(`SELECT pe.numero_estudio, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS paciente, coalesce(p.cedula, '') AS cedula,
      pe.modalidad, pe.tipo_estudio, pe.estado, coalesce(pe.urgente, false) AS urgente, to_char(pe.fecha_solicitud, 'YYYY-MM-DD HH24:MI') AS fecha,
      coalesce(pe.medico_solicitante_texto, '') AS solicita, ${nombreMed('mi')} AS interpreta, pi.estado_informe AS inf, ${diasVigSql(meses)} AS dias
    ${DESDE} LEFT JOIN clinico.medicos mi ON mi.id = pe.medico_interpreta_id ${INFORME}
    WHERE ${where} ORDER BY pe.fecha_solicitud DESC, pe.id DESC LIMIT 20000`, par);
  const cab = ['N° Estudio', 'Paciente', 'Cédula', 'Modalidad', 'Tipo de Estudio', 'Estado', 'Urgente', 'Fecha Solicitud', 'Médico Solicitante',
    'Médico Interpretante', 'Estado Informe', 'Vigencia (días restantes)'];
  const INF: Record<string, string> = { final: 'Firmado', borrador: 'Borrador', corregido: 'En corrección' };
  const lineas = filas.map((r) => {
    const d = r.dias == null ? '' : Number(r.dias) < 0 ? `Vencido (${Math.abs(Number(r.dias))} días)` : String(r.dias);
    return [r.numero_estudio, r.paciente, r.cedula, r.modalidad, tituloEstudioPacs(s(r.tipo_estudio)), ESTADO_PACS[s(r.estado) as EstadoPacs]?.l ?? s(r.estado),
      r.urgente ? 'Sí' : 'No', r.fecha, r.solicita, r.interpreta ?? '', r.inf ? INF[s(r.inf)] ?? s(r.inf) : 'Sin informe', d].map(celda).join(',');
  });
  const sel_ = s(f.ids) ? 'la selección' : 'el listado filtrado';
  await log(q, 'pacs_exportar_csv', `CSV de PACS (${filas.length} estudio(s), ${sel_})`, p);
  const hoy = new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
  return { nombre: `PACS_listado_${hoy}.csv`, cuerpo: `﻿${[cab.map(celda).join(','), ...lineas].join('\r\n')}\r\n` };
}
