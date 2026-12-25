import { APTITUD_EVAL, EXAMEN_EVAL, FRECUENCIAS, LAB_VALORES, SECCIONES_EVAL, SEVERIDADES_EVAL, VISION_COLORES, estudiosGrupos, leerAudio, leerEspiro, leerLab, pta, textoRestriccion } from '@ecovita/shared';
import { VACIO, dmy, fmt1, h, imcClas, marca, nl, nota, tag, titulo, txt, txtBox, vital } from './piezas';
import type { DocEval } from './tipos';

/**
 * PDF de la evaluación (2/3): signos vitales con su interpretación, antropometría e IMC con el peso saludable, examen
 * físico, y lo que sumó Ecognia en el orden del formulario (agudeza visual, audiometría, espirometría, valores de
 * laboratorio y rayos X, hallazgos y referidos, diagnósticos CIE-10 y post-evaluación); estudios A–D, conclusión y la
 * aptitud laboral con el detalle de la decisión del médico (tipo, revisión, restricciones y recomendaciones).
 */
const COL: Record<string, [string, string]> = { ok: ['#047857', '#ffffff'], warn: ['#b45309', '#fffbeb'], danger: ['#b91c1c', '#fef2f2'], info: ['#1d4ed8', '#eff6ff'] };
const lec = (l: [string, string, unknown]) => tag(h(l[0]).toUpperCase(), l[1]);
const SEC = Object.fromEntries(SECCIONES_EVAL.map(([k, t]) => [k, t]));
const SEV = Object.fromEntries(SEVERIDADES_EVAL.map(([k, l, t]) => [k, [l, t]]));

