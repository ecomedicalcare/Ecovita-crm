import { C, VACIO, dmy, h, marca, si, titulo, txt } from './piezas';
import { laboral, nombrePac, type DocEval } from './tipos';

/**
 * PDF de la evaluación (3/3): la firma del médico (con el sello debajo o al lado según eval_pdf_sello_posicion y los
 * tamaños de Configuración: firma_medico_*, sello_medico_*), el sello institucional, la declaración del paciente con la
 * autorización de entrega de resultados (una sola firma) y la nota de confidencialidad (eval_pdf_confidencial).
 */
/** La firma del médico con su sello y el sello institucional (también la usa el certificado de aptitud). */
export function bloqueMedico(d: DocEval) {
  const m = d.ctx.medico, c = d.ctx.cfg, centro = d.ctx.centro, fecha = dmy(d.ctx.creado);
  const verFirma = c.firma && !!m?.firma, verSello = c.sello && !!m?.sello, lado = c.sello_pos === 'lado';
  const tam = m?.sello_forma === 'rectangular' ? `width:${c.sello_w}mm;height:${c.sello_h}mm` : `width:${c.sello_mm}mm;height:${c.sello_mm}mm`;
  const sello = verSello ? `<img src="${m!.sello}" style="${tam};object-fit:contain" alt="">` : '';
  return `<table class="ev-tb ev-firma" style="border-top:1.5px solid ${C}"><tr>
<td style="width:${lado ? 50 : 68}%;vertical-align:bottom;text-align:left;padding:4px"><span class="lbl">M&eacute;dico evaluador</span><br>
${verFirma ? `<img src="${m!.firma}" style="width:${c.firma_w}mm;height:${c.firma_h}mm;object-fit:contain" alt=""><br>` : `<div style="height:${c.firma_h}mm">&nbsp;</div>`}
<div class="ev-linea" style="width:70%"></div>
<strong style="font-size:10pt;color:#0f172a">${m ? h(`${m.titulo} ${m.nombre}`) : '&mdash;'}</strong><br>
${m?.especialidad ? `<span style="font-size:8pt;color:#334155">${h(m.especialidad)}</span><br>` : ''}
<span style="font-size:8pt;color:#334155">${m?.exequatur ? `Exequ&aacute;tur No.: ${h(m.exequatur)}` : ''}${m?.exequatur && m.cmd ? ' &nbsp;|&nbsp; ' : ''}${m?.cmd ? `CMD: ${h(m.cmd)}` : ''}</span><br>
<span style="font-size:8pt;color:#334155">Fecha de evaluaci&oacute;n: ${fecha}</span>${sello && !lado ? `<br><span style="display:inline-block;margin-top:2mm">${sello}</span>` : ''}</td>
${lado ? `<td style="width:22%;vertical-align:bottom;text-align:center;padding:4px">${sello}</td>` : ''}
<td style="width:${lado ? 28 : 32}%;vertical-align:bottom;text-align:center;padding:4px">${centro.sello ? `<img src="${centro.sello}" style="width:${centro.sello_mm}mm;height:${centro.sello_mm}mm;object-fit:contain" alt="">` : ''}</td></tr></table>`;
}

export function firmas(d: DocEval, n: () => number) {
  const centro = d.ctx.centro, fecha = dmy(d.ctx.creado), medico = bloqueMedico(d);
  const v = d.v, pac = nombrePac(d), lab = laboral(d), t = d.f.cfg.textos, doc = d.f.paciente.cedula || d.f.paciente.pasaporte;
  const firmaPac = txt(v, 'firma_paciente_img');
  const out = [medico, titulo(n(), 'DECLARACI&Oacute;N DEL PACIENTE')];
  if (lab) {
    out.push(`<div style="font-size:8pt;font-weight:bold;color:#0f172a;margin:1px 0 2px">Autorizaci&oacute;n para la entrega de resultados m&eacute;dicos</div>
<div class="ev-just">${h(t.autorizacion)}</div>
<table class="ev-tb" style="margin-top:3px"><tr><td class="ev-c ev-l" style="width:24%">Destinatario autorizado</td><td class="ev-c" style="width:26%">${txt(v, 'aut_destinatario') ? `<strong>${h(txt(v, 'aut_destinatario'))}</strong>` : VACIO}</td>
<td class="ev-c ev-l" style="width:20%">Correo autorizado</td><td class="ev-c" style="width:30%">${txt(v, 'aut_correo') ? `<strong>${h(txt(v, 'aut_correo'))}</strong>` : VACIO}</td></tr></table>
<table class="ev-tb" style="margin-top:3px">${([['aut_estudios', 'Autorizo el envío de los resultados de los estudios complementarios solicitados para esta evaluación.', '#047857'],
      ['aut_aptitud', 'Autorizo el envío del informe de evaluación de aptitud laboral, cuando corresponda.', '#047857'],
      ['aut_no_autoriza', 'No autorizo el envío de resultados a la empresa; solicito recibirlos personalmente.', '#b45309']] as const).map(([k, l, col]) => { const on = si(v, k);
      return `<tr><td style="width:5%;padding:2px 2px 2px 6px;vertical-align:top">${marca(on, col)}</td><td style="padding:2px 6px 2px 2px;${on ? 'font-weight:bold;color:#0f172a' : 'color:#475569'}">${h(l)}</td></tr>`; }).join('')}</table>`);
  }
  out.push(`<div class="ev-just" style="margin-top:4px">${h(t.declaracion)}</div>
<table class="ev-tb ev-firma" style="margin-top:6px"><tr>
<td style="width:55%;vertical-align:bottom;font-size:8pt;color:#475569;padding:4px"><span class="lbl">Nombre del paciente</span><br><strong style="font-size:9.5pt;color:#0f172a">${h(txt(v, 'firma_paciente') || pac)}</strong><br>
${doc ? `Documento: ${h(doc)}<br>` : ''}Fecha: ${fecha}</td>
<td style="width:45%;vertical-align:bottom;text-align:center;padding:4px">${/^data:image\/png;base64,[A-Za-z0-9+/=]{100,}$/.test(firmaPac) ? `<img src="${h(firmaPac)}" style="max-height:14mm;max-width:50mm" alt=""><br>` : '<div style="height:12mm">&nbsp;</div>'}
<div class="ev-linea" style="width:95%;margin:0 auto"></div><span style="font-size:7.5pt;color:#475569">Firma del paciente${lab ? ' (declaraci&oacute;n y autorizaci&oacute;n)' : ''}</span></td></tr></table>`);
  if (d.ctx.cfg.confidencial) out.push(`<table class="ev-tb" style="margin-top:8px"><tr><td style="border-top:0.5pt solid #cbd5e1;padding:4px 2px 0;font-size:6.8pt;color:#64748b;text-align:justify"><strong>${h(centro.nombre)}</strong> &mdash; ${h(t.confidencial)}</td></tr></table>`);
  return out.join('\n');
}
