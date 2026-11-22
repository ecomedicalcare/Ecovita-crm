import { EstilosX, col, type HojaX, type ValorX } from './xlsx-hoja';

/**
 * Arma el .xlsx con una o varias `HojaX` (xlsx-hoja.ts): textos compartidos, estilos, logo (dibujo anclado en A1), panel
 * inmovilizado, autofiltro, títulos y pie de impresión, horizontal o vertical ajustado al ancho. Se comprime con fflate.
 */
const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
const OX = 'application/vnd.openxmlformats-officedocument';
const XDR = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const X = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rel = (id: string, tipo: string, t: string) => `<Relationship Id="${id}" Type="${R}/${tipo}" Target="${t}"/>`;
const rels = (xs: string[]) => `${H}<Relationships xmlns="${PR}">${xs.join('')}</Relationships>`;
/** Fecha YYYY-MM-DD → número de serie de Excel. */
const serie = (f: string) => { const [y, m, d] = f.slice(0, 10).split('-').map(Number); return (Date.UTC(y!, m! - 1, d!) - Date.UTC(1899, 11, 30)) / 86_400_000; };

function hojaXml(h: HojaX, est: EstilosX, S: (t: string) => number, conDibujo: boolean): string {
  const celda = (r: number, c: number, v: ValorX, s: number) => {
    const ref = `${col(c)}${r}`, st = s ? ` s="${s}"` : '';
    if (v === null || v === undefined || v === '') return `<c r="${ref}"${st}/>`;
    if (typeof v === 'number') return Number.isFinite(v) ? `<c r="${ref}"${st}><v>${v}</v></c>` : `<c r="${ref}"${st}/>`;
    if (typeof v === 'string') return `<c r="${ref}"${st} t="s"><v>${S(v)}</v></c>`;
    if ('f' in v) return `<c r="${ref}"${st}><f>${X(v.f)}</f>${v.v !== undefined ? `<v>${v.v}</v>` : ''}</c>`;
    return v.fecha ? `<c r="${ref}"${st}><v>${serie(v.fecha)}</v></c>` : `<c r="${ref}"${st}/>`;
  };
  const filas = [...new Set([...h.celdas.keys(), ...h.altos.keys()])].sort((a, b) => a - b).map((r) => {
    const cs = [...(h.celdas.get(r) ?? new Map()).entries()].sort((a, b) => a[0] - b[0]).map(([c, x]) => celda(r, c, x.v, est.xf(x.s))).join('');
    const al = h.altos.get(r);
    return `<row r="${r}"${al ? ` ht="${al}" customHeight="1"` : ''}>${cs}</row>`;
  }).join('');
  const [fr, fc] = h.congelada ?? [0, 0];
  const pane = fr || fc ? `<pane${fc ? ` xSplit="${fc}"` : ''}${fr ? ` ySplit="${fr}"` : ''} topLeftCell="${col(fc + 1)}${fr + 1}" activePane="${fr && fc ? 'bottomRight' : fr ? 'bottomLeft' : 'topRight'}" state="frozen"/>` : '';
  const cols = h.anchos.length ? `<cols>${h.anchos.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
  const pie = h.pieTexto ? `<headerFooter><oddFooter>&amp;L&amp;8${X(h.pieTexto)}&amp;R&amp;8Página &amp;P de &amp;N</oddFooter></headerFooter>` : '';
  return `${H}<worksheet xmlns="${NS}" xmlns:r="${R}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`
    + `<sheetViews><sheetView showGridLines="0" workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols}`
    + `<sheetData>${filas}</sheetData>${h.filtro ? `<autoFilter ref="${h.filtro}"/>` : ''}`
    + `${h.uniones.length ? `<mergeCells count="${h.uniones.length}">${h.uniones.map((u) => `<mergeCell ref="${u}"/>`).join('')}</mergeCells>` : ''}`
    + '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/>'
    + `<pageSetup orientation="${h.horizontal ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>${pie}${conDibujo ? '<drawing r:id="rId1"/>' : ''}</worksheet>`;
}

