import { sinFormula, type FilaDl } from '@ecovita/shared';
import { apiBlob } from '@/lib/api';
import { guardar } from '../docmed/pdf/bytes';
import { exportar, type ExportDl, type FiltrosDl } from './api';

/**
 * Exportaciones del filtro actual: CSV con «;» y BOM (exportar_csv) y Excel con membrete,
 * encabezado fijo, autofiltro, título de impresión y hoja «Resumen» (exportar_xlsx con IvXlsx). Se arman en el navegador.
 */
const EST: Record<string, string> = { firmado: 'Firmado', pendiente: 'Por firmar', anulado: 'Anulado', revocado: 'Revocado' };
const dos = (n: number) => String(n).padStart(2, '0');
const sello = () => { const d = new Date(); return `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}_${dos(d.getHours())}${dos(d.getMinutes())}${dos(d.getSeconds())}`; };
const fechaHora = (f: string | null) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)} ${f.slice(11, 16)}` : '');
const sexo = (s: string) => (s === 'M' ? 'Masculino' : s === 'F' ? 'Femenino' : '');

export async function csvDl(f: Partial<FiltrosDl>) {
  const r = await exportar(f), q = (v: unknown) => { const t = sinFormula(v); return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const filas = [['Código', 'Tipo de documento', 'Paciente', 'Cédula', 'Edad', 'Sexo', 'Procedimiento / Estudio', 'Médico que realizó', 'CMD médico', 'Director médico',
    'CMD director', 'Fecha de firma', 'Estado', 'Firmó', 'Modo', 'IP'],
  ...r.filas.slice(0, 5000).map((x) => [x.codigo, x.tipo_doc, x.pac_completo, x.pac_cedula, x.pac_edad ?? '', sexo(x.pac_sexo), x.procedimiento || 'No aplica', x.medico_nombre,
    x.medico_cmd, r.director.nombre, r.director.cmd, x.estado !== 'pendiente' ? fechaHora(x.fecha_firma) : '', EST[x.estado_ef] ?? x.estado_ef,
    x.firmante_tipo === 'representante' ? `Representante: ${x.firmante_nombre}` : 'Paciente', x.modo_firma === 'paciente' ? 'Modo paciente' : 'Pad', x.ip])];
  guardar(new Blob([`﻿${filas.map((l) => l.map(q).join(';')).join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' }), `documentos_legales_${sello()}.csv`);
}

/* ── Excel mínimo (OOXML) con los estilos de IvXlsx ── */
const X = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letra = (i: number) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const COLE: Record<string, string> = { firmado: '047857', pendiente: 'B45309', anulado: 'B91C1C', revocado: '6D28D9' };
// fuentes: 0 normal · 1 título · 2 sub · 3 encabezado · 4 código · 5–8 estados
const FUENTES = ['<font><sz val="10"/><name val="Calibri"/></font>', '<font><b/><sz val="15"/><color rgb="FF0F172A"/><name val="Calibri"/></font>',
  '<font><sz val="9"/><color rgb="FF64748B"/><name val="Calibri"/></font>', '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>',
  '<font><b/><sz val="10"/><color rgb="FF4338CA"/><name val="Calibri"/></font>', ...Object.values(COLE).map((c) => `<font><b/><sz val="10"/><color rgb="FF${c}"/><name val="Calibri"/></font>`)];
const B = '<border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>';
const BH = '<border><left style="thin"><color rgb="FF4338CA"/></left><right style="thin"><color rgb="FF4338CA"/></right><top style="thin"><color rgb="FF4338CA"/></top><bottom style="thin"><color rgb="FF4338CA"/></bottom><diagonal/></border>';
// xf: 0 normal · 1 título · 2 sub · 3 encabezado · 4 texto · 5 código · 6 fecha · 7 número · 8–11 estados
const XF = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>', '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
  '<xf numFmtId="0" fontId="3" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>',
  '<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>',
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>',
  ...[5, 6, 7, 8].map((f) => `<xf numFmtId="0" fontId="${f}" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>`)];
