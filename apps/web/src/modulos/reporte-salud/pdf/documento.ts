import { CLASIF_RS, ESCALA_INDICE, ORDEN_CLASIF, cuentaRs } from '@ecovita/shared';
import { bloqueFirmaRs } from './firma';
import { envolver } from '../../evaluaciones/pdf/hoja';
import { h } from '../../evaluaciones/pdf/piezas';
import type { DatosPdfRs } from '../api';

/**
 * El PDF del reporte (reporte-salud-pdf.php, carta): membrete, resumen con KPI e índice, gráficas (imágenes hechas en el
 * navegador, sin pasar por el servidor: P11), prioritarios, recomendaciones, enfermedades (antecedentes y CIE-10),
 * medicamentos y el listado en hoja aparte, con el filtro aplicado y «Página X de Y». Mismo motor que Evaluación médica.
 */
const COLOR = { sano: '#15803d', tratado: '#0e7490', referido: '#b45309', enfermo_sin_tratamiento: '#b91c1c' } as const;
const CSS = `
.rs-h1 { font-size:15pt; font-weight:700; color:#164e63; margin:2px 0 2px; } .rs-h2 { font-size:9pt; color:#64748b; margin-bottom:10px; }
.rs-kpis { width:100%; border-collapse:separate; border-spacing:4px 0; margin:0 -4px 6px; } .rs-kpis td { width:16.6%; text-align:center; border:0.5pt solid #e2e8f0; border-radius:2mm; padding:6px 2px; }
.rs-kn { display:block; font-size:16pt; font-weight:bold; line-height:1.1; } .rs-kl { display:block; font-size:6.5pt; color:#64748b; letter-spacing:.04em; margin-top:2px; }
.rs-ind { width:100%; border:0.5pt solid #e2e8f0; margin-bottom:4px; } .rs-ind td { padding:8px 10px; vertical-align:middle; }
.rs-ind__n { font-size:24pt; font-weight:bold; line-height:1; } .rs-ind__d { font-size:8pt; color:#475569; }
.rs-graf { width:100%; border-collapse:separate; border-spacing:6px; margin:0 -6px; } .rs-graf td { width:50%; vertical-align:top; border:0.5pt solid #e2e8f0; padding:6px; }
.rs-graf__t { font-size:7.5pt; font-weight:bold; color:#64748b; text-transform:uppercase; letter-spacing:.03em; margin-bottom:4px; }
.rs-graf img { width:100%; height:auto; display:block; } .rs-vacio { font-size:8pt; color:#94a3b8; font-style:italic; padding:10px 0; text-align:center; }
.rs-badge { display:inline-block; font-size:7pt; font-weight:bold; padding:1px 6px; border-radius:6px; color:#fff; }
.rs-prio td { padding:5px 6px; border-bottom:0.5pt solid #e2e8f0; vertical-align:top; } .rs-prio__m { font-size:7.5pt; color:#64748b; }
.rs-prio__a { font-size:8pt; font-weight:bold; color:#0e7490; margin-top:2px; }
.rs-rec { margin:0 0 4px 16px; font-size:8.7pt; line-height:1.5; } .rs-rec li { margin-bottom:3px; }
.rs-dos { width:100%; } .rs-dos > tbody > tr > td { width:50%; vertical-align:top; padding-right:6px; }
.rs-nota { font-size:7pt; color:#94a3b8; margin:3px 0; }`;

