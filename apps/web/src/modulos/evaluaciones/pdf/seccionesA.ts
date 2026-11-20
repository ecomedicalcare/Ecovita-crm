import { ANT_EPI, ANT_FAMILIARES, ANT_HABITOS, ANT_PERSONALES, MOTIVOS_EVAL, RIESGOS_LAB, VACUNAS_EVAL } from '@ecovita/shared';
import { C, VACIO, antTabla, dmy, dmyHm, h, nl, nota, si, tag, titulo, txt, txtBox } from './piezas';
import { empresaNombre, estadoDe, laboral, nombrePac, type DocEval } from './tipos';

/**
 * PDF de la evaluación (1/3): membrete, título, aviso de borrador/anulada/vista previa, el recuadro «Datos del paciente»
 * (RONDA 43 del CRM), motivo, empresa solicitante y antecedentes. Lo nuevo de Ecognia (quirúrgicos y alergias,
 * antecedentes laborales) va en el orden del formulario. `n` numera las secciones.
 */
export function membrete(d: DocEval, titulos = true) {
  const c = d.ctx.centro, est = estadoDe(d);
  const [lbl, col] = d.previa ? ['VISTA PREVIA', '#1d4ed8'] : est === 'finalizado' ? ['FINALIZADA', '#047857'] : est === 'anulado' ? ['ANULADA', '#b91c1c'] : ['BORRADOR', '#b45309'];
  const datos = [c.rnc && `RNC: ${h(c.rnc)}`, c.telefono && `Tel: ${h(c.telefono)}`, c.whatsapp && `WhatsApp: ${h(c.whatsapp)}`, c.email && h(c.email), c.web && h(c.web)].filter(Boolean).join(' &middot; ');
  const emp = empresaNombre(d);
  const aviso = d.previa ? ['#eff6ff', '#93c5fd', '#1e3a8a', '<strong>Vista previa.</strong> Muestra lo que hay en pantalla; todav&iacute;a no se ha guardado.']
    : est === 'anulado' ? ['#fee2e2', '#fca5a5', '#991b1b', '<strong>Evaluaci&oacute;n anulada.</strong> Este documento no tiene validez.']
      : est === 'borrador' ? ['#fffbeb', '#fcd34d', '#92400e', '<strong>Borrador.</strong> La evaluaci&oacute;n todav&iacute;a no ha sido finalizada por el m&eacute;dico.'] : null;
  return `<table class="ev-memb"><tr>
<td style="width:72px;vertical-align:middle;padding-bottom:6px">${c.logo ? `<img src="${c.logo}" style="max-height:50px;max-width:70px" alt="">` : ''}</td>
<td style="vertical-align:middle;padding:0 0 6px 10px"><strong style="font-size:11.5pt;color:#0f172a">${h(c.nombre)}${c.comercial ? ` &middot; ${h(c.comercial)}` : ''}</strong><br>
${c.slogan ? `<span style="font-size:7.5pt;color:#475569;font-style:italic">${h(c.slogan)}</span><br>` : ''}<span style="font-size:7pt;color:#475569">${datos}</span><br>
<span style="font-size:7.5pt;color:#475569">${h(c.direccion)}</span></td>
<td style="width:48mm;vertical-align:middle;text-align:right;padding:0 0 6px 6px"><span style="font-size:6.5pt;color:#64748b">EVALUACI&Oacute;N No.</span><br>
<strong style="font-size:10pt;color:#0f172a">${h(d.f.codigo || 'NUEVA')}</strong><br><span style="font-size:7pt;color:#64748b">Fecha: ${dmyHm(d.ctx.creado)}</span><br>
<strong style="font-size:7.5pt;color:${col}">${lbl}</strong></td></tr></table>
${titulos ? `<div class="ev-tit">FORMULARIO DE EVALUACI&Oacute;N M&Eacute;DICA GENERAL</div>
${laboral(d) ? '<div class="ev-tit2">CON FINES LABORALES Y DE PREEMPLEO</div>' : ''}
<div class="ev-tit3">${h(c.nombre)} &mdash; Documento oficial${emp ? ` &middot; Salud ocupacional: ${h(emp)}` : ''}</div>` : ''}
${aviso ? `<table class="ev-tb" style="margin-bottom:6px"><tr><td style="background:${aviso[0]};border:0.5pt solid ${aviso[1]};padding:4px 9px;font-size:8.5pt;color:${aviso[2]}">${aviso[3]}</td></tr></table>` : ''}`;
}

