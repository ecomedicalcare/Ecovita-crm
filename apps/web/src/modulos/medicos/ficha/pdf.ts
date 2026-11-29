import type { FichaMedicoPdf } from '@ecovita/shared';
import { api } from '@/lib/api';
import { urlArchivo } from '@/lib/archivos';
import { activarDoc } from '@/lib/ventanaDoc';
import { guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { CARTA, envolver } from '../../evaluaciones/pdf/hoja';
import { esperarImagenes, paginar } from '../../evaluaciones/pdf/paginar';
import { h } from '../../evaluaciones/pdf/piezas';
import { CSS_INV, fh, membrete, pieInv } from '../../inventario/pdf/membrete';

/**
 * Ficha del médico en PDF (medico-ficha-pdf.php del CRM): membrete del centro, el médico con foto o iniciales,
 * datos personales y profesionales, contacto, horario, notas, firma y sello «en archivo» y el pie que certifica el
 * director médico con el sello del centro. Lo que lleva lo deciden Configuraciones › Médicos y especialidades.
 */
const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const A4: [number, number] = [210, 297];
const src = (s: string | null | undefined) => (!s ? null : s.startsWith('data:') || /^https?:/.test(s) ? s : urlArchivo(s));
const AZ = '#0a7afa';
const CSS = `${CSS_INV}
.mf-hero { width:100%; background:#f0f7ff; border:0.6pt solid #bfdbfe; border-radius:3mm; margin:2mm 0 4mm; } .mf-hero td { padding:3mm; vertical-align:middle; }
.mf-foto { width:20mm; height:20mm; border-radius:50%; object-fit:cover; border:0.8mm solid ${AZ}; }
.mf-ini { width:20mm; height:20mm; border-radius:50%; background:${AZ}; color:#fff; font-size:16pt; font-weight:bold; text-align:center; line-height:20mm; }
.mf-n { font-size:14pt; font-weight:bold; color:#0a2540; } .mf-esp { color:${AZ}; font-weight:bold; margin:1mm 0 2mm; }
.mf-b { display:inline-block; padding:.4mm 2.4mm; border-radius:3mm; font-size:7.5pt; font-weight:bold; margin-right:1.5mm; }
.mf-b.az { background:#eff6ff; color:#1d4ed8; border:0.4pt solid #bfdbfe; } .mf-b.ve { background:#f0fdf4; color:#15803d; border:0.4pt solid #bbf7d0; } .mf-b.gr { background:#f1f5f9; color:#64748b; border:0.4pt solid #cbd5e1; }
.mf-sec { margin-bottom:4mm; page-break-inside:avoid; } .mf-st { font-size:7.5pt; font-weight:bold; text-transform:uppercase; letter-spacing:.08em; color:${AZ}; border-bottom:0.5pt solid #dce8f5; padding-bottom:1mm; margin-bottom:2mm; }
.mf-dl { width:100%; } .mf-dl td { padding:.8mm 1.5mm; font-size:9pt; vertical-align:top; } .mf-dl td:first-child { color:#7a9cbf; font-weight:bold; width:35%; }
.mf-dos { width:100%; } .mf-dos > tbody > tr > td { width:50%; vertical-align:top; padding-right:3mm; }
.mf-hor td { padding:.8mm 3mm; border-bottom:0.4pt solid #eee; font-size:9pt; }
.mf-reg { width:100%; } .mf-reg td { width:50%; text-align:center; vertical-align:bottom; padding:2mm; } .mf-reg em { color:#9ca3af; font-size:8pt; }
.mf-cert { width:100%; margin-top:6mm; border-top:0.8mm solid ${AZ}; } .mf-cert td { padding-top:3mm; vertical-align:bottom; }
.mf-cn { font-weight:bold; font-size:9.5pt; color:#0a2540; } .mf-cs { font-size:7.5pt; color:#475569; }
.mf-pie { margin-top:3mm; font-size:7pt; color:#9ca3af; text-align:center; }`;
const A4CSS = '.flujo,.hoja{width:210mm} .hoja{height:297mm} .hoja__c{height:269mm} @page{size:210mm 297mm;margin:0}';

export function documentoFichaMedico(d: FichaMedicoPdf) {
  const m = d.medico, c = d.cfg, tit = m.sexo === 'F' ? 'Dra.' : 'Dr.';
  const kv = (xs: [string, string | null | undefined][]) => `<table class="mf-dl">${xs.filter(([, v]) => v).map(([l, v]) => `<tr><td>${h(l)}</td><td>${h(v!)}</td></tr>`).join('')}</table>`;
  const foto = src(m.foto), ini = `${m.nombre.charAt(0)}${m.apellido.charAt(0)}`.toUpperCase();
  const selloEst = m.selloForma === 'rectangular' ? `width:${c.sello_w}mm;height:${c.sello_h}mm` : `width:${c.sello_mm}mm;height:${c.sello_mm}mm;border-radius:50%`;
  const firma = d.firma ? `<img src="${src(d.firma)}" style="width:${c.firma_w}mm;height:${c.firma_h}mm;object-fit:contain">` : '<em>No registrada</em>';
  const sello = d.sello ? `<img src="${src(d.sello)}" style="${selloEst};object-fit:contain">` : '<em>No registrado</em>';
  const fn = m.fechaNacimiento ? m.fechaNacimiento.split('-').reverse().join('/') : null;
  const html = `${membrete(d.centro, `<strong style="font-size:9pt">Ficha Médica Oficial</strong><br><span style="font-size:7pt;color:#64748b">Generado: ${fh(new Date().toISOString())}<br>Ficha #${m.id}<br>Confidencial</span>`)}
<table class="mf-hero"><tr><td style="width:24mm">${foto ? `<img class="mf-foto" src="${foto}">` : `<div class="mf-ini">${h(ini)}</div>`}</td>
<td><div class="mf-n">${h(`${tit} ${m.nombre} ${m.apellido}`)}</div><div class="mf-esp">${h(m.especialidad || '—')}</div>
${m.exequatur ? `<span class="mf-b az">Exequátur: ${h(m.exequatur)}</span>` : ''}${m.cmd ? `<span class="mf-b ve">CMD: ${h(m.cmd)}</span>` : ''}<span class="mf-b ${m.activo ? 've' : 'gr'}">${m.activo ? 'Activo' : 'Inactivo'}</span></td></tr></table>
<table class="mf-dos"><tr><td><div class="mf-sec"><div class="mf-st">Datos personales</div>${kv([['Nombre', `${m.nombre} ${m.apellido}`], ['Cédula', m.cedula || '—'], ['Sexo', m.sexo === 'F' ? 'Femenino' : 'Masculino'], ['Nacimiento', fn]])}</div></td>
<td><div class="mf-sec"><div class="mf-st">Datos profesionales</div>${kv([['Especialidad', m.especialidad || '—'], ['Subespecialidad', m.subespecialidad], ['Exequátur', m.exequatur || '—'], ['CMD', m.cmd || '—'], ['Consultorio', m.consultorio]])}</div></td></tr></table>
${m.email || m.telefono || m.telefonoAlt || m.direccion ? `<div class="mf-sec"><div class="mf-st">Contacto</div>${kv([['Correo', m.email], ['Teléfono', m.telefono], ['Teléfono alt.', m.telefonoAlt], ['Dirección', m.direccion]])}</div>` : ''}
${c.horarios && m.horarios.length ? `<div class="mf-sec"><div class="mf-st">Horarios de atención</div><table class="mf-hor">${m.horarios.map((x) => `<tr><td>${DIAS[x.dia] ?? ''}</td><td>${h(x.inicio)} – ${h(x.fin)}</td></tr>`).join('')}</table></div>` : ''}
${c.notas && m.notas ? `<div class="mf-sec"><div class="mf-st">Notas internas</div><p style="font-size:9pt">${h(m.notas).replace(/\n/g, '<br>')}</p></div>` : ''}
${c.firma || c.selloMedico ? `<div class="mf-sec"><div class="mf-st">Firma y sello registrados (en archivo)</div><table class="mf-reg"><tr>${c.firma ? `<td>${firma}</td>` : ''}${c.selloMedico ? `<td>${sello}</td>` : ''}</tr></table></div>` : ''}
<table class="mf-cert"><tr><td>${d.director.firma ? `<img src="${src(d.director.firma)}" style="width:${c.firma_w}mm;height:${c.firma_h}mm;object-fit:contain"><br>` : ''}
<div class="mf-cn">${h(d.director.nombre || 'Director médico')}</div><div class="mf-cs">${h(d.director.cargo)}${d.director.exequatur ? ` &middot; Exeq. ${h(d.director.exequatur)}` : ''}${d.director.cmd ? ` &middot; CMD ${h(d.director.cmd)}` : ''}</div><div class="mf-cs">Certifica esta ficha</div></td>
<td style="text-align:right;width:40mm">${c.selloCentro && d.selloCentro ? `<img src="${src(d.selloCentro)}" style="width:${c.selloCentro_mm}mm;height:${c.selloCentro_mm}mm;object-fit:contain">` : ''}</td></tr></table>
<div class="mf-pie">${h(c.pie)}</div>`;
  return envolver(`Ficha médica — ${tit} ${m.nombre} ${m.apellido}`, html, [pieInv(d.centro), `Ficha #${m.id}`], '', `${CSS}${c.papel === 'A4' ? A4CSS : ''}`);
}

const pedir = (id: number) => api<FichaMedicoPdf>(`/api/medicos/${id}/ficha_pdf`, { cache: 'no-store' });
/** Abre la ficha en pantalla (imprimir o guardar como PDF). */
export async function verFichaMedico(id: number) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.');
  w.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando la ficha…</p>');
  try { const d = await pedir(id); w.document.open(); w.document.write(documentoFichaMedico(d)); w.document.close(); await esperarImagenes(w.document); paginar(w.document); activarDoc(w.document); }
  catch (e) { w.close(); throw e; }
}
/** Descarga el PDF de la ficha en el papel configurado. */
export async function descargarFichaMedico(id: number) {
  const d = await pedir(id), [an, al] = d.cfg.papel === 'A4' ? A4 : CARTA;
  const b = (await htmlABytes(documentoFichaMedico(d), an, al, undefined, paginar)) as Uint8Array<ArrayBuffer>;
  guardar(new Blob([b], { type: 'application/pdf' }), `Ficha_medica_${d.medico.apellido}_${d.medico.nombre}`.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_') + '.pdf');
}
