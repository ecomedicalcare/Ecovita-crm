import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { CentroDoc, ConsultaHc, FirmaConsultaHc, HcExpediente } from '@ecovita/shared';
import { COLOR, LINEA, MUTED, SEVERIDAD, fecha, fechaHora, info, membrete, seccion, tabla } from './piezas';
import '@/kit/estilos/modulos/historia.css';

/**
 * PDF del expediente = hc-exportar-pdf.php (modo expediente completo): identificación, alertas, antecedentes,
 * medicación activa, lista de problemas, vacunas y todas las consultas cerradas con sus adendas. Carta, márgenes 12 mm.
 */
const bloque = (t: string, cuerpo: Content | null): Content[] =>
  cuerpo ? [{ text: t.toUpperCase(), fontSize: 6.8, bold: true, color: COLOR, characterSpacing: 0.4, margin: [0, 6, 0, 1] }, cuerpo] : [];
const texto = (s: string) => (s ? { text: s, fontSize: 8.6 } : null);

function signos(c: ConsultaHc): Content | null {
  if (!c.signos.length) return null;
  const celdas = c.signos.map((s) => ({
    stack: [{ text: s.etq, fontSize: 6.2, color: MUTED }, { text: [{ text: `${s.valor} `, fontSize: 9, bold: true, color: s.alto ? '#b91c1c' : '#0f172a' }, { text: s.unidad, fontSize: 6.4, color: MUTED }] }],
    fillColor: s.alto ? '#fef2f2' : '#f8fafc',
  }));
  const filas: Content[][] = [];
  for (let i = 0; i < celdas.length; i += 6) filas.push([...celdas.slice(i, i + 6), ...Array(Math.max(0, 6 - celdas.slice(i, i + 6).length)).fill({ text: '' })]);
  return { table: { widths: Array(6).fill('*'), body: filas }, layout: { hLineColor: () => LINEA, vLineColor: () => LINEA, hLineWidth: () => 0.4, vLineWidth: () => 0.4 } };
}

function consulta(c: ConsultaHc): Content {
  const dx = c.dx
    ? { text: [{ text: `${c.dx.cie ? `${c.dx.cie} · ` : ''}${c.dx.nombre}`, bold: true }, { text: ` (${c.dx.tipo})`, color: MUTED }, ...c.dx.otros.map((o) => `\n${o.cie ? `${o.cie} · ` : ''}${o.nombre}`)], fontSize: 8.6 }
    : null;
  const meds = c.medicamentos.length
    ? tabla(['Medicamento', 'Dosis', 'Vía', 'Frecuencia', 'Duración'], c.medicamentos.map((m) => [{ stack: [{ text: m.medicamento, bold: true }, ...(m.indicaciones ? [{ text: m.indicaciones, fontSize: 7, color: MUTED }] : [])] }, m.dosis, m.via, m.frecuencia, m.duracion]), ['*', 'auto', 'auto', 'auto', 'auto'])
    : null;
  const examen = c.examenFisico || c.examenSistemas.length
    ? { stack: [...(c.examenFisico ? [{ text: c.examenFisico, fontSize: 8.6 }] : []), ...c.examenSistemas.map(([k, v]) => ({ columns: [{ text: k, width: 90, fontSize: 7.4, color: MUTED }, { text: v, fontSize: 8 }] }))] }
    : null;
  const adendas = c.adendas.length
    ? { stack: c.adendas.map((a) => ({ table: { widths: ['*'], body: [[{ stack: [{ text: a.texto, fontSize: 8.4 }, { text: `${a.autor} · ${fechaHora(a.fecha)}`, fontSize: 7, color: MUTED }], fillColor: '#eff6ff' }]] }, layout: { hLineWidth: () => 0, vLineWidth: (i: number) => (i === 0 ? 2.2 : 0), vLineColor: () => '#2563eb' }, margin: [0, 2, 0, 0] as [number, number, number, number] })) }
    : null;
  return {
    unbreakable: false,
    margin: [0, 0, 0, 12],
    table: {
      widths: ['*'],
      body: [
        [{ columns: [{ text: [{ text: fechaHora(c.fecha), bold: true, fontSize: 10 }, { text: `  ·  ${c.tipo}`, bold: true, color: COLOR }] }, { text: [c.medico ? `Dr(a). ${c.medico}` : '', c.especialidad ? ` · ${c.especialidad}` : ''].join(''), alignment: 'right', color: '#475569', fontSize: 8 }], fillColor: '#f0fdfa' }],
        [{
          stack: [
            ...bloque('Motivo de consulta', texto(c.motivo)),
            ...bloque('Enfermedad actual', c.enfermedad || c.tiempoEvolucion ? { text: [c.enfermedad, c.tiempoEvolucion ? { text: `\nTiempo de evolución: ${c.tiempoEvolucion}`, color: MUTED } : ''], fontSize: 8.6 } : null),
            ...bloque('Revisión por sistemas', texto(c.revisionSistemas)),
            ...bloque('Signos vitales', signos(c)),
            ...bloque('Examen físico', examen),
            ...bloque('Diagnóstico', dx),
            ...bloque('Plan de tratamiento', texto(c.plan)),
            ...bloque('Medicamentos indicados', meds),
            ...bloque('Indicaciones al paciente', texto(c.indicaciones)),
            ...bloque('Próximo control', c.proximoControl ? { text: fecha(c.proximoControl), bold: true, fontSize: 8.6 } : null),
            ...bloque('Adendas', adendas),
          ],
        }],
      ],
    },
    layout: { hLineWidth: () => 0.8, vLineWidth: () => 0.8, hLineColor: () => LINEA, vLineColor: () => LINEA, paddingLeft: () => 8, paddingRight: () => 8, paddingTop: () => 5, paddingBottom: () => 6 },
  };
}

