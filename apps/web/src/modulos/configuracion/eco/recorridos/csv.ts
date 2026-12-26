import type { PanelRecorridos } from '@ecovita/shared';
import { ESTADO, rolDe, tituloDe } from './comun';

/** eco-11 · Una línea por persona y recorrido. Un texto que Excel tomaría por fórmula sale con un apóstrofo delante. */
export function filasCsv(d: Pick<PanelRecorridos, 'personas'>): string {
  const q = (v: string) => { const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const filas = [['Persona', 'Panel', 'Recorrido', 'Obligatorio', 'Estado', 'Fecha', 'Partes vistas', 'Partes', '¿Le sirvió?'], ...d.personas.flatMap((p) => p.recorridos.map((r) => [p.nombre, rolDe(p), tituloDe(r.clave), r.obligatorio ? 'Sí' : 'No',
    ESTADO[r.estado][0], r.fecha ?? '', r.estado === 'a_medias' ? String(r.paso) : '', r.estado === 'a_medias' ? String(r.total) : '', r.sirvio === null ? '' : r.sirvio ? 'Sí' : 'No']))];
  return filas.map((f) => f.map(q).join(',')).join('\r\n');
}

export function bajarCsv(d: PanelRecorridos) {
  const a = document.createElement('a'), hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date());
  a.href = URL.createObjectURL(new Blob([`\uFEFF${filasCsv(d)}`], { type: 'text/csv;charset=utf-8' }));
  a.download = `recorridos-${hoy}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
