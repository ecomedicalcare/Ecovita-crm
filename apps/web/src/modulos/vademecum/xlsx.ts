/**
 * Excel del Vademécum en el navegador (vademecum-export.php y la lectura de vademecum-import.php): el mismo .xlsx mínimo
 * del CRM (título, nota, encabezados verdes, filas cebra, filtro y paneles fijos) y la lectura de .xlsx/.csv a filas.
 */
const COLS: [string, string, number, string][] = [
  ['nombre_comercial *', 'nombre_comercial', 26, '(obligatorio) Nombre de venta'], ['principio_activo *', 'principio_activo', 28, '(recomendado) Genérico / DCI'],
  ['concentracion', 'concentracion', 14, 'Ej.: 500mg, 5mg/5ml'], ['forma_farmaceutica', 'forma_farmaceutica', 18, 'Tableta, Cápsula, Jarabe…'],
  ['laboratorio', 'laboratorio', 18, 'Fabricante'], ['categoria', 'categoria', 22, 'Antibiótico, AINE…'], ['dosis_usual', 'dosis_usual', 30, 'Texto libre de referencia'],
  ['via_usual', 'via_usual', 14, 'oral, intramuscular…'], ['frecuencia_usual', 'frecuencia_usual', 18, 'cada 8 horas'], ['duracion_usual', 'duracion_usual', 14, '7 días'],
  ['indicaciones', 'indicaciones', 40, 'Para qué se usa'], ['contraindicaciones', 'contraindicaciones', 40, 'Cuándo no usarlo'], ['reacciones_adversas', 'reacciones_adversas', 34, 'Efectos adversos'],
  ['requiere_receta', 'requiere_receta', 14, 'SI / NO'], ['es_controlado', 'es_controlado', 14, 'SI / NO'],
];
const EJEMPLO = [
  { nombre_comercial: 'Amoxil', principio_activo: 'Amoxicilina', concentracion: '500mg', forma_farmaceutica: 'Cápsula', laboratorio: 'GSK', categoria: 'Antibiótico', dosis_usual: '1 cápsula cada 8 horas por 7 días',
    via_usual: 'oral', frecuencia_usual: 'cada 8 horas', duracion_usual: '7 días', indicaciones: 'Infecciones bacterianas susceptibles', contraindicaciones: 'Alergia a penicilinas', reacciones_adversas: 'Diarrea, rash', requiere_receta: 1, es_controlado: 0 },
  { nombre_comercial: 'Tylenol', principio_activo: 'Acetaminofén', concentracion: '500mg', forma_farmaceutica: 'Tableta', laboratorio: 'J&J', categoria: 'Analgésico', dosis_usual: '1-2 tabletas cada 6-8 horas',
    via_usual: 'oral', frecuencia_usual: 'cada 8 horas', duracion_usual: '5 días', indicaciones: 'Dolor y fiebre', contraindicaciones: 'Insuficiencia hepática', reacciones_adversas: '', requiere_receta: 0, es_controlado: 0 },
];
const X = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const letra = (i: number) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const STYLES = `${H}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF065F46"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF4A5568"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><i/><sz val="9"/><color rgb="FF64748B"/><name val="Calibri"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF059669"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD1D5DB"/></left><right style="thin"><color rgb="FFD1D5DB"/></right><top style="thin"><color rgb="FFD1D5DB"/></top><bottom style="thin"><color rgb="FFD1D5DB"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Arma el .xlsx (exportación de activos o completa, o la plantilla de importación con dos ejemplos). */
export async function excelVad(rows: Record<string, unknown>[] | null, inactivos: boolean, centro: string): Promise<{ blob: Blob; nombre: string }> {
  const { zipSync, strToU8 } = await import('fflate');
  const plantilla = rows === null, filas = rows ?? EJEMPLO;
  const cols = inactivos ? [...COLS, ['activo', 'activo', 10, 'SI / NO'] as [string, string, number, string]] : COLS;
  const strings: string[] = [], idx = new Map<string, number>();
  const S = (s: string) => { if (!idx.has(s)) { idx.set(s, strings.length); strings.push(s); } return idx.get(s)!; };
  const ult = letra(cols.length - 1), d = new Date(), dos = (n: number) => String(n).padStart(2, '0');
  const C = centro.toUpperCase();
  const titulo = plantilla ? `PLANTILLA DE IMPORTACIÓN — VADEMÉCUM ${C}` : `VADEMÉCUM ${C} — ${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
  const nota = plantilla ? 'Llena una fila por medicamento desde la fila 5. Las columnas con * son las principales. No cambies los nombres de la fila 3.'
    : `Exportación ${inactivos ? 'completa (incluye desactivados)' : 'de medicamentos activos'} · ${filas.length} registro(s) · Ecognia`;
  let sh = `${H}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${plantilla ? 4 : 3}" topLeftCell="A${plantilla ? 5 : 4}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>`;
  cols.forEach((c, i) => { sh += `<col min="${i + 1}" max="${i + 1}" width="${c[2]}" customWidth="1"/>`; });
  sh += `</cols><sheetData><row r="1" ht="30" customHeight="1"><c r="A1" t="s" s="1"><v>${S(titulo)}</v></c></row><row r="2" ht="22" customHeight="1"><c r="A2" t="s" s="2"><v>${S(nota)}</v></c></row><row r="3" ht="28" customHeight="1">`;
  cols.forEach((c, i) => { sh += `<c r="${letra(i)}3" t="s" s="3"><v>${S(c[0])}</v></c>`; });
  sh += '</row>';
  let r0 = 4;
  if (plantilla) { sh += '<row r="4" ht="20" customHeight="1">'; cols.forEach((c, i) => { sh += `<c r="${letra(i)}4" t="s" s="6"><v>${S(c[3])}</v></c>`; }); sh += '</row>'; r0 = 5; }
  filas.forEach((row, k) => {
    const n = r0 + k, st = k % 2 ? '5' : '4';
    sh += `<row r="${n}">`;
    cols.forEach((c, i) => { let v = row[c[1]]; if (['requiere_receta', 'es_controlado', 'activo'].includes(c[1])) v = v === true || Number(v) === 1 ? 'SI' : 'NO'; sh += `<c r="${letra(i)}${n}" t="s" s="${st}"><v>${S(String(v ?? ''))}</v></c>`; });
    sh += '</row>';
  });
  const fin = Math.max(3, r0 - 1 + filas.length);
  sh += `</sheetData><mergeCells count="2"><mergeCell ref="A1:${ult}1"/><mergeCell ref="A2:${ult}2"/></mergeCells>${plantilla ? '' : `<autoFilter ref="A3:${ult}${fin}"/>`}</worksheet>`;
  const ss = `${H}<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${strings.length}" uniqueCount="${strings.length}">${strings.map((s) => `<si><t xml:space="preserve">${X(s)}</t></si>`).join('')}</sst>`;
  const wb = `${H}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Medicamentos" sheetId="1" r:id="rId1"/></sheets>${plantilla ? '' : `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Medicamentos!$A$3:$${ult}$${fin}</definedName></definedNames>`}</workbook>`;
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const zip = zipSync({
    '[Content_Types].xml': strToU8(`${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
    '_rels/.rels': strToU8(`${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(wb),
    'xl/_rels/workbook.xml.rels': strToU8(`${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId3" Type="${R}/styles" Target="styles.xml"/></Relationships>`),
    'xl/worksheets/sheet1.xml': strToU8(sh), 'xl/sharedStrings.xml': strToU8(ss), 'xl/styles.xml': strToU8(STYLES),
  });
  const hoy = `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  return { blob: new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nombre: plantilla ? 'vademecum_plantilla.xlsx' : `vademecum_${hoy}.xlsx` };
}

/** Filas (texto) de la primera hoja de un .xlsx o de un .csv (BOM, «;» o «,», y Windows-1252 si no viene en UTF-8). */
export async function leerArchivo(f: File): Promise<string[][]> {
  const buf = new Uint8Array(await f.arrayBuffer());
  if (/\.csv$/i.test(f.name)) {
    let t = new TextDecoder('utf-8', { fatal: false }).decode(buf);
    if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);
    t = t.replace(/^﻿/, '');
    const sep = (t.split('\n')[0]!.match(/;/g)?.length ?? 0) > (t.split('\n')[0]!.match(/,/g)?.length ?? 0) ? ';' : ',';
    return csv(t, sep);
  }
  const { unzipSync, strFromU8 } = await import('fflate');
  const z = unzipSync(buf);
  const xml = (n: string) => (z[n] ? new DOMParser().parseFromString(strFromU8(z[n]!), 'application/xml') : null);
  const ss = [...(xml('xl/sharedStrings.xml')?.getElementsByTagName('si') ?? [])].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent ?? '').join(''));
  let hoja = 'xl/worksheets/sheet1.xml';
  const wb = xml('xl/workbook.xml'), rels = xml('xl/_rels/workbook.xml.rels');
  const rid = wb?.getElementsByTagName('sheet')[0]?.getAttribute('r:id');
  const tgt = rid && [...(rels?.getElementsByTagName('Relationship') ?? [])].find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target');
  if (tgt) hoja = `xl/${tgt.replace(/^\/?xl\//, '').replace(/^\//, '')}`;
  const sh = xml(hoja);
  if (!sh) throw new Error('No se pudo leer el archivo XLSX. Verifica que no esté protegido con contraseña ni dañado.');
  return [...sh.getElementsByTagName('row')].map((row) => {
    const out: string[] = [];
    for (const c of row.getElementsByTagName('c')) {
      const ref = c.getAttribute('r') ?? '', col = [...ref.replace(/\d+/g, '')].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      out[col] = t === 's' ? ss[Number(v)] ?? '' : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map((x) => x.textContent).join('') : v;
    }
    return Array.from(out, (x) => x ?? '');
  });
}

function csv(t: string, sep: string): string[][] {
  const filas: string[][] = []; let f: string[] = [], v = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (q) { if (ch === '"' && t[i + 1] === '"') { v += '"'; i++; } else if (ch === '"') q = false; else v += ch; continue; }
    if (ch === '"') q = true; else if (ch === sep) { f.push(v); v = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; f.push(v); filas.push(f); f = []; v = ''; } else v += ch;
  }
  if (v || f.length) { f.push(v); filas.push(f); }
  return filas;
}