export function clinica(d: DocEval, n: () => number) {
  const v = d.v, ex = d.ex, out: string[] = [], edad = d.f.paciente.edad ?? 0;
  const ps = Number(v.sv_presion_sistolica) || 0, pd = Number(v.sv_presion_diastolica) || 0;
  const vit: [string, string, string, [string, string]][] = [
    ['Tensi&oacute;n arterial', ps && pd ? `${ps}/${pd}` : '', 'mmHg', vital('pa', ps, pd)], ['Frec. card&iacute;aca', txt(v, 'sv_fc'), 'lpm', vital('fc', Number(v.sv_fc))],
    ['Frec. respiratoria', txt(v, 'sv_fr'), 'rpm', vital('fr', Number(v.sv_fr))], ['Temperatura', txt(v, 'sv_temperatura') ? fmt1(Number(v.sv_temperatura)) : '', '&deg;C', vital('temp', Number(v.sv_temperatura))],
    ['Saturaci&oacute;n O<sub>2</sub>', txt(v, 'sv_spo2'), '%', vital('spo2', Number(v.sv_spo2))]];
  out.push(titulo(n(), 'SIGNOS VITALES'), `<table class="ev-tb"><tr>${vit.map(([l, val, u, [t, tono]]) => { const c = COL[tono] ?? ['#64748b', '#fff'];
    return `<td class="ev-box" style="width:20%;background:${val ? c[1] : '#fff'}"><span class="lbl">${l}</span><br><strong style="font-size:13pt;color:#0f172a">${val ? h(val) : '&mdash;'}</strong> <span style="font-size:7pt;color:#64748b">${u}</span><br><span style="font-size:7pt;color:${c[0]};font-weight:bold">${t ? h(t) : '&nbsp;'}</span></td>`; }).join('')}</tr></table>
<div style="font-size:6.5pt;color:#94a3b8;margin-top:2px">Interpretaci&oacute;n orientativa con rangos de referencia para adultos; el criterio cl&iacute;nico del m&eacute;dico prevalece.</div>`);
  const k = d.unidad === 'lbs' ? 2.20462 : 1, peso = Number(v.sv_peso) || 0, talla = Number(v.sv_talla) || 0;
  const imc = talla > 0 && peso > 0 ? Math.round((peso / k / (talla / 100) ** 2) * 10) / 10 : Number(v.sv_imc) || 0;
  const cls = imcClas(imc, edad), ic = cls.includes('Normal') ? '#047857' : cls.includes('Bajo') ? '#1d4ed8' : cls.includes('Sobrepeso') ? '#b45309' : '#b91c1c';
  const pmin = talla > 0 ? (talla / 100) ** 2 * 18.5 * k : 0, pmax = talla > 0 ? (talla / 100) ** 2 * 25 * k : 0;
  out.push(titulo(n(), 'ANTROPOMETR&Iacute;A E &Iacute;NDICE DE MASA CORPORAL'), `<table class="ev-tb"><tr>
<td class="ev-box" style="width:22%"><span class="lbl">Peso</span><br><strong style="font-size:12pt">${peso > 0 ? fmt1(peso) : '&mdash;'}</strong> <span style="font-size:7pt;color:#64748b">${d.unidad}</span></td>
<td class="ev-box" style="width:22%"><span class="lbl">Talla</span><br><strong style="font-size:12pt">${talla > 0 ? fmt1(talla) : '&mdash;'}</strong> <span style="font-size:7pt;color:#64748b">cm</span></td>
<td class="ev-box" style="width:22%"><span class="lbl">IMC</span><br><strong style="font-size:12pt;color:${imc > 0 ? ic : '#0f172a'}">${imc > 0 ? imc.toFixed(1) : '&mdash;'}</strong> <span style="font-size:7pt;color:#64748b">kg/m&sup2;</span></td>
<td class="ev-box" style="width:34%"><span class="lbl">Clasificaci&oacute;n OMS</span><br><strong style="font-size:10pt;color:${imc > 0 ? ic : '#94a3b8'}">${cls ? h(cls) : '&mdash;'}</strong>${pmax > 0 ? `<br><span style="font-size:7pt;color:#475569">Peso saludable: ${fmt1(pmin)} &ndash; ${fmt1(pmax)} ${d.unidad}</span>` : ''}</td></tr></table>`);
  out.push(titulo(n(), 'EXAMEN F&Iacute;SICO GENERAL'), `<table class="ev-tb partible"><tbody>${EXAMEN_EVAL.map(([c, l]) =>
    `<tr><td class="ev-c ev-l" style="width:28%">${h(l)}</td><td class="ev-c">${txt(v, c) ? nl(txt(v, c)) : VACIO}</td></tr>`).join('')}</tbody></table>`);
  const vi = ex.vision;
  if (vi.od_sc || vi.oi_sc || vi.od_cc || vi.oi_cc || vi.colores) {
    const col = VISION_COLORES.find(([kk]) => kk === vi.colores);
    out.push(titulo(n(), 'AGUDEZA VISUAL'), `<table class="ev-tb"><tr class="ev-th"><td class="ev-c"></td><td class="ev-c">Sin correcci&oacute;n</td><td class="ev-c">Con correcci&oacute;n</td></tr>
<tr><td class="ev-c ev-l">Ojo derecho (OD)</td><td class="ev-c"><strong>${h(vi.od_sc) || '&mdash;'}</strong></td><td class="ev-c"><strong>${h(vi.od_cc) || '&mdash;'}</strong></td></tr>
<tr><td class="ev-c ev-l">Ojo izquierdo (OI)</td><td class="ev-c"><strong>${h(vi.oi_sc) || '&mdash;'}</strong></td><td class="ev-c"><strong>${h(vi.oi_cc) || '&mdash;'}</strong></td></tr></table>
<div class="ev-nota"><span style="color:#64748b">Usa lentes:</span> ${vi.lentes === 'si' ? 'Sí' : vi.lentes === 'no' ? 'No' : '—'} &nbsp;&middot;&nbsp; <span style="color:#64748b">Visi&oacute;n de colores:</span> ${col ? tag(h(col[1]).toUpperCase(), col[2]) : '—'}</div>${nota('Observaciones', vi.obs)}`);
  }
  const p = ex.pruebas;
  if (p.audio.hecha) {
    const fila = (o: Record<string, number | null>, l: string) => `<tr><td class="ev-c ev-l">${l}</td>${FRECUENCIAS.map((f) => `<td class="ev-c" style="text-align:center">${o[String(f)] ?? '&mdash;'}</td>`).join('')}<td class="ev-c" style="text-align:center"><strong>${pta(o) ?? '&mdash;'}</strong></td></tr>`;
    const l = leerAudio(p.audio);
    out.push(titulo(n(), 'AUDIOMETR&Iacute;A'), `<table class="ev-tb"><tr class="ev-th"><td class="ev-c">dB HL</td>${FRECUENCIAS.map((f) => `<td class="ev-c" style="text-align:center">${f >= 1000 ? `${f / 1000}k` : f}</td>`).join('')}<td class="ev-c" style="text-align:center">PTA</td></tr>${fila(p.audio.od, 'Oído derecho')}${fila(p.audio.oi, 'Oído izquierdo')}</table>
<div class="ev-nota"><span style="color:#64748b">Lectura:</span> ${l.length ? l.map(lec).join(' ') : tag('AUDICI&Oacute;N NORMAL', 'ok')}${p.audio.equipo ? ` &nbsp;&middot;&nbsp; <span style="color:#64748b">Equipo:</span> ${h(p.audio.equipo)}` : ''}${p.audio.fecha ? ` &nbsp;&middot;&nbsp; ${dmy(p.audio.fecha)}` : ''}</div>${nota('Observaciones', p.audio.obs)}`);
  }
  if (p.espiro.hecha) {
    const s = p.espiro, l = leerEspiro(s), c = (lb: string, x: number | null, u: string) => `<td class="ev-box"><span class="lbl">${lb}</span><br><strong style="font-size:11pt">${x ?? '&mdash;'}</strong> <span style="font-size:7pt;color:#64748b">${u}</span></td>`;
    out.push(titulo(n(), 'ESPIROMETR&Iacute;A'), `<table class="ev-tb"><tr>${c('FVC', s.fvc, 'L')}${c('FVC %', s.fvc_pct, '%')}${c('FEV1', s.fev1, 'L')}${c('FEV1 %', s.fev1_pct, '%')}${c('FEV1/FVC', s.ratio, '%')}</tr></table>
<div class="ev-nota"><span style="color:#64748b">Lectura:</span> ${l ? lec(l) : '&mdash;'}${s.calidad ? ` &nbsp;&middot;&nbsp; <span style="color:#64748b">Calidad:</span> ${h(s.calidad)}` : ''}</div>${nota('Observaciones', s.obs)}`);
  }
  return out.join('\n');
}

