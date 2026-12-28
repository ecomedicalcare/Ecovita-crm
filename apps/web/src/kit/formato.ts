/**
 * Formato de números, dinero y fechas: igual que crm-kit.js (CK.nf, money, fecha, fechaHora, corta, hace…).
 * Locale es-DO, como el CRM PHP.
 */
/**
 * ¿Sin movimiento? «Reducir movimiento» del sistema o Movimiento apagado en Personalizar (<html data-motion="off">).
 * Es una función (MOT-006, HOM-004): antes era una constante que se leía una vez y no veía Personalizar.
 */
export const sinMovimiento = () =>
  typeof window !== 'undefined' &&
  (!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off');

/** «1 estudio», «3 estudios»: sin «(s)» (TXT-012). Con `varios` para plurales irregulares. */
export const plural = (n: number, uno: string, varios = `${uno}s`) => `${nf(n)} ${n === 1 ? uno : varios}`;

/**
 * Un Intl.NumberFormat por cantidad de decimales, guardado: `toLocaleString` con opciones arma uno nuevo en cada
 * llamada, y las gráficas del panel formatean cientos de cifras al redibujarse (28-dic-2026). Mismo texto que antes.
 */
const formatos = new Map<number, Intl.NumberFormat>();
const formatoNum = (dec?: number) => {
  const k = dec ?? -1;
  let f = formatos.get(k);
  if (!f) formatos.set(k, (f = new Intl.NumberFormat('es-DO', dec == null ? { maximumFractionDigits: 2 } : { minimumFractionDigits: dec, maximumFractionDigits: dec })));
  return f;
};

export const nf = (n: number | string | null | undefined, dec?: number) => formatoNum(dec).format(Number(n || 0));

/** Dinero sin centavos para indicadores y resúmenes del panel: «RD$ 1,235». */
export const moneyCorto = (n: number | string | null | undefined) => 'RD$ ' + nf(Math.round(Number(n || 0)), 0);
/** Hora corta en es-DO para ejes: «7 a. m.», «1 p. m.». */
export const horaCorta = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;

export const money = (n: number | string | null | undefined) =>
  n == null || n === ''
    ? '—'
    : 'RD$ ' + formatoNum(2).format(Number(n));

/** 'AAAA-MM-DD' o 'AAAA-MM-DD HH:MM:SS' → Date (hora local), o null. */
export function parseDT(s: string | null | undefined): Date | null {
  if (!s) return null;
  const t = String(s);
  const d = new Date(t.length === 10 ? `${t}T00:00:00` : t.replace(' ', 'T'));
  return isNaN(d.getTime()) ? null : d;
}

export const fecha = (s: string | null | undefined) => {
  const d = parseDT(s);
  return d ? d.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
};

export const fechaHora = (s: string | null | undefined) => {
  const d = parseDT(s);
  return d
    ? d.toLocaleString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';
};

export const corta = (s: string | null | undefined) => {
  const d = parseDT(s);
  return d ? d.toLocaleDateString('es-DO', { day: 'numeric', month: 'short' }).replace('.', '') : '—';
};

/** «ahora mismo», «hace 5 min», «hoy», «ayer», «mañana», «en 3 días», «hace 2 meses»… */
export function hace(s: string | null | undefined): string {
  const d = parseDT(s);
  if (!d) return '';
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const dia = new Date(d);
  dia.setHours(0, 0, 0, 0);
  const dd = Math.round((hoy.getTime() - dia.getTime()) / 864e5);
  if (dd === 0) {
    const seg = (Date.now() - d.getTime()) / 1000;
    if (String(s).length > 10 && seg >= 0 && seg < 3600) return seg < 90 ? 'ahora mismo' : `hace ${Math.floor(seg / 60)} min`;
    return 'hoy';
  }
  if (dd === 1) return 'ayer';
  if (dd === -1) return 'mañana';
  if (dd < 0) return `en ${-dd} días`;
  if (dd < 30) return `hace ${dd} días`;
  if (dd < 365) {
    const m = Math.round(dd / 30);
    return `hace ${m}${m === 1 ? ' mes' : ' meses'}`;
  }
  const a = Math.round(dd / 365);
  return `hace ${a}${a === 1 ? ' año' : ' años'}`;
}

export const iniciales = (s: string | null | undefined) =>
  String(s || '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x.charAt(0).toUpperCase())
    .join('') || '·';

/** Color de los ejes de Chart.js según el tema: token --graf-eje (estilos/tokens-graficas.css, ui-5). */
export const chartTxt = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--graf-eje').trim() ||
  (document.documentElement.getAttribute('data-theme') === 'dark' ? '#94a3b8' : '#64748b');

/** Días que faltan hasta una fecha 'AAAA-MM-DD' o con hora (admin.js › diasHasta). Negativo si ya pasó. */
export function diasHasta(fecha: string) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const f = new Date(`${fecha.slice(0, 10)}T00:00:00`);
  return Math.ceil((f.getTime() - hoy.getTime()) / 86400000);
}

/** Fecha larga con hora en es-ES, como admin.js › formatearFecha («10 de noviembre de 2026, 09:30»). */
export const formatearFecha = (fecha: string | Date) =>
  new Date(fecha).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Nombres guardados TODO EN MAYÚSCULAS se ven enormes junto a los demás: «HEYVI ELIZABETH FELIZ» → «Heyvi Elizabeth Feliz».
 *  Solo toca los que vienen enteros en mayúsculas; «Dorka De la Rosa» queda tal cual. No cambia lo guardado. */
const MENORES = new Set(['de', 'del', 'la', 'las', 'los', 'y']);
export function nombreLegible(s: string | null | undefined): string {
  const t = (s ?? '').trim().replace(/\s+/g, ' ');
  if (!/\p{Lu}{2}/u.test(t) || t !== t.toUpperCase()) return t;
  return t.toLowerCase().split(' ')
    .map((w, i) => (i > 0 && MENORES.has(w) ? w : w.replace(/(^|[-'])(\p{L})/gu, (_, a: string, l: string) => a + l.toUpperCase())))
    .join(' ');
}
