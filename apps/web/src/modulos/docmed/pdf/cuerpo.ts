import type { PdfDoc } from '@ecovita/shared';
import { imgLogo, partesMembrete } from '@/lib/logoDoc';

/**
 * Cuerpo del documento = indicaciones-pdf.php (RONDA 10) línea por línea: membrete del médico, datos del paciente en
 * líneas de recetario, el símbolo grande del tipo (Rx / Tx / Lx…), el texto en viñetas o los medicamentos con su
 * signatura y la vigencia. Mismas tablas, estilos en línea, colores y medidas (escaladas por el papel con k).
 */
export const e = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const PAPEL = { carta: [[215.9, 279.4], 1.0, 14], media: [[139.7, 215.9], 0.8, 9], a5: [[148, 210], 0.82, 10] } as const;
export const C = { txt: '#1e293b', mut: '#64748b', lin: '#cbd5e1', azul: '#1e3a8a' };
export const medidas = (k: number) => ({ pt: (n: number) => `${Math.round(n * k * 10) / 10}pt`, mm: (n: number) => `${Math.round(n * k * 10) / 10}mm` });
const SIN_ACENTOS = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const MESES = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fechaLarga = (f: string) => `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7))]} de ${f.slice(0, 4)}`;
export const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

function lineas(cuerpo: string) {
  const out: { t: 'h' | 'li' | 'p'; v: string }[] = [];
  for (const crudo of cuerpo.trim().split(/\r?\n/)) {
    const ln = crudo.trim();
    if (!ln) continue;
    const m = ln.match(/^[-*•·▪►]\s*(.+)$/) ?? ln.match(/^\d+[.)]\s+(.+)$/);
    if (m) { out.push({ t: 'li', v: m[1]! }); continue; }
    const s = SIN_ACENTOS(ln);
    out.push(ln.endsWith(':') && ln.length <= 70 && s.toUpperCase() === s ? { t: 'h', v: ln.replace(/:+$/, '') } : { t: 'p', v: ln });
  }
  return out;
}