const ESTILOS = `${H}<styleSheet xmlns="${NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/></numFmts><fonts count="${FUENTES.length}">${FUENTES.join('')}</fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4F46E5"/></patternFill></fill></fills>
<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>${B}${BH}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${XF.length}">${XF.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
const EST_XF: Record<string, number> = { firmado: 8, pendiente: 9, anulado: 10, revocado: 11 };
type Celda = string | number | { fecha: string } | { f: string; v: number } | null;

class Hoja {
  filas: string[] = []; strings: string[]; idx: Map<string, number>;
  constructor(ss: { strings: string[]; idx: Map<string, number> }) { this.strings = ss.strings; this.idx = ss.idx; }
  S(s: string) { if (!this.idx.has(s)) { this.idx.set(s, this.strings.length); this.strings.push(s); } return this.idx.get(s)!; }
  fila(r: number, celdas: Celda[], estilos: number | number[], col0 = 0, alto?: number) {
    const cs = celdas.map((v, i) => {
      const ref = `${letra(col0 + i)}${r}`, s = Array.isArray(estilos) ? estilos[i] ?? 0 : estilos;
      if (v === null || v === '') return `<c r="${ref}" s="${s}"/>`;
      if (typeof v === 'number') return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
      if (typeof v === 'object' && 'fecha' in v) { const f = v.fecha; const t = Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10), +f.slice(11, 13) || 0, +f.slice(14, 16) || 0);
        return `<c r="${ref}" s="${s}"><v>${(t / 86400000 + 25569).toFixed(6)}</v></c>`; }
      if (typeof v === 'object') return `<c r="${ref}" s="${s}"><f>${X(v.f)}</f><v>${v.v}</v></c>`;
      return `<c r="${ref}" s="${s}" t="s"><v>${this.S(v)}</v></c>`;
    }).join('');
    this.filas.push(`<row r="${r}"${alto ? ` ht="${alto}" customHeight="1"` : ''}>${cs}</row>`);
  }
}

async function logoPng(ruta: string): Promise<{ bytes: Uint8Array; ext: string; w: number; h: number } | null> {
  if (!ruta) return null;
  try {
    const b = await apiBlob(`/api/medico-legales/archivo?r=${encodeURIComponent(ruta)}`), ext = b.type.includes('png') ? 'png' : b.type.includes('jpeg') || b.type.includes('jpg') ? 'jpeg' : '';
    if (!ext) return null;
    const bm = await createImageBitmap(b), alto = 46, ancho = Math.min(120, Math.round((bm.width / bm.height) * alto));
    return { bytes: new Uint8Array(await b.arrayBuffer()), ext, w: ancho, h: alto };
  } catch { return null; }
}

export async function excelDl(f: Partial<FiltrosDl>, usuario: string) {
  const [{ zipSync, strToU8 }, r] = await Promise.all([import('fflate'), exportar(f)]) as [typeof import('fflate'), ExportDl];
  const ss = { strings: [] as string[], idx: new Map<string, number>() }, h = new Hoja(ss), s2 = new Hoja(ss), d = new Date();
  const cab = ['Código', 'Tipo de documento', 'Paciente', 'Edad', 'Sexo', 'Procedimiento / Estudio', 'Médico que realizó', 'Fecha de firma', 'Estado', 'Firmó', 'Modo', 'Lectura (min)'];
  h.fila(1, [`${r.clinica} · Documentos médico-legales`], 1, 2, 24);
  h.fila(2, [`Generado el ${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())} · ${usuario}`.trim()], 2, 2, 16);
  h.fila(3, [], 0, 0, 10); h.fila(4, cab, 3, 0, 30);
  const porEst: Record<string, number> = {}, porTipo: Record<string, number> = {};
  r.filas.forEach((x: FilaDl, i) => {
    const e = x.estado_ef; porEst[e] = (porEst[e] ?? 0) + 1; porTipo[x.tipo_doc] = (porTipo[x.tipo_doc] ?? 0) + 1;
    h.fila(5 + i, [x.codigo, x.tipo_doc, x.pac_completo, x.pac_edad ?? '', x.pac_sexo, x.procedimiento || 'No aplica', x.medico_nombre,
      x.estado !== 'pendiente' && x.fecha_firma ? { fecha: x.fecha_firma } : '', EST[e] ?? e,
      x.firmante_tipo === 'representante' ? `Representante (${x.firmante_parentesco || 'tutor'})` : 'Paciente', x.modo_firma === 'paciente' ? 'Modo paciente' : 'Pad',
      x.lectura_seg ? Math.round((x.lectura_seg / 60) * 10) / 10 : ''], [5, 4, 4, 7, 7, 4, 4, 6, EST_XF[e] ?? 4, 4, 4, 7]);
  });
  const fin = Math.max(5, 4 + r.filas.length), anchos = [17, 30, 30, 7, 6, 30, 26, 17, 12, 22, 14, 12];
  s2.fila(1, ['Resumen del filtro'], 1); s2.fila(3, ['Estado', 'Documentos'], 3);
  let i = 3; for (const k of Object.keys(EST)) { i++; s2.fila(i, [EST[k]!, porEst[k] ?? 0], [EST_XF[k]!, 7]); }
  i++; s2.fila(i, ['Total', { f: `SUM(B4:B${i - 1})`, v: r.filas.length }], [5, 7]);
  i += 2; s2.fila(i, ['Tipo de documento', 'Documentos'], 3);
  for (const [k, n] of Object.entries(porTipo).sort((a, b) => b[1] - a[1])) { i++; s2.fila(i, [k, n], [4, 7]); }
  const logo = await logoPng(r.logo);
  const cols = (a: number[]) => `<cols>${a.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`;
  const sh1 = `${H}<worksheet xmlns="${NS}" xmlns:r="${R}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
${cols(anchos)}<sheetData>${h.filas.join('')}</sheetData><autoFilter ref="A4:L${fin}"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;L${X(`${r.clinica} · Documentos médico-legales`)}&amp;RPágina &amp;P de &amp;N</oddFooter></headerFooter>${logo ? '<drawing r:id="rId1"/>' : ''}</worksheet>`;
  const sh2 = `${H}<worksheet xmlns="${NS}">${cols([36, 14])}<sheetData>${s2.filas.join('')}</sheetData></worksheet>`;
  const sst = `${H}<sst xmlns="${NS}" count="${ss.strings.length}" uniqueCount="${ss.strings.length}">${ss.strings.map((t) => `<si><t xml:space="preserve">${X(t)}</t></si>`).join('')}</sst>`;
  const wb = `${H}<workbook xmlns="${NS}" xmlns:r="${R}"><sheets><sheet name="Documentos" sheetId="1" r:id="rId1"/><sheet name="Resumen" sheetId="2" r:id="rId2"/></sheets><definedNames>
<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Documentos!$A$4:$L$${fin}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">Documentos!$4:$4</definedName></definedNames></workbook>`;
  const rel = (id: string, tipo: string, t: string) => `<Relationship Id="${id}" Type="${R}/${tipo}" Target="${t}"/>`;
  const PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const archivos: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${logo ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}</Types>`),
    '_rels/.rels': strToU8(`${H}<Relationships xmlns="${PR}">${rel('rId1', 'officeDocument', 'xl/workbook.xml')}</Relationships>`),
    'xl/workbook.xml': strToU8(wb), 'xl/styles.xml': strToU8(ESTILOS), 'xl/sharedStrings.xml': strToU8(sst),
    'xl/_rels/workbook.xml.rels': strToU8(`${H}<Relationships xmlns="${PR}">${rel('rId1', 'worksheet', 'worksheets/sheet1.xml')}${rel('rId2', 'worksheet', 'worksheets/sheet2.xml')}${rel('rId3', 'sharedStrings', 'sharedStrings.xml')}${rel('rId4', 'styles', 'styles.xml')}</Relationships>`),
    'xl/worksheets/sheet1.xml': strToU8(sh1), 'xl/worksheets/sheet2.xml': strToU8(sh2),
  };
  if (logo) {
    const emu = (px: number) => px * 9525;
    archivos['xl/worksheets/_rels/sheet1.xml.rels'] = strToU8(`${H}<Relationships xmlns="${PR}">${rel('rId1', 'drawing', '../drawings/drawing1.xml')}</Relationships>`);
    archivos['xl/drawings/_rels/drawing1.xml.rels'] = strToU8(`${H}<Relationships xmlns="${PR}">${rel('rId1', 'image', `../media/logo.${logo.ext}`)}</Relationships>`);
    archivos[`xl/media/logo.${logo.ext}`] = logo.bytes;
    archivos['xl/drawings/drawing1.xml'] = strToU8(`${H}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${R}"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${emu(logo.w)}" cy="${emu(logo.h)}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`);
  }
  guardar(new Blob([zipSync(archivos, { level: 6 }) as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `documentos_legales_${sello()}.xlsx`);
}