function dibujoXml(w: number, h: number): string {
  const emu = (px: number) => Math.round(px * 9525);
  return `${H}<xdr:wsDr xmlns:xdr="${XDR}" xmlns:a="${A}"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${emu(4)}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${emu(4)}</xdr:rowOff></xdr:from>`
    + `<xdr:ext cx="${emu(w)}" cy="${emu(h)}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>`
    + `<xdr:blipFill><a:blip xmlns:r="${R}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>`
    + `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;
}

export async function libroX(hojas: HojaX[], autor = ''): Promise<Blob> {
  const { zipSync, strToU8 } = await import('fflate');
  const strings: string[] = [], idx = new Map<string, number>();
  const S = (t: string) => { if (!idx.has(t)) { idx.set(t, strings.length); strings.push(t); } return idx.get(t)!; };
  const est = new EstilosX(), z: Record<string, Uint8Array> = {};
  const tipos: string[] = [], nombres: string[] = [];
  let dib = 0;
  hojas.forEach((h, i) => {
    const n = i + 1, nom = X(h.nombre.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
    z[`xl/worksheets/sheet${n}.xml`] = strToU8(hojaXml(h, est, S, !!h.logo));
    tipos.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${OX}.spreadsheetml.worksheet+xml"/>`);
    if (h.logo) {
      dib++;
      z[`xl/worksheets/_rels/sheet${n}.xml.rels`] = strToU8(rels([rel('rId1', 'drawing', `../drawings/drawing${dib}.xml`)]));
      z[`xl/drawings/drawing${dib}.xml`] = strToU8(dibujoXml(h.logo.w, h.logo.h));
      z[`xl/drawings/_rels/drawing${dib}.xml.rels`] = strToU8(rels([rel('rId1', 'image', `../media/logo${dib}.png`)]));
      z[`xl/media/logo${dib}.png`] = h.logo.png;
      tipos.push(`<Override PartName="/xl/drawings/drawing${dib}.xml" ContentType="${OX}.drawing+xml"/>`);
    }
    if (h.filtro) nombres.push(`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${nom}'!${h.filtro.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>`);
    if (h.titulos) nombres.push(`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${nom}'!$${h.titulos[0]}:$${h.titulos[1]}</definedName>`);
  });
  const hojasXml = hojas.map((h, i) => `<sheet name="${X(h.nombre.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');
  z['xl/workbook.xml'] = strToU8(`${H}<workbook xmlns="${NS}" xmlns:r="${R}"><sheets>${hojasXml}</sheets>${nombres.length ? `<definedNames>${nombres.join('')}</definedNames>` : ''}</workbook>`);
  const nH = hojas.length;
  z['xl/_rels/workbook.xml.rels'] = strToU8(rels([...hojas.map((_, i) => rel(`rId${i + 1}`, 'worksheet', `worksheets/sheet${i + 1}.xml`)),
    rel(`rId${nH + 1}`, 'styles', 'styles.xml'), rel(`rId${nH + 2}`, 'sharedStrings', 'sharedStrings.xml')]));
  z['xl/styles.xml'] = strToU8(`${H}<styleSheet xmlns="${NS}">${est.xml()}</styleSheet>`);
  z['xl/sharedStrings.xml'] = strToU8(`${H}<sst xmlns="${NS}" count="${strings.length}" uniqueCount="${strings.length}">${strings.map((t) => `<si><t xml:space="preserve">${X(t)}</t></si>`).join('')}</sst>`);
  z['docProps/core.xml'] = strToU8(`${H}<cp:coreProperties xmlns:cp="${PR.replace('relationships', 'metadata/core-properties')}" xmlns:dc="http://purl.org/dc/elements/1.1/">`
    + `<dc:title>${X(hojas[0]?.nombre ?? '')}</dc:title><dc:creator>${X(autor)}</dc:creator></cp:coreProperties>`);
  z['_rels/.rels'] = strToU8(rels([rel('rId1', 'officeDocument', 'xl/workbook.xml'),
    `<Relationship Id="rId2" Type="${PR.replace('relationships', 'relationships/metadata/core-properties')}" Target="docProps/core.xml"/>`]));
  z['[Content_Types].xml'] = strToU8(`${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
    + `<Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="${OX}.spreadsheetml.sheet.main+xml"/>${tipos.join('')}`
    + `<Override PartName="/xl/styles.xml" ContentType="${OX}.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${OX}.spreadsheetml.sharedStrings+xml"/>`
    + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
  return new Blob([zipSync(z) as BlobPart], { type: `${OX}.spreadsheetml.sheet` });
}
