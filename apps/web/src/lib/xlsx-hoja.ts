/**
 * Hoja de un Excel con formato (OOXML a mano, sin librerías): celdas con estilo, celdas combinadas, alturas, fórmulas, fechas
 * reales, panel inmovilizado, autofiltro, títulos de impresión, pie con «Página X de Y» y un logo. La arma `xlsx-libro.ts`.
 * Es la pieza que replica los Excel del CRM (IvXlsx de includes/inventario_xlsx.php): membrete, tarjetas y totales.
 */
export interface EstiloX {
  b?: boolean; i?: boolean; sz?: number; color?: string; bg?: string; h?: 'left' | 'center' | 'right'; v?: 'top' | 'center' | 'bottom';
  wrap?: boolean; fmt?: string; borde?: true | 'abajo' | 'arriba'; bordeColor?: string; bordeEstilo?: 'thin' | 'medium';
}
/** Texto, número, vacío, fórmula (con su valor calculado) o fecha `YYYY-MM-DD`. */
export type ValorX = string | number | null | undefined | { f: string; v?: number } | { fecha: string | null };
export interface CeldaH { v: ValorX; s?: EstiloX }
export interface LogoX { png: Uint8Array; w: number; h: number }

export const col = (i: number) => {
  let s = '', n = i;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};

export class HojaX {
  readonly celdas = new Map<number, Map<number, CeldaH>>();
  readonly altos = new Map<number, number>();
  anchos: number[] = [];
  uniones: string[] = [];
  congelada: [number, number] | null = null;
  filtro = '';
  titulos: [number, number] | null = null;
  pieTexto = '';
  horizontal = true;
  logo: LogoX | null = null;
  constructor(readonly nombre: string) {}

  celda(r: number, c: number, v: ValorX, s?: EstiloX) {
    if (!this.celdas.has(r)) this.celdas.set(r, new Map());
    this.celdas.get(r)!.set(c, { v, s });
    return this;
  }
  fila(r: number, vs: ValorX[], ss: (EstiloX | undefined)[]) { vs.forEach((v, i) => this.celda(r, i + 1, v, ss[i])); return this; }
  alto(r: number, h: number) { this.altos.set(r, h); return this; }
  /** Combina r1c1:r2c2; con estilo, lo pone en todas las celdas del rango (así se ven el fondo y los bordes). */
  unir(r1: number, c1: number, r2: number, c2: number, s?: EstiloX) {
    this.uniones.push(`${col(c1)}${r1}:${col(c2)}${r2}`);
    if (s) for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
      const ya = this.celdas.get(r)?.get(c);
      this.celda(r, c, ya?.v ?? null, ya?.s ?? s);
    }
    return this;
  }
  inmovilizar(filas: number, cols: number) { this.congelada = [filas, cols]; return this; }
  autofiltro(ref: string) { this.filtro = ref; return this; }
  titulosImpresion(r1: number, r2: number) { this.titulos = [r1, r2]; return this; }
  pie(t: string) { this.pieTexto = t; return this; }
  vertical() { this.horizontal = false; return this; }
}

/** Registro de estilos: fuentes, rellenos, bordes y formatos sin repetir; devuelve el índice del xf. */
export class EstilosX {
  private fuentes = ['<font><sz val="10"/><name val="Calibri"/></font>'];
  private rellenos = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  private bordes = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
  private formatos: string[] = [];
  private xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  private claves = new Map<string, number>();

  private idx(lista: string[], x: string) { const i = lista.indexOf(x); if (i >= 0) return i; lista.push(x); return lista.length - 1; }
  private rgb = (c: string) => `FF${c.replace('#', '').toUpperCase()}`;

  xf(s?: EstiloX): number {
    if (!s) return 0;
    const k = JSON.stringify(s);
    if (this.claves.has(k)) return this.claves.get(k)!;
    const f = `<font>${s.b ? '<b/>' : ''}${s.i ? '<i/>' : ''}<sz val="${s.sz ?? 10}"/>${s.color ? `<color rgb="${this.rgb(s.color)}"/>` : ''}<name val="Calibri"/></font>`;
    const fill = s.bg ? this.idx(this.rellenos, `<fill><patternFill patternType="solid"><fgColor rgb="${this.rgb(s.bg)}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    let borde = 0;
    if (s.borde) {
      const l = `style="${s.bordeEstilo ?? 'thin'}"><color rgb="${this.rgb(s.bordeColor ?? '#CBD5E1')}"/>`;
      const lado = (n: string, si: boolean) => (si ? `<${n} ${l}</${n}>` : `<${n}/>`);
      const t = s.borde === true, ab = s.borde === 'abajo', ar = s.borde === 'arriba';
      borde = this.idx(this.bordes, `<border>${lado('left', t)}${lado('right', t)}${lado('top', t || ar)}${lado('bottom', t || ab)}<diagonal/></border>`);
    }
    let fmt = 0;
    if (s.fmt) fmt = 164 + this.idx(this.formatos, s.fmt);
    const al = s.h || s.v || s.wrap ? `<alignment${s.h ? ` horizontal="${s.h}"` : ''}${s.v ? ` vertical="${s.v}"` : ''}${s.wrap ? ' wrapText="1"' : ''}/>` : '';
    const xf = `<xf numFmtId="${fmt}" fontId="${this.idx(this.fuentes, f)}" fillId="${fill}" borderId="${borde}" xfId="0" applyFont="1"${fill ? ' applyFill="1"' : ''}`
      + `${borde ? ' applyBorder="1"' : ''}${fmt ? ' applyNumberFormat="1"' : ''}${al ? ` applyAlignment="1">${al}</xf>` : '/>'}`;
    const i = this.idx(this.xfs, xf);
    this.claves.set(k, i);
    return i;
  }

  xml(): string {
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const nf = this.formatos.length ? `<numFmts count="${this.formatos.length}">${this.formatos.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`).join('')}</numFmts>` : '';
    return `${nf}<fonts count="${this.fuentes.length}">${this.fuentes.join('')}</fonts><fills count="${this.rellenos.length}">${this.rellenos.join('')}</fills>`
      + `<borders count="${this.bordes.length}">${this.bordes.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
      + `<cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>`;
  }
}

/** Una imagen cualquiera (data URI o URL) pasada a PNG dentro de una caja de w×h píxeles; null si no se puede leer. */
export async function logoPng(src: string | null | undefined, maxW: number, maxH: number): Promise<LogoX | null> {
  if (!src) return null;
  try {
    const bmp = await createImageBitmap(await (await fetch(src)).blob());
    const k = Math.min(maxW / bmp.width, maxH / bmp.height, 1), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const cv = document.createElement('canvas');
    cv.width = w * 2; cv.height = h * 2;
    cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
    const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/png'));
    return blob ? { png: new Uint8Array(await blob.arrayBuffer()), w, h } : null;
  } catch { return null; }
}