export function estudiosYConclusion(d: DocEval, n: () => number) {
  const v = d.v, ex = d.ex, p = ex.pruebas, out: string[] = [], tox = d.f.cfg.toxNormal;
  out.push(titulo(n(), 'ESTUDIOS COMPLEMENTARIOS SOLICITADOS'));
  let hay = false;
  for (const [g, gt, est, otro] of estudiosGrupos(tox)) {
    const sol = est.filter(([c]) => v[c] === true || v[c] === 1 || v[c] === '1'), ot = otro ? txt(v, otro) : '';
    if (!sol.length && !ot) continue;
    hay = true;
    out.push(`<table class="ev-tb partible" style="margin-bottom:3px"><thead><tr class="ev-th"><td class="ev-c" style="width:32%"><strong>${h(gt)}</strong></td><td class="ev-c"><strong>Resultado / descripci&oacute;n</strong></td></tr></thead><tbody>
${sol.map(([c, l, normal]) => { const r = txt(v, `${c}_resultado`);
    return `<tr><td class="ev-c"><strong>${h(l)}</strong></td><td class="ev-c">${!r ? '<span style="color:#b45309">Pendiente de resultado</span>' : r === normal ? `${tag((g === 'C' ? tox : 'Normal').toUpperCase(), 'ok')}${g === 'C' ? '' : ` ${nl(r)}`}` : nl(r)}</td></tr>`; }).join('')}
${ot ? `<tr><td class="ev-c ev-l">${g === 'C' ? 'Otro panel o prueba' : 'Otros'}</td><td class="ev-c">${nl(ot)}</td></tr>` : ''}</tbody></table>`);
  }
  if (!hay) out.push('<div style="font-size:8.5pt;color:#64748b">No se solicitaron estudios de la lista.</div>');
  const labv = LAB_VALORES.filter(([kk]) => p.lab.valores[kk] != null);
  if (labv.length) out.push(`<div class="ev-sub">VALORES DE LABORATORIO</div><table class="ev-tb partible"><tbody>${labv.map(([kk, l, u]) => `<tr><td class="ev-c ev-l" style="width:40%">${h(l)}</td><td class="ev-c"><strong>${p.lab.valores[kk]}</strong> <span style="font-size:7pt;color:#64748b">${h(u)}</span></td></tr>`).join('')}</tbody></table>
<div class="ev-nota"><span style="color:#64748b">Lectura:</span> ${leerLab(p.lab, d.f.paciente.sexo).map(lec).join(' ') || tag('DENTRO DE RANGO', 'ok')}</div>${nota('Resumen', p.lab.resumen)}`);
  if (p.rx.hecha) out.push(`<div class="ev-sub">RAYOS X</div><div class="ev-nota"><strong>${h(p.rx.tipo) || 'Radiografía'}</strong>${p.rx.fecha ? ` &middot; ${dmy(p.rx.fecha)}` : ''}${p.rx.radiologo ? ` &middot; ${h(p.rx.radiologo)}` : ''} &nbsp; ${p.rx.resultado === 'normal' ? tag('NORMAL', 'ok') : p.rx.resultado === 'anormal' ? tag('CON HALLAZGOS', 'danger') : ''}</div>${nota('Hallazgos', p.rx.hallazgos)}`);
  out.push(nota('Observaciones sobre los estudios', txt(v, 'est_obs')));
  if (d.ctx.archivos.length) out.push(`<div class="ev-nota" style="font-size:8pt"><span style="color:#64748b">Archivos adjuntos (${d.ctx.archivos.length}):</span> ${d.ctx.archivos.map((a) => h(a.nombre)).join(' &middot; ')}</div>`);
  // Ecognia: hallazgos (los del médico y la copia de los automáticos guardada al firmar), referidos, CIE-10 y post-evaluación
  if (ex.hallazgos.length || ex.referidos.length) {
    out.push(titulo(n(), 'HALLAZGOS Y REFERIDOS'));
    if (ex.hallazgos.length) out.push(`<table class="ev-tb partible"><thead><tr class="ev-th"><td class="ev-c" style="width:24%">Secci&oacute;n</td><td class="ev-c">Hallazgo</td><td class="ev-c" style="width:16%">Severidad</td></tr></thead><tbody>${ex.hallazgos.map((x) =>
      `<tr><td class="ev-c ev-l">${h(SEC[x.seccion] ?? x.seccion)}</td><td class="ev-c">${h(x.texto)}${x.origen === 'auto' ? ' <span style="font-size:6.5pt;color:#64748b">(autom&aacute;tico)</span>' : ''}</td><td class="ev-c">${tag(String(SEV[x.severidad]?.[0] ?? x.severidad).toUpperCase(), SEV[x.severidad]?.[1] ?? 'mute')}</td></tr>`).join('')}</tbody></table>`);
    if (ex.referidos.length) out.push(`<div class="ev-sub">REFERIDOS A ESPECIALISTAS</div><table class="ev-tb partible"><tbody>${ex.referidos.map((r) => `<tr><td class="ev-c" style="width:30%"><strong>${h(r.especialidad)}</strong></td><td class="ev-c">${h(r.motivo) || VACIO}</td></tr>`).join('')}</tbody></table>`);
  }
  const po = ex.post;
  if (ex.diagnosticos.length || po.recomendaciones.length || po.alertas.length || po.estudios.length) {
    out.push(titulo(n(), 'DIAGN&Oacute;STICOS Y POST-EVALUACI&Oacute;N'));
    if (ex.diagnosticos.length) out.push(`<table class="ev-tb partible"><thead><tr class="ev-th"><td class="ev-c" style="width:16%">CIE-10</td><td class="ev-c">Diagn&oacute;stico</td></tr></thead><tbody>${ex.diagnosticos.map((x) => `<tr><td class="ev-c"><strong>${h(x.codigo) || '&mdash;'}</strong></td><td class="ev-c">${h(x.nombre)}</td></tr>`).join('')}</tbody></table>`);
    const ls = (t: string, l: string[]) => (l.length ? `<div class="ev-sub">${t}</div><ul class="ev-ul">${l.map((x) => `<li>${h(x)}</li>`).join('')}</ul>` : '');
    out.push(ls('ALERTAS CR&Iacute;TICAS', po.alertas), ls('RECOMENDACIONES', po.recomendaciones), ls('ESTUDIOS COMPLEMENTARIOS SUGERIDOS', po.estudios));
  }
  out.push(titulo(n(), 'OBSERVACIONES Y CONCLUSI&Oacute;N M&Eacute;DICA'), txtBox(txt(v, 'observaciones_medicas')), nota('Impresi&oacute;n cl&iacute;nica', txt(v, 'impresion_clinica')));
  const apt = txt(v, 'aptitud');
  if (apt || d.motivo.cat.includes('laboral') || d.f.cfg.aptSiempre) {
    const TC: Record<string, string> = { ok: '#047857', warn: '#b45309', info: '#1d4ed8', danger: '#b91c1c' };
    let t = '<div class="ev-sub">EVALUACI&Oacute;N DE APTITUD LABORAL</div><table class="ev-tb"><tbody>';
    for (let i = 0; i < APTITUD_EVAL.length; i += 2) t += `<tr>${APTITUD_EVAL.slice(i, i + 2).map(([kk, l, tono]) => { const on = apt === kk;
      return `<td style="width:5%;padding:3px 2px 3px 6px;vertical-align:top">${marca(on, TC[tono])}</td><td style="width:45%;padding:3px 6px 3px 2px;vertical-align:top;${on ? `font-weight:bold;color:${TC[tono]}` : 'color:#475569'}">${h(l)}</td>`; }).join('')}</tr>`;
    out.push(`${t}</tbody></table>`);
    const a = ex.aptitud_det;
    if (apt !== 'apto' && (a.tipo || a.restricciones.length || a.recomendaciones.length)) out.push(`<div class="ev-nota">${a.tipo ? `<span style="color:#64748b">Tipo:</span> <strong>${a.tipo === 'temporal' ? 'Temporal' : 'Permanente'}</strong>${a.tipo === 'temporal' && a.revision ? ` &middot; <span style="color:#64748b">revisar el</span> <strong>${dmy(a.revision)}</strong>` : ''}` : ''}</div>
${a.restricciones.length ? `<div class="ev-nota" style="color:#64748b">Restricciones:</div><ul class="ev-ul">${a.restricciones.map((r) => `<li>${h(textoRestriccion(r))}</li>`).join('')}</ul>` : ''}
${a.recomendaciones.length ? `<div class="ev-nota" style="color:#64748b">Recomendaciones:</div><ul class="ev-ul">${a.recomendaciones.map((r) => `<li>${h(r)}</li>`).join('')}</ul>` : ''}`);
    out.push(nota('Restricciones, recomendaciones o estudios pendientes', txt(v, 'aptitud_restricciones')));
  }
  return out.join('\n');
}