/** doc-3: las piezas del cuerpo (membrete del médico, aviso de anulada, paciente, lo indicado y la vigencia). */
export function partesCuerpo(d: PdfDoc, logo: string | null) {
  const [, k] = PAPEL[d.cfg.formato];
  const { pt, mm } = medidas(k);
  const color = d.T.color, esReceta = d.tipo === 'receta', anulada = d.estado === 'anulada';
  const mostrarTexto = !esReceta && d.cuerpo.trim() !== '';
  const mostrarMeds = d.medicamentos.length > 0 && (esReceta || d.tipo === 'general');
  const medNombre = `${d.medico.sexo === 'F' ? 'Dra.' : 'Dr.'} ${d.medico.nombre}`.trim();
  const medLineas = [d.medico.especialidad, d.medico.subespecialidad].filter(Boolean);
  const medReg = [d.medico.exequatur ? `Exequátur ${d.medico.exequatur}` : '', d.medico.cmd ? `CMD ${d.medico.cmd}` : ''].filter(Boolean);
  const fila = (pares: [string, string, number][]) => {
    let h = `<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:${mm(2.4)};"><tr>`;
    pares.forEach(([lbl, val, w], i) => {
      const v = String(val ?? '').trim();
      if (i > 0) h += `<td style="width:${mm(3)};"></td>`;
      h += `<td style="width:${mm(lbl.length * 1.75 + 1.5)};white-space:nowrap;font-size:${pt(8)};color:${C.mut};padding:0 ${mm(1.2)} ${mm(0.6)} 0;vertical-align:bottom;">${e(lbl)}</td>`
        + `<td style="width:${w}%;border-bottom:0.7px solid ${C.lin};font-size:${pt(10)};font-weight:bold;color:${C.txt};padding:0 ${mm(1)} ${mm(0.6)};vertical-align:bottom;">${v === '' ? '&nbsp;' : e(v)}</td>`;
    });
    return `${h}</tr></table>`;
  };
  let texto = '';
  if (mostrarTexto) {
    const marcas = ['PRUEBAS DE LABORATORIO', 'ESTUDIOS DE IMAGEN', 'INTERCONSULTA', 'INDICACION DE REPOSO', 'INDICACIONES DIETETICAS'];
    for (const l of lineas(d.cuerpo)) {
      if (l.t === 'h' && d.tipo !== 'general' && marcas.includes(SIN_ACENTOS(l.v).toUpperCase())) continue; // ya lo dice el título
      if (l.t === 'h') texto += `<div style="margin:${mm(3)} 0 ${mm(1.5)};font-size:${pt(8)};font-weight:bold;letter-spacing:1px;color:${color};text-transform:uppercase;">${e(l.v)}</div>`;
      else if (l.t === 'li') texto += `<table width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 ${mm(1.2)};"><tr><td style="width:${mm(5)};vertical-align:top;color:${color};font-size:${pt(10)};line-height:1.35;">&#9679;</td><td style="vertical-align:top;font-size:${pt(10.5)};color:${C.txt};line-height:1.35;">${e(l.v)}</td></tr></table>`;
      else texto += `<p style="margin:0 0 ${mm(1.6)};font-size:${pt(10.5)};line-height:1.5;color:${C.txt};">${e(l.v)}</p>`;
    }
  }
  let meds = '';
  if (mostrarMeds) d.medicamentos.forEach((m, i) => {
    const nombre = `${m.nombre_medicamento} ${m.concentracion ?? ''}`.trim();
    let sig = [m.dosis ? `Tomar/aplicar ${m.dosis}` : '', m.via_administracion ? `vía ${m.via_administracion}` : '', m.frecuencia ?? '', m.duracion ? `durante ${m.duracion}` : ''].filter(Boolean).join(' ').trim();
    sig = sig ? `${sig.replace(/\.+$/, '')}.` : '';
    meds += `<table width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 ${mm(3)};page-break-inside:avoid;"><tr>`
      + `<td style="width:${mm(8)};vertical-align:top;font-family:'DejaVu Serif',Georgia,serif;font-style:italic;font-weight:bold;font-size:${pt(14)};line-height:1;color:${color};">${i + 1}.</td>`
      + `<td style="vertical-align:top;border-bottom:0.6px dashed ${C.lin};padding-bottom:${mm(2)};"><table width="100%" cellspacing="0" cellpadding="0"><tr>`
      + `<td style="font-size:${pt(11.5)};font-weight:bold;color:${C.txt};">${e(nombre)}${m.forma_farmaceutica ? ` <span style="font-weight:normal;color:${C.mut};font-size:${pt(9)};">— ${e(m.forma_farmaceutica)}</span>` : ''}</td>`
      + (m.cantidad_total ? `<td style="text-align:right;white-space:nowrap;font-size:${pt(9)};color:${C.mut};">Cant.: <b style="color:${C.txt};">${e(m.cantidad_total)}</b></td>` : '')
      + '</tr></table>'
      + (m.principio_activo && m.principio_activo.toLowerCase() !== m.nombre_medicamento.toLowerCase() ? `<div style="font-size:${pt(8.5)};color:${C.mut};font-style:italic;">${e(m.principio_activo)}</div>` : '')
      + (sig ? `<div style="margin-top:${mm(1)};font-size:${pt(10)};color:${C.txt};line-height:1.45;">${e(sig)}</div>` : '')
      + (m.instrucciones_esp ? `<div style="margin-top:${mm(0.8)};font-size:${pt(9)};color:#475569;font-style:italic;">${e(m.instrucciones_esp)}</div>` : '')
      + (m.es_controlado ? `<div style="margin-top:${mm(0.8)};font-size:${pt(8)};font-weight:bold;color:#b91c1c;">&#9888; Medicamento controlado</div>` : '')
      + '</td></tr></table>';
  });
  const subt: Record<string, string> = { laboratorio: 'Pruebas de laboratorio solicitadas', imagen: 'Estudios de imagen solicitados', interconsulta: 'Interconsulta',
    reposo: 'Indicación de reposo', dieta: 'Indicaciones dietéticas', receta: 'Tratamiento indicado', general: 'Indicaciones' };
  const p = d.paciente, s = d.signos ?? {};
  const docLbl = p.cedula ? 'Cédula' : p.pasaporte ? 'Pasaporte' : 'Cédula/Pasaporte';
  const ars = p.ars.trim() ? `${p.ars.trim()}${p.poliza ? ` · Póliza ${p.poliza}` : ''}` : 'Privado';
  const sv: [string, string][] = [];
  if (s.peso) sv.push(['Peso:', `${s.peso} ${s.peso_u ?? 'lb'}`]); if (s.talla) sv.push(['Talla:', s.talla]); if (s.ta) sv.push(['T.A.:', s.ta]);
  if (s.fc) sv.push(['F.C.:', s.fc]); if (s.fr) sv.push(['F.R.:', s.fr]); if (s.temp) sv.push(['Temp.:', `${s.temp} °C`]); if (s.spo2) sv.push(['SpO₂:', `${s.spo2}%`]);
  const w = Math.floor(88 / Math.max(1, sv.length));
  const vig = d.vig;
  // logo-3: medida, tope del papel y posición de Mi empresa › Identidad en documentos (lib/logoDoc)
  const lg = partesMembrete(imgLogo(logo, 'clinicos', d.cfg.formato), `padding:${mm(4)}`);
  const medico = `${lg.arriba}
<table width="100%" cellspacing="0" cellpadding="0" style="background:var(--fr-fondo,#eef4fc);background-image:linear-gradient(135deg,var(--fr-fuerte,#e6effb) 0%,var(--fr-suave,#f6f9fe) 60%,#ffffff 100%);border-radius:${mm(4)};"><tr>
${lg.izq}
<td style="padding:${mm(4)} ${mm(2)} ${mm(4)} ${lg.izq ? mm(1) : mm(5)};vertical-align:middle;">
<div style="font-size:${pt(17)};font-weight:bold;color:${C.azul};line-height:1.15;">${e(medNombre)}</div>
${medLineas.length ? `<div style="font-size:${pt(9.5)};color:#1d4ed8;margin-top:2px;">${e(medLineas.join(' · '))}</div>` : ''}
${medReg.length ? `<div style="font-size:${pt(8.5)};color:${C.mut};margin-top:2px;">${e(medReg.join('   |   '))}</div>` : ''}
<div style="font-size:${pt(7.5)};color:${C.mut};margin-top:3px;letter-spacing:.5px;">${e(d.centro.nombre.toUpperCase())} · ${e(d.centro.especialidad)}</div></td>
<td style="width:${mm(56)};padding:${mm(4)} ${mm(4)} ${mm(4)} ${mm(2)};vertical-align:middle;text-align:right;">
<table cellspacing="0" cellpadding="0" align="right" style="border-collapse:collapse;"><tr><td style="background:${color};color:#fff;padding:${mm(1.5)} ${mm(2.6)};font-size:${pt(8)};font-weight:bold;letter-spacing:.5px;text-transform:uppercase;text-align:center;">${e(d.T.titulo)}</td></tr></table>
<div style="clear:both;height:0;"></div>
<div style="margin-top:${mm(1.6)};font-family:'DejaVu Sans Mono',monospace;font-size:${pt(9.5)};font-weight:bold;color:${C.txt};">${e(d.numero)}</div>
<div style="font-size:${pt(8.5)};color:${C.mut};margin-top:1px;">Fecha: <b style="color:${C.txt};">${e(dmy(d.fecha_emision))}</b></div></td>${lg.der}</tr></table>
<div style="height:${mm(1.2)};margin:${mm(1.5)} 0 ${mm(3.5)};background:${color};background-image:linear-gradient(90deg,${color} 0%,#60a5fa 100%);border-radius:2px;"></div>`;
  const aviso = anulada ? `<div style="margin:0 0 ${mm(3)};padding:${mm(2)} ${mm(3)};border:1.2px solid #fca5a5;background:#fef2f2;color:#b91c1c;font-size:${pt(10)};font-weight:bold;border-radius:${mm(2)};">&#9888; DOCUMENTO ANULADO — no tiene validez médica.</div>` : '';
  const paciente = `${fila([['Paciente:', p.nombre, 56], ['Edad:', p.edad != null ? `${p.edad} años` : '', 14], ['Sexo:', ({ M: 'Masculino', F: 'Femenino' } as Record<string, string>)[p.sexo ?? ''] ?? '', 18]])}
${fila([[`${docLbl}:`, p.cedula || p.pasaporte, 26], ['ARS:', ars, 36], ['Tel.:', p.telefono, 22]])}
${sv.length ? fila(sv.map(([a, b]) => [a, b, w])) : ''}
${d.diagnostico ? fila([['Diagnóstico:', d.diagnostico, 90]]) : ''}`;
  const items = `<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:${mm(4)};"><tr>
<td style="width:${mm(24)};vertical-align:top;"><div style="font-family:'DejaVu Serif',Georgia,serif;font-style:italic;font-weight:bold;font-size:${pt(34)};line-height:1;color:${color};">${e(d.T.simbolo)}</div></td>
<td style="vertical-align:bottom;padding-bottom:${mm(1.5)};"><div style="font-size:${pt(8)};font-weight:bold;letter-spacing:1.5px;color:${C.mut};text-transform:uppercase;">${e(subt[d.tipo] ?? d.T.label)}</div></td></tr></table>
<div style="padding:${mm(1)} 0 0 ${mm(4)};">${texto}
${texto && meds ? `<div style="height:${mm(3)};"></div><div style="font-family:'DejaVu Serif',Georgia,serif;font-style:italic;font-weight:bold;font-size:${pt(18)};color:#e11d48;margin:0 0 ${mm(2)};">Tx</div>` : ''}
${meds}${!texto && !meds ? `<p style="color:${C.mut};font-style:italic;font-size:${pt(10)};">Sin contenido.</p>` : ''}</div>`;
  const vigencia = `<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:${mm(5)};"><tr>
<td style="font-size:${pt(8)};color:${C.mut};font-style:italic;">Santo Domingo, ${e(fechaLarga(d.fecha_emision))}.</td>
<td style="text-align:right;font-size:${pt(8)};color:${vig.restantes >= 0 && !anulada ? '#047857' : '#b91c1c'};">${anulada ? 'Anulada' : `Válida hasta el <b>${e(dmy(vig.vence))}</b> (${vig.dias} días)`}</td></tr></table>`;
  return { medico, aviso, paciente, items, vigencia };
}

/** El cuerpo de siempre: las piezas una tras otra (sin diseño de bloques). */
export function cuerpoHtml(d: PdfDoc, logo: string | null) {
  const x = partesCuerpo(d, logo);
  return `${x.medico}\n${x.aviso}\n${x.paciente}\n${x.items}\n${x.vigencia}`;
}