function problemas(e: HcExpediente): Content | null {
  const m = new Map<string, { c: string; n: string; v: number; f: string | null }>();
  for (const q of e.consultas) {
    if (!q.dx) continue;
    const k = `${q.dx.cie}|${q.dx.nombre}`.toLowerCase();
    const p = m.get(k) ?? { c: q.dx.cie, n: q.dx.nombre, v: 0, f: q.fecha };
    p.v++;
    p.f = q.fecha; // las consultas vienen de la más reciente a la primera: queda la primera vez
    m.set(k, p);
  }
  if (!m.size) return null;
  return tabla(['CIE-10', 'Diagnóstico', 'Consultas', 'Desde'], [...m.values()].map((p) => [{ text: p.c || '—', bold: true }, p.n, { text: String(p.v), alignment: 'center' }, fecha(p.f)]), ['auto', '*', 'auto', 'auto']);
}

/** Firma y sello del médico al pie (solo en el PDF de una consulta y si Configuraciones › Historia Clínica lo deja). */
const pieFirma = (f: FirmaConsultaHc): Content => ({
  margin: [0, 34, 0, 0], unbreakable: true,
  columns: [{ width: '*', text: '' },
    { width: 190, stack: [f.firma ? { image: f.firma, fit: [150, 50], alignment: 'center' } : { text: ' ', margin: [0, 40, 0, 0] },
      { canvas: [{ type: 'line', x1: 0, y1: 2, x2: 190, y2: 2, lineWidth: 0.6, lineColor: '#94a3b8' }] },
      { text: [f.medico ? { text: `Dr(a). ${f.medico}\n`, bold: true } : '', f.exequatur ? `Exequátur ${f.exequatur}` : 'Firma del médico'], alignment: 'center', fontSize: 7.6, margin: [0, 3, 0, 0] }] },
    { width: '*', stack: f.sello ? [{ image: f.sello, fit: [74, 74], alignment: 'center' }] : [] }],
});

