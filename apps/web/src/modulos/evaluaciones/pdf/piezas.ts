import type { ValoresEval } from '@ecovita/shared';

/**
 * Piezas del PDF de la evaluación (las funciones $titulo, $tag, $antTabla, $txtBox, $nota y $marca de
 * evaluacion-medica-pdf.php), con los mismos colores y tamaños en pt del mPDF del CRM. Todo texto pasa por h().
 */
export const C = '#2563eb';
export const h = (x: unknown) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const nl = (x: unknown) => h(x).replace(/\r?\n/g, '<br>');
export const txt = (v: ValoresEval, k: string) => { const x = v[k]; return x === null || x === undefined || x === false ? '' : x === true ? '1' : String(x).trim(); };
export const si = (v: ValoresEval, k: string) => { const x = v[k]; return x === true || x === 1 || x === '1' || x === 't' || x === 'true'; };
export const VACIO = '<span style="color:#94a3b8;font-style:italic">&mdash;</span>';
export const dmy = (f: string | null | undefined) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '');
export function dmyHm(f: string) {
  const [d = '', t = ''] = f.split(' '), [hh = 0, mm = 0] = t.split(':').map(Number);
  return `${dmy(d)}${t ? ` ${String(hh % 12 || 12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}` : ''}`;
}
export const fmt1 = (x: number) => String(Math.round(x * 10) / 10);

/** Título de sección numerado con la barra del módulo (se mantiene con el bloque que le sigue al paginar). */
export const titulo = (num: number, t: string) => `<h5 class="ev-t">${num}&nbsp;&nbsp;${t}</h5>`;

const TONOS: Record<string, [string, string]> = { ok: ['#047857', '#d1fae5'], warn: ['#b45309', '#fef3c7'], danger: ['#b91c1c', '#fee2e2'], info: ['#1d4ed8', '#dbeafe'], mute: ['#64748b', '#f1f5f9'] };
export const tag = (t: string, tono: string) => { const c = TONOS[tono] ?? TONOS.mute!; return `<span class="ev-tag" style="background:${c[1]};color:${c[0]}">${t}</span>`; };

/** Casilla marcada o vacía con una tabla (como el CRM: las fuentes no dibujan bien ☐ ☑). */
export const marca = (on: boolean, col = '#1d4ed8') => `<span class="ev-mk" style="border-color:${on ? col : '#94a3b8'};background:${on ? col : '#fff'}">${on ? 'X' : '&nbsp;'}</span>`;

const lista = (csv: string) => csv.split(',').map((x) => x.trim()).filter(Boolean);
/** Antecedentes en 2 columnas: nombre | SÍ (descripción) · NIEGA · Sin dato. */
export function antTabla(items: readonly (readonly [string, string, ...string[]])[], v: ValoresEval, negadosCol: string) {
  const neg = lista(txt(v, negadosCol));
  const celdas = items.map(([c, l]) => {
    const val = si(v, c) ? `${tag('SÍ', 'danger')}${txt(v, `${c}_desc`) ? ` <span style="color:#0f172a">${h(txt(v, `${c}_desc`))}</span>` : ''}`
      : neg.includes(c) ? tag('NIEGA', 'ok') : '<span style="color:#94a3b8;font-size:7.5pt">Sin dato</span>';
    return `<td class="ev-c ev-l" style="width:24%">${h(l)}</td><td class="ev-c" style="width:26%">${val}</td>`;
  });
  let html = '<table class="ev-tb partible"><tbody>';
  for (let i = 0; i < celdas.length; i += 2) html += `<tr>${celdas[i]}${celdas[i + 1] ?? '<td style="width:24%">&nbsp;</td><td style="width:26%">&nbsp;</td>'}</tr>`;
  return `${html}</tbody></table>`;
}
export const txtBox = (x: string) => `<table class="ev-tb"><tr><td style="border:0.5pt solid #e2e8f0;padding:5px 8px;font-size:9pt;color:#1f2937">${x.trim() ? nl(x) : '<span style="color:#94a3b8;font-style:italic">&mdash; Sin datos &mdash;</span>'}</td></tr></table>`;
export const nota = (lbl: string, x: string) => (x.trim() ? `<div class="ev-nota"><span style="color:#64748b">${lbl}:</span> ${nl(x)}</div>` : '');

/** Interpretación de signos vitales (adultos) — mismos rangos que el semáforo del formulario. [texto, tono] */
export function vital(k: 'pa' | 'fc' | 'fr' | 'temp' | 'spo2', a: number, b = 0): [string, string] {
  if (k === 'pa') {
    if (!a || !b) return ['', ''];
    if (a >= 180 || b >= 120) return ['Crisis hipertensiva', 'danger'];
    if (a >= 140 || b >= 90) return ['Hipertensión grado 2', 'danger'];
    if (a >= 130 || b >= 80) return ['Hipertensión grado 1', 'warn'];
    if (a >= 120) return ['Elevada', 'warn'];
    if (a < 90 || b < 60) return ['Hipotensión', 'info'];
    return ['Normal', 'ok'];
  }
  if (!(a > 0)) return ['', ''];
  if (k === 'fc') return [a > 100 ? 'Taquicardia' : a < 60 ? 'Bradicardia' : 'Normal', a > 120 || a < 45 ? 'danger' : a > 100 || a < 60 ? 'warn' : 'ok'];
  if (k === 'fr') return [a > 20 ? 'Taquipnea' : a < 12 ? 'Bradipnea' : 'Normal', a > 24 || a < 10 ? 'danger' : a > 20 || a < 12 ? 'warn' : 'ok'];
  if (k === 'temp') return [a >= 38 ? 'Fiebre' : a >= 37.3 ? 'Febrícula' : a < 35 ? 'Hipotermia' : a < 36 ? 'Baja' : 'Normal', a >= 38 || a < 35 ? 'danger' : a >= 37.3 || a < 36 ? 'warn' : 'ok'];
  return [a >= 95 ? 'Normal' : a >= 90 ? 'Hipoxemia leve' : 'Hipoxemia', a >= 95 ? 'ok' : a >= 90 ? 'warn' : 'danger'];
}
export function imcClas(imc: number, edad: number) {
  if (imc <= 0) return '';
  if (edad > 0 && edad < 18) return imc < 16 ? 'Bajo peso severo' : imc < 18.5 ? 'Bajo peso' : imc < 25 ? 'Normal' : imc < 30 ? 'Sobrepeso' : 'Obesidad';
  return imc < 18.5 ? 'Bajo peso' : imc < 25 ? 'Normal' : imc < 30 ? 'Sobrepeso' : imc < 35 ? 'Obesidad grado I' : imc < 40 ? 'Obesidad grado II' : 'Obesidad grado III';
}
