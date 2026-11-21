import { CLASIF_RS, type FiltrosRs } from '@ecovita/shared';
import { libroXlsx } from '@/lib/xlsx';
import { guardar } from '../docmed/pdf/bytes';
import { datosExcel } from './api';

/** Excel del listado de pacientes evaluados (M9): el filtro actual (anonimizado en modo «Para la empresa»), con autofiltro. */
const HAB = { tabaco: 'Tabaco', alcohol: 'Alcohol', drogas: 'Sustancias' } as const;
const APT: Record<string, string> = { apto: 'Apto', apto_restricciones: 'Apto con restricciones', pendiente: 'Pendiente', no_apto: 'No apto' };

export async function excelRs(f: FiltrosRs): Promise<void> {
  const r = await datosExcel(f);
  const d = new Date();
  const blob = await libroXlsx({
    nombre: 'Reporte de salud',
    titulo: `${r.centro} · Reporte de salud ocupacional`,
    sub: `${r.filtro} · Generado el ${d.toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })}`,
    cabecera: ['Paciente', 'Edad', 'Sexo', 'Empresa', 'Fecha', 'Diagnóstico principal', 'Hábitos', 'Estudios pendientes', 'Clasificación', 'Aptitud'],
    filas: r.filas.map((x) => [
      `${x.nombre} ${x.apellido}`.trim(), x.edad, x.sexo || '', x.empresa ?? '', x.fecha.split('-').reverse().join('/'), x.diagnostico,
      x.habitos.map((h) => HAB[h.tipo]).join(', '), x.pendientes.join(', '), CLASIF_RS[x.clasificacion].t, x.aptitud ? APT[x.aptitud] ?? x.aptitud : '',
    ]),
    anchos: [30, 7, 6, 26, 11, 40, 16, 34, 20, 20],
  });
  const base = (r.empresa?.nombre ?? 'todas').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
  guardar(blob, `reporte-salud-${base}-${d.toISOString().slice(0, 10)}.xlsx`);
}