export function documentoHc(e: HcExpediente, c: CentroDoc, usuario: string, hoy: string, ahora: string, firma?: FirmaConsultaHc | null): TDocumentDefinitions {
  const alergias = e.alergias.length
    ? e.alergias.flatMap((a, i) => [...(i ? ['   '] : []), { text: a.agente, bold: true, color: SEVERIDAD[a.severidad] ?? '#b91c1c' }, { text: ` (${a.severidad}${a.reaccion ? `: ${a.reaccion}` : ''})`, fontSize: 7.4, color: MUTED }])
    : [e.niegaAlergias ? { text: 'Niega alergias', bold: true, color: '#047857' } : { text: 'No registradas', color: '#b45309' }];
  const ant = problemas(e);
  return {
    pageSize: 'LETTER',
    pageMargins: [34, 31, 34, 50],
    info: { title: `Historia clínica — ${e.nombre}`, author: c.nombre, subject: 'Historia clínica', creator: 'Ecognia' },
    defaultStyle: { font: 'Roboto', fontSize: 8.6, color: '#1e293b', lineHeight: 1.15 },
    background: c.marcaAgua && c.logoData ? () => ({ image: c.logoData!, width: 312, opacity: 0.05, absolutePosition: { x: 150, y: 240 } }) : undefined,
    footer: (pag, total) => ({
      margin: [34, 8, 34, 0],
      columns: [
        { stack: [...(c.notaPie ? [{ text: c.notaPie, italics: true }] : []), `${c.nombre} · Generado el ${ahora} por ${usuario}`], fontSize: 6.8, color: '#94a3b8' },
        { text: `Página ${pag} de ${total}`, alignment: 'right', fontSize: 6.8, color: '#94a3b8', width: 80 },
      ],
    }),
    content: [
      ...membrete(c, 'Historia clínica', [{ text: 'Expediente ' }, { text: e.expediente, bold: true }], `Emitido el ${hoy}`),
      info([
        ['Paciente', { text: e.nombre, bold: true, fontSize: 10 }, 'Documento', e.documento],
        ['Edad · sexo', [e.edadTxt, e.sexo].filter(Boolean).join(' · ') + (e.fechaNacimiento ? ` (${fecha(e.fechaNacimiento)})` : ''), 'Grupo sanguíneo', { text: e.tipoSangre, bold: true, color: '#b91c1c' }],
        ['Aseguradora', e.aseguradora, 'Teléfono', e.telefono],
        ['Ocupación', e.ocupacion, 'Contacto de emergencia', e.contacto],
      ]),
      {
        margin: [0, 9, 0, 0],
        table: { widths: ['*'], body: [[{ fillColor: '#fef2f2', text: [{ text: 'ALERGIAS: ', bold: true, color: '#b91c1c' }, ...alergias, ...(e.condiciones.length ? [{ text: '\nCONDICIONES: ', bold: true, color: '#6d28d9' }, e.condiciones.join(' · ')] : [])] }]] },
        layout: { hLineColor: () => '#fecaca', vLineColor: () => '#fecaca', hLineWidth: () => 0.8, vLineWidth: () => 0.8, paddingLeft: () => 8, paddingTop: () => 6, paddingBottom: () => 6 },
      },
      ...(e.antecedentes.length ? [seccion('Antecedentes'), info(e.antecedentes)] : []),
      ...(e.medicacion.length ? [seccion('Medicación activa'), tabla(['Medicamento', 'Dosis', 'Frecuencia', 'Desde'], e.medicacion.map((m) => [{ text: m.medicamento, bold: true }, [m.dosis, m.via].filter(Boolean).join(' · '), [m.frecuencia, m.duracion].filter(Boolean).join(' · '), fecha(m.desde)]))] : []),
      ...(ant ? [seccion('Lista de problemas'), ant] : []),
      ...(e.vacunas.length ? [seccion('Vacunas'), tabla(['Vacuna', 'Dosis', 'Aplicada', 'Próximo refuerzo'], e.vacunas.map((v) => [{ text: v.vacuna, bold: true }, v.dosis, fecha(v.fecha), v.refuerzo ? fecha(v.refuerzo) : '—']))] : []),
      seccion(`Consultas (${e.consultas.length}) · de la más reciente a la primera`),
      ...(e.consultas.length ? e.consultas.map(consulta) : [{ text: 'Sin consultas cerradas.', color: MUTED }]),
      ...(firma ? [pieFirma(firma)] : []),
    ],
  };
}
