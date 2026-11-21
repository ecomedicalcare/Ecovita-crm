/**
 * Excel mínimo (OOXML) armado en el navegador, sin librerías: una hoja con título, subtítulo, encabezado fijo con color,
 * autofiltro, anchos de columna y pie de impresión con «Página X de Y». Lo usa el Reporte de salud (M9); se comprime
 * con fflate (ya está en la web).
 */
export type CeldaX = string | number | null;
export interface HojaX { nombre: string; titulo: string; sub: string; cabecera: string[]; filas: CeldaX[][]; anchos: number[] }

const X = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letra = (i: number) => {
  let s = '';
  let n = i + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};
const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
const OX = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

const BORDE = '<left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom>';
const ESTILOS = [
  `${H}<styleSheet xmlns="${NS}">`,
  '<fonts count="4"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF0F172A"/><name val="Calibri"/></font>',
  '<font><sz val="9"/><color rgb="FF64748B"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>',
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>',
  '<fill><patternFill patternType="solid"><fgColor rgb="FF0E7490"/></patternFill></fill></fills>',
  `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${BORDE}<diagonal/></border></borders>`,
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5">',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
  '<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
].join('');

export async function libroXlsx(h: HojaX): Promise<Blob> {
  const { zipSync, strToU8 } = await import('fflate');
  const strings: string[] = [];
  const idx = new Map<string, number>();
  const S = (t: string) => {
    if (!idx.has(t)) { idx.set(t, strings.length); strings.push(t); }
    return idx.get(t)!;
  };
  const fila = (r: number, cs: CeldaX[], st: number, alto?: number) => {
    const celdas = cs.map((v, i) => {
      const ref = `${letra(i)}${r}`;
      if (v === null || v === '') return `<c r="${ref}" s="${st}"/>`;
      if (typeof v === 'number') return `<c r="${ref}" s="${st}"><v>${v}</v></c>`;
      return `<c r="${ref}" s="${st}" t="s"><v>${S(v)}</v></c>`;
    }).join('');
    return `<row r="${r}"${alto ? ` ht="${alto}" customHeight="1"` : ''}>${celdas}</row>`;
  };
  const n = h.cabecera.length;
  const fin = Math.max(4, 3 + h.filas.length);
  const ultima = letra(n - 1);
  const datos = [fila(1, [h.titulo], 1, 24), fila(2, [h.sub], 2, 16), fila(3, h.cabecera, 3, 30), ...h.filas.map((f, i) => fila(4 + i, f, 4))].join('');
  const cols = `<cols>${h.anchos.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`;
  const vista = '<sheetViews><sheetView workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
  const pagina = '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>';
  const pie = `<headerFooter><oddFooter>&amp;L${X(h.titulo)}&amp;RPágina &amp;P de &amp;N</oddFooter></headerFooter>`;
  const hoja = `${H}<worksheet xmlns="${NS}">${vista}${cols}<sheetData>${datos}</sheetData><autoFilter ref="A3:${ultima}${fin}"/>${pagina}${pie}</worksheet>`;
  const nom = X(h.nombre.slice(0, 31));
  const libro = `${H}<workbook xmlns="${NS}" xmlns:r="${R}"><sheets><sheet name="${nom}" sheetId="1" r:id="rId1"/></sheets><definedNames>`
    + `<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${nom}'!$A$3:$${ultima}$${fin}</definedName>`
    + `<definedName name="_xlnm.Print_Titles" localSheetId="0">'${nom}'!$3:$3</definedName></definedNames></workbook>`;
  const tipos = `${H}<Types xmlns="${CT}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + `<Override PartName="/xl/workbook.xml" ContentType="${OX}.sheet.main+xml"/>`
    + `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${OX}.worksheet+xml"/>`
    + `<Override PartName="/xl/sharedStrings.xml" ContentType="${OX}.sharedStrings+xml"/>`
    + `<Override PartName="/xl/styles.xml" ContentType="${OX}.styles+xml"/></Types>`;
  const rel = (id: string, tipo: string, t: string) => `<Relationship Id="${id}" Type="${R}/${tipo}" Target="${t}"/>`;
  const sst = `${H}<sst xmlns="${NS}" count="${strings.length}" uniqueCount="${strings.length}">${strings.map((t) => `<si><t xml:space="preserve">${X(t)}</t></si>`).join('')}</sst>`;
  const archivos: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(tipos),
    '_rels/.rels': strToU8(`${H}<Relationships xmlns="${PR}">${rel('rId1', 'officeDocument', 'xl/workbook.xml')}</Relationships>`),
    'xl/workbook.xml': strToU8(libro),
    'xl/_rels/workbook.xml.rels': strToU8(`${H}<Relationships xmlns="${PR}">${rel('rId1', 'worksheet', 'worksheets/sheet1.xml')}${rel('rId2', 'sharedStrings', 'sharedStrings.xml')}${rel('rId3', 'styles', 'styles.xml')}</Relationships>`),
    'xl/worksheets/sheet1.xml': strToU8(hoja),
    'xl/styles.xml': strToU8(ESTILOS),
    'xl/sharedStrings.xml': strToU8(sst),
  };
  return new Blob([zipSync(archivos, { level: 6 }) as Uint8Array<ArrayBuffer>], { type: `${OX}.sheet` });
}