export function documentoRs(r: DatosPdfRs, graficas: { titulo: string; img: string | null }[]): string {
  const { datos: d, centro: c } = r;
  const gen = new Date().toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' });
  const modo = d.modo ?? 'interno', min = d.minimo ?? 5, oc = (n: number) => modo === 'empresa' && n > 0 && n < min;
  const nn = (n: number) => cuentaRs(n, modo, min);
  const pct = (n: number) => (oc(n) ? '—' : d.total ? Math.round((n * 1000) / d.total) / 10 : 0);
  const recs = r.recomendaciones ?? d.recomendaciones, em = r.emision;
  const kpi = (n: string, l: string, col: string) => `<td><span class="rs-kn" style="color:${col}">${n}</span><span class="rs-kl">${l}</span></td>`;
  const memb = `<table class="ev-memb"><tr><td style="width:72px;vertical-align:middle;padding-bottom:6px">${c.logo ? `<img src="${c.logo}" style="max-height:50px;max-width:70px" alt="">` : ''}</td>
<td style="vertical-align:middle;padding:0 0 6px 10px"><strong style="font-size:11.5pt;color:#0f172a">${h(c.nombre)}</strong><br>
<span style="font-size:7pt;color:#475569">${[c.rnc && `RNC: ${h(c.rnc)}`, c.telefono && `Tel: ${h(c.telefono)}`, c.email && h(c.email)].filter(Boolean).join(' &middot; ')}</span><br>
<span style="font-size:7.5pt;color:#475569">${h(c.direccion)}</span></td></tr></table>`;
  const ind = d.indice;
  const filasG = []; for (let i = 0; i < graficas.length; i += 2) filasG.push(graficas.slice(i, i + 2));
  const graf = filasG.map((par) => `<table class="rs-graf"><tr>${par.map((g) => `<td><div class="rs-graf__t">${h(g.titulo)}</div>${g.img ? `<img src="${g.img}" alt="${h(g.titulo)}">` : '<div class="rs-vacio">Sin datos suficientes para esta gráfica.</div>'}</td>`).join('')}${par.length < 2 ? '<td style="border:0"></td>' : ''}</tr></table>`).join('');
  const prio = d.prioritarios.length ? `<h5 class="ev-t">PACIENTES PRIORITARIOS (${d.prioritarios.length})</h5><table class="ev-tb rs-prio partible"><thead><tr class="ev-th"><td class="ev-c">Paciente</td><td class="ev-c">Motivos y acción recomendada</td></tr></thead><tbody>${
    d.prioritarios.map((p) => `<tr><td style="width:32%"><strong>${h(p.nombre)}</strong> <span class="rs-badge" style="background:${p.nivel === 'urgente' ? '#b91c1c' : '#b45309'}">${p.nivel === 'urgente' ? 'URGENTE' : 'SEGUIMIENTO'}</span>
<div class="rs-prio__m">${[p.edad != null ? `${p.edad} años` : '', p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : '', h(p.empresa ?? '')].filter(Boolean).join(' &middot; ')}</div></td>
<td>${h(p.motivos.join(' · '))}<div class="rs-prio__a">&#10140; ${h(p.accion)}</div></td></tr>`).join('')}</tbody></table>${d.ocultos ? `<div class="rs-nota">Y ${nn(d.ocultos)} persona(s) más en seguimiento que no autorizaron que la empresa las identifique.</div>` : ''}` : '';
  const tabla = (titulo: string, cab: string, filas: string[], vacio: string) => `<div class="ev-sub">${titulo}</div>${filas.length ? `<table class="ev-tb"><thead><tr class="ev-th">${cab}</tr></thead><tbody>${filas.join('')}</tbody></table>` : `<div class="rs-vacio">${vacio}</div>`}`;
  const enf = tabla('ANTECEDENTES', '<td class="ev-c">Enfermedad</td><td class="ev-c" style="text-align:right">N.º</td><td class="ev-c" style="text-align:right">%</td>',
    d.enfermedades.map((e) => `<tr><td class="ev-c">${h(e.nombre)}</td><td class="ev-c" style="text-align:right">${nn(e.cantidad)}</td><td class="ev-c" style="text-align:right">${oc(e.cantidad) ? '—' : `${e.pct}%`}</td></tr>`), 'Sin antecedentes registrados.');
  const cie = tabla('DIAGNÓSTICOS CIE-10 (10 MÁS FRECUENTES)', '<td class="ev-c">Diagnóstico</td><td class="ev-c">Capítulo</td><td class="ev-c" style="text-align:right">N.º</td>',
    d.cie10.map((e) => `<tr><td class="ev-c"><strong>${h(e.codigo)}</strong> ${h(e.nombre)}</td><td class="ev-c ev-l">${h(e.capitulo)}</td><td class="ev-c" style="text-align:right">${nn(e.cantidad)}</td></tr>`), 'Sin diagnósticos CIE-10.');
  const med = tabla('MEDICAMENTOS MÁS USADOS (APROX.)', '<td class="ev-c">Medicamento</td><td class="ev-c" style="text-align:right">N.º</td>',
    d.medicamentos.map((m) => `<tr><td class="ev-c">${h(m.nombre)}</td><td class="ev-c" style="text-align:right">${nn(m.cantidad)}</td></tr>`), 'Sin medicamentos registrados.');
  const HAB = { tabaco: 'Tabaco', alcohol: 'Alcohol', drogas: 'Sustancias' } as const;
  const lista = `<table class="ev-tb partible"><thead><tr class="ev-th"><td class="ev-c">Paciente</td><td class="ev-c">Empresa</td><td class="ev-c">Diagnóstico principal</td><td class="ev-c">Hábitos</td><td class="ev-c">Estudios pend.</td><td class="ev-c">Clasificación</td></tr></thead><tbody>${
    r.filas.map((x) => `<tr><td class="ev-c"><strong>${h(`${x.nombre} ${x.apellido}`)}</strong><br><span class="ev-l" style="font-size:7pt">${[x.edad != null ? `${x.edad} años` : '', x.sexo, x.fecha.split('-').reverse().join('/')].filter(Boolean).join(' · ')}</span></td>
<td class="ev-c">${h(x.empresa ?? '—')}</td><td class="ev-c">${h(x.diagnostico)}</td><td class="ev-c">${h(x.habitos.map((b) => HAB[b.tipo]).join(', ') || '—')}</td>
<td class="ev-c">${x.pendientes.length ? h(x.pendientes.join(', ')) : '—'}</td><td class="ev-c"><span class="rs-badge" style="background:${COLOR[x.clasificacion]}">${h(CLASIF_RS[x.clasificacion].t.toUpperCase())}</span></td></tr>`).join('')}</tbody></table>`;
  const cuerpo = `${memb}<div class="rs-h1">Reporte de Salud Ocupacional${em ? ` <span style="font-size:9pt;color:#475569">&middot; ${h(em.codigo)}</span>` : ''}</div>
<div class="rs-h2">${h(r.empresa?.nombre ?? 'Todas las empresas')} &middot; ${d.total} persona(s) evaluada(s) &middot; Generado ${h(gen)}</div>
<div class="rs-nota">Filtro: ${h(r.filtro)}. Cada persona cuenta una vez, con su última evaluación firmada del período.${modo === 'empresa' ? ` Para la empresa: quien no autorizó aparece como «Empleado N» sin datos clínicos, y los grupos de menos de ${min} personas se muestran «&lt; ${min}».` : ' Documento interno del centro: no se entrega a la empresa.'}</div>
<h5 class="ev-t">RESUMEN GENERAL</h5>
<table class="rs-kpis"><tr>${kpi(String(d.total), 'EVALUADOS', '#1d4ed8')}${ORDEN_CLASIF.map((k) => kpi(nn(d.kpi[k]), `${CLASIF_RS[k].plural.toUpperCase()}${oc(d.kpi[k]) ? '' : ` · ${pct(d.kpi[k])}%`}`, COLOR[k])).join('')}${kpi(d.cobertura != null ? `${Math.round(d.cobertura)}%` : '—', 'COBERTURA', '#6d28d9')}</tr></table>
<table class="rs-ind"><tr><td style="width:24%;text-align:center"><div class="rs-ind__n" style="color:${ind?.color ?? '#94a3b8'}">${ind ? ind.valor : '—'}</div><div style="font-size:9pt;font-weight:bold;color:${ind?.color ?? '#94a3b8'}">${h(ind?.nivel ?? 'Sin datos')}</div></td>
<td><div style="font-weight:bold;font-size:9pt;color:#164e63;margin-bottom:3px">Índice de salud empresarial</div><div class="rs-ind__d">Combina la proporción de personal sano, tratado, referido y enfermo sin tratamiento en un solo indicador de 0 a 100 (pesos ${r.pesos.sano}/${r.pesos.tratado}/${r.pesos.referido}/${r.pesos.enfermo_sin_tratamiento}). Escala: ${ESCALA_INDICE.map(([, n, rg]) => `${rg} ${n}`).join(' &middot; ')}.</div>
<div class="rs-ind__d" style="margin-top:3px">Urgentes: <strong>${nn(d.urgentes)}</strong> &middot; En seguimiento: <strong>${nn(d.prioritarios.length - d.urgentes + (d.ocultos ?? 0))}</strong> &middot; Con estudios pendientes: <strong>${nn(d.kpi.pendientes)}</strong></div></td></tr></table>
<h5 class="ev-t">ANÁLISIS GRÁFICO</h5>${graf}${prio}
<h5 class="ev-t">RECOMENDACIONES${r.recomendaciones ? '' : ' AUTOMÁTICAS'}</h5><ul class="rs-rec">${recs.map((x) => `<li>${h(x)}</li>`).join('')}</ul>
<div class="rs-nota">${r.recomendaciones ? 'Revisadas por el médico responsable para este reporte.' : 'Generadas según la prevalencia del filtro. Revisadas con criterio clínico antes de comunicarlas a la empresa.'}</div>
<h5 class="ev-t">ENFERMEDADES Y MEDICAMENTOS</h5><table class="rs-dos"><tr><td>${enf}${cie}</td><td>${med}</td></tr></table>
<h5 class="ev-t">LISTADO DE PACIENTES EVALUADOS (${r.filas.length})</h5>${lista}${em ? bloqueFirmaRs(em) : ''}`;
  return envolver(`Reporte de salud · ${r.empresa?.nombre ?? 'Todas las empresas'}`, cuerpo, [h(c.nombre), `Reporte de salud ocupacional${em ? ` ${h(em.codigo)}` : ''} &middot; ${modo === 'empresa' ? 'Para la empresa' : 'Confidencial, uso interno'}`], '', CSS);
}