/** Una línea «Etiqueta: valor» subrayada (la de PACS). */
const linea = (pares: [string, string, number][]) => `<table class="ev-lin"><tr>${pares.map(([l, val, w], i) =>
  `${i ? '<td style="width:3mm"></td>' : ''}<td class="ev-lin__l">${l}</td><td class="ev-lin__v" style="width:${w}%">${val ? h(val) : '&mdash;'}</td>`).join('')}</tr></table>`;

export function fichaPaciente(d: DocEval) {
  const p = d.f.paciente, est = estadoDe(d), emp = empresaNombre(d), dir = p.direccion.trim();
  let vig = '', vc = '#0f172a';
  if (est === 'finalizado' && d.f.fecha_vencimiento) {
    const vencida = (d.f.dias_restantes ?? 0) < 0;
    vig = `${vencida ? 'Venció el ' : 'Válida hasta el '}${dmy(d.f.fecha_vencimiento)}${d.dias ? ` (${d.dias} días)` : ''}`; vc = vencida ? '#b91c1c' : '#047857';
  } else if (d.dias) vig = `${d.dias} días desde que se finalice`;
  const l3: [string, string, number][] = [];
  if (emp) l3.push(['Empresa:', emp, dir ? 40 : 88]);
  if (dir) l3.push(['Direcci&oacute;n:', dir, emp ? 40 : 86]);
  return `<div class="ev-ficha"><table class="ev-tb" style="margin-bottom:2.4mm"><tr>
<td style="font-size:7.5pt;font-weight:bold;letter-spacing:1px;color:${C};text-transform:uppercase">Datos del paciente</td>
<td style="text-align:right;font-size:7.5pt;color:#334155">${vig ? `<span style="color:#64748b">Vigencia:</span> <strong style="color:${vc}">${h(vig)}</strong>` : ''}</td></tr></table>
${linea([['Paciente:', nombrePac(d), 58], ['Edad:', p.edad ? `${p.edad} años` : '', 14], ['Sexo:', p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : '—', 16]])}
${linea([['C&eacute;dula / Pasaporte:', p.cedula || p.pasaporte, 22], ['Fecha de nacimiento:', dmy(p.fecha_nacimiento), 18], ['Tel&eacute;fono:', p.telefono, 20]])}
${l3.length ? linea(l3) : ''}</div><div class="ev-raya">&nbsp;</div>`;
}

