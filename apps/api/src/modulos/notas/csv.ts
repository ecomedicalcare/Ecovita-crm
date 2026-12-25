import { ESTADOS_NOTA, EVOLUCIONES, type FiltrosNotas } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { COLS, DESDE, ORDEN, aFila, log, nn, where, type Quien } from './comun';

/** CSV del filtro (exportar_csv del CRM): Excel con BOM y «;», hasta 5000 filas; queda en la bitácora. */
/** Celda segura: la que empieza con = + - @ no se ejecuta como fórmula en Excel. */
const c = (v: unknown) => { let t = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const fdo = (f: string) => f.split('-').reverse().join('/');

export async function csvNotas(q: Quien, f: FiltrosNotas, p: Peticion): Promise<Response> {
  const { where: w, p: pr } = where(f);
  const rows = await sel<Record<string, unknown>>(`SELECT ${COLS}, n.fr, n.peso ${DESDE} WHERE ${w} ORDER BY ${ORDEN[f.orden]} LIMIT 5000`, pr);
  const cab = ['Código', 'Fecha', 'Hora', 'Paciente', 'Cédula/Pasaporte', 'Edad', 'Sexo', 'Origen', 'Médico firmante', 'Especialidad', 'Evolución', 'Estado', 'TA', 'FC', 'FR', 'Temp °C', 'SpO2 %', 'Peso kg', 'Estudios', 'Adendas'];
  const lineas = rows.map((r) => {
    const x = aFila(r), m = x.medico;
    return [x.codigo, fdo(x.fecha), x.hora ?? '', x.paciente.nombre, x.paciente.documento, x.paciente.edad, x.paciente.sexo === 'F' ? 'Femenino' : x.paciente.sexo === 'M' ? 'Masculino' : '',
      x.origen_codigo, m ? `${m.sexo === 'F' ? 'Dra.' : 'Dr.'} ${m.nombre}` : '', m?.especialidad ?? '', x.evolucion ? EVOLUCIONES[x.evolucion].t : '', ESTADOS_NOTA[x.estado]?.t ?? x.estado,
      x.vitales.ta, x.vitales.fc ?? '', nn(r.fr) ?? '', x.vitales.temperatura ?? '', x.vitales.spo2 ?? '', nn(r.peso) ?? '', x.estudios, x.adendas].map(c).join(';');
  });
  await log(q, 'exportar_csv', `CSV de notas de evolución (${rows.length} fila(s))`, p);
  const hoy = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '').replace(/(\d{8})(\d{6})/, '$1_$2');
  return new Response(`﻿${[cab.join(';'), ...lineas].join('\r\n')}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="notas_evolucion_${hoy}.csv"`, 'Cache-Control': 'no-store, private' } });
}