export function motivoYAntecedentes(d: DocEval, n: () => number) {
  const v = d.v, ex = d.ex, out: string[] = [];
  const motivos = MOTIVOS_EVAL.filter(([k]) => d.motivo.cat.includes(k)).map(([k, t, , ops]) => [t, ops.filter(([o]) => d.motivo.op.includes(o)).map(([, l]) => l), d.motivo.txt[k] ?? ''] as const);
  out.push(titulo(n(), 'MOTIVO DE LA SOLICITUD'), motivos.length ? `<table class="ev-tb partible"><tbody>${motivos.map(([t, ops, x]) =>
    `<tr><td class="ev-c" style="width:28%"><strong>${h(t)}</strong></td><td class="ev-c">${ops.map(h).join(' &nbsp;&middot;&nbsp; ')}${x.trim() ? `${ops.length ? '<br>' : ''}<span style="color:#334155">${nl(x)}</span>` : ''}${!ops.length && !x.trim() ? '<span style="color:#94a3b8">Sin especificar</span>' : ''}</td></tr>`).join('')}</tbody></table>` : `<div style="font-size:9pt">${VACIO}</div>`);
  if (laboral(d)) {
    const e = d.empresa, filas: [string, string][] = [['Nombre de la empresa', empresaNombre(d)], ['RNC', e?.rnc ?? ''], ['Puesto al que aplica o que desempe&ntilde;a', txt(v, 'lab_puesto')],
      ['Departamento o &aacute;rea', txt(v, 'lab_departamento')], ['Contacto de Recursos Humanos', txt(v, 'lab_contacto')], ['Cargo del contacto', txt(v, 'lab_contacto_cargo')],
      ['Correo de Recursos Humanos', txt(v, 'lab_correo')], ['Tel&eacute;fono de la empresa', txt(v, 'lab_telefono') || (e?.telefono ?? '')]];
    let t = '<div class="ev-sub">DATOS DE LA EMPRESA SOLICITANTE</div><table class="ev-tb partible"><tbody>';
    for (let i = 0; i < filas.length; i += 2) t += `<tr>${filas.slice(i, i + 2).map(([l, x]) => `<td class="ev-c ev-l" style="width:22%">${l}</td><td class="ev-c" style="width:28%">${x.trim() ? `<strong>${h(x)}</strong>` : VACIO}</td>`).join('')}</tr>`;
    out.push(`${t}</tbody></table>`);
  }
  out.push(titulo(n(), 'ANTECEDENTES M&Eacute;DICOS PERSONALES'), antTabla(ANT_PERSONALES, v, 'ant_negados'), nota('Otros', txt(v, 'ant_otros')));
  // Ecognia: quirúrgicos y alergias en lista
  const q = ex.quirurgicos, a = ex.alergias;
  if (q.lista.length || a.lista.length || q.ninguno || a.ninguna) {
    out.push(titulo(n(), 'ANTECEDENTES QUIR&Uacute;RGICOS Y ALERGIAS'),
      q.lista.length ? `<table class="ev-tb partible"><thead><tr class="ev-th"><td class="ev-c">Procedimiento</td><td class="ev-c" style="width:14%">A&ntilde;o</td><td class="ev-c">Observaciones</td></tr></thead><tbody>${q.lista.map((c) => `<tr><td class="ev-c"><strong>${h(c.procedimiento)}</strong></td><td class="ev-c">${h(c.anio) || VACIO}</td><td class="ev-c">${h(c.obs) || VACIO}</td></tr>`).join('')}</tbody></table>`
        : `<div class="ev-nota">Cirug&iacute;as: ${q.ninguno ? tag('NIEGA', 'ok') : '<span style="color:#94a3b8">Sin dato</span>'}</div>`,
      a.lista.length ? `<table class="ev-tb partible" style="margin-top:3px"><thead><tr class="ev-th"><td class="ev-c">Alergia a</td><td class="ev-c">Tipo</td><td class="ev-c">Reacci&oacute;n</td><td class="ev-c">Severidad</td></tr></thead><tbody>${a.lista.map((x) => `<tr><td class="ev-c"><strong>${h(x.agente)}</strong></td><td class="ev-c">${h(x.tipo) || VACIO}</td><td class="ev-c">${h(x.reaccion) || VACIO}</td><td class="ev-c">${h(x.severidad) || VACIO}</td></tr>`).join('')}</tbody></table>`
        : `<div class="ev-nota">Alergias: ${a.ninguna ? tag('NIEGA', 'ok') : '<span style="color:#94a3b8">Sin dato</span>'}</div>`);
  }
  out.push(titulo(n(), 'ANTECEDENTES GINECO-OBST&Eacute;TRICOS'));
  if (!si(v, 'gineco_aplica')) out.push('<div style="font-size:8.5pt;color:#64748b">No aplica.</div>');
  else {
    const cel = (l: string, x: string) => `<td class="ev-c" style="width:25%"><span class="lbl">${l}</span><br><strong>${x}</strong></td>`;
    out.push(`<table class="ev-tb"><tr>${cel('Menarquia', txt(v, 'gineco_menarquia_edad') ? `${txt(v, 'gineco_menarquia_edad')} años` : '—')}${cel('FUM', dmy(txt(v, 'gineco_fum')) || '—')}
${cel('G &middot; P &middot; A', `G${Number(v.gineco_gestas) || 0} P${Number(v.gineco_partos) || 0} A${Number(v.gineco_abortos) || 0}`)}${cel('Citolog&iacute;a vigente', si(v, 'gineco_citologia_vigente') ? `Sí${txt(v, 'gineco_citologia_fecha') ? ` (${dmy(txt(v, 'gineco_citologia_fecha'))})` : ''}` : 'No')}</tr></table>`,
    nota('Planificación familiar', txt(v, 'gineco_metodo_planificacion')), nota('Observaciones', txt(v, 'gineco_observaciones')));
  }
  out.push(titulo(n(), 'ANTECEDENTES M&Eacute;DICOS FAMILIARES'), antTabla(ANT_FAMILIARES, v, 'antfam_negados'), nota('Otros', txt(v, 'antfam_otros')));
  out.push(titulo(n(), 'MEDICAMENTOS ACTUALES'), txtBox(txt(v, 'medicamentos_actuales')));
  const af = ({ adecuada: ['ADECUADA', 'ok'], insuficiente: ['INSUFICIENTE', 'warn'], sedentarismo: ['SEDENTARISMO', 'danger'] } as Record<string, [string, string]>)[txt(v, 'epi_actividad_fisica')];
  out.push(titulo(n(), 'H&Aacute;BITOS T&Oacute;XICOS Y ACTIVIDAD F&Iacute;SICA'), antTabla(ANT_HABITOS, v, 'epi_negados'),
    `<div class="ev-nota"><span style="color:#64748b">Actividad f&iacute;sica:</span> ${af ? tag(af[0], af[1]) : '<span style="color:#94a3b8">Sin dato</span>'}</div>`);
  out.push(titulo(n(), 'ANTECEDENTES EPIDEMIOL&Oacute;GICOS'), antTabla(ANT_EPI, v, 'epi_negados'), nota('Observaciones', txt(v, 'epi_observaciones')));
  // Ecognia: antecedentes laborales
  const lab = ex.laborales;
  if (lab.puestos.length || lab.primer_empleo || lab.accidentes) {
    const R = Object.fromEntries(RIESGOS_LAB.map(([k, l]) => [k, l]));
    out.push(titulo(n(), 'ANTECEDENTES LABORALES'), lab.primer_empleo ? '<div class="ev-nota">Primer empleo: sin puestos anteriores.</div>' : '',
      lab.puestos.length ? `<table class="ev-tb partible"><thead><tr class="ev-th"><td class="ev-c">Puesto</td><td class="ev-c">Empresa</td><td class="ev-c" style="width:10%">A&ntilde;os</td><td class="ev-c">Exposici&oacute;n a riesgos</td></tr></thead><tbody>${lab.puestos.map((p) =>
        `<tr><td class="ev-c"><strong>${h(p.puesto)}</strong></td><td class="ev-c">${h(p.empresa) || VACIO}</td><td class="ev-c">${h(p.anios) || VACIO}</td><td class="ev-c">${p.riesgos.map((r) => h(R[r] ?? r)).join(', ') || VACIO}</td></tr>`).join('')}</tbody></table>` : '',
      `<div class="ev-nota"><span style="color:#64748b">Accidentes en trabajos anteriores:</span> ${lab.accidentes === 'si' ? `${tag('SÍ', 'danger')} ${nl(lab.accidentes_desc)}` : lab.accidentes === 'no' ? tag('NO', 'ok') : '<span style="color:#94a3b8">Sin dato</span>'}</div>`);
  }
  const neg = txt(v, 'vac_negados').split(','), pen = txt(v, 'vac_pendientes').split(',');
  const cv = VACUNAS_EVAL.map(([c, l]) => `<td class="ev-c ev-l" style="width:22%">${h(l)}</td><td class="ev-c" style="width:11.3%">${si(v, c) ? tag('APLICADA', 'ok') : neg.includes(c) ? tag('NEGADO', 'mute') : pen.includes(c) ? tag('PENDIENTE', 'warn') : '<span style="color:#94a3b8;font-size:7.5pt">Sin dato</span>'}</td>`);
  let vt = '<table class="ev-tb partible"><tbody>';
  for (let i = 0; i < cv.length; i += 3) vt += `<tr>${cv.slice(i, i + 3).join('')}${'<td>&nbsp;</td><td>&nbsp;</td>'.repeat(3 - cv.slice(i, i + 3).length)}</tr>`;
  out.push(titulo(n(), 'VACUNACI&Oacute;N'), `${vt}</tbody></table>`, nota('Otras vacunas', txt(v, 'vac_otras')));
  return out.join('\n');
}
