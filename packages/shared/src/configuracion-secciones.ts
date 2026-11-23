/**
 * Ajustes «sencillos» de las secciones de Configuraciones (clave/valor de configuracion_clinica), descritos una vez:
 * tipo, límites y valor por defecto, iguales a los de configuracion-actions.php. La API valida con esto y la pantalla
 * arma su borrador. Las reglas especiales (formato del expediente, listas, frases) van aparte en la API.
 */
export type CampoCfg =
  | { t: 'bool'; d: boolean }
  | { t: 'int'; d: number; min: number; max: number; ops?: readonly number[] }
  | { t: 'txt'; d: string; max: number; ops?: readonly string[]; /** vacío vuelve al valor por defecto */ vacioDef?: boolean }
  | { t: 'json'; d: unknown };

export const CERT_FMT = '{PREFIJO}-{YYYY}-{NNNNNN}';
export const CERT_LEGAL = 'El presente certificado ha sido expedido de acuerdo con las disposiciones legales vigentes en la República Dominicana y es válido únicamente para los fines indicados.';
const b = (d: boolean): CampoCfg => ({ t: 'bool', d });
const n = (d: number, min: number, max: number, ops?: readonly number[]): CampoCfg => ({ t: 'int', d, min, max, ops });
const x = (d: string, max: number, ops?: readonly string[], vacioDef = false): CampoCfg => ({ t: 'txt', d, max, ops, vacioDef });

export const ESQUEMAS_CFG = {
  hc: {
    hc_expediente_formato: x('HC-{YYYY}-{NNNNN}', 40, undefined, true), hc_numero_inicio: n(1, 1, 99_999_999), hc_retencion_anos: n(10, 5, 50),
    hc_autosave_seg: n(45, 15, 300, [15, 30, 45, 60, 90, 120, 300]), hc_peso_unidad: x('kg', 2, ['kg', 'lb']),
    hc_cerrar_requiere_diagnostico: b(true), hc_alerta_alergias: b(true), hc_notas_privadas: b(true),
    hc_tipos_sangre_custom: { t: 'json', d: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
    hc_pdf_membrete: b(true), hc_pdf_firma_digital: b(true), hc_texto_pie_pdf: x('Documento confidencial de uso exclusivo del personal médico autorizado.', 300),
  },
  notaevolucion: {
    notaevol_pdf_firma: b(true), notaevol_pdf_sello_medico: b(true), notaevol_frases: { t: 'json', d: {} },
  },
  certificados: {
    cert_prefijo: x('CERT', 10, undefined, true), cert_numero_inicio: n(1, 1, 99_999_999), cert_formato_numero: x(CERT_FMT, 60, undefined, true),
    cert_vigencia_default_dias: n(90, 1, 365), cert_pdf_sello: b(true), cert_pdf_firma_medico: b(true), cert_pdf_sello_medico: b(true),
    cert_pdf_qr_verificacion: b(false), cert_validar_firma_sello: b(false), cert_requiere_evaluacion: b(false), cert_pdf_texto_legal: b(false),
    cert_texto_legal: x(CERT_LEGAL, 1000), cert_texto_pie: x('', 500),
  },
} as const satisfies Record<string, Record<string, CampoCfg>>;
export type TabEsquema = keyof typeof ESQUEMAS_CFG;

/** certFormatoNumero() de includes/certificados-numero.php: el formato limpio o null si no sirve (se usará el de siempre). */
export function formatoCertValido(f0: string): string | null {
  let f = f0.trim();
  if (!f || f === '{PREFIJO}-{YYYY}-{NNNNN}') return CERT_FMT;
  f = f.replace(/[^A-Za-z0-9\-_/.{}]/g, '');
  if (!/\{N{3,8}\}/.test(f)) f = `${f.replace(/-+$/, '')}-{NNNNNN}`;
  if ((f.match(/\{N{3,8}\}/g) ?? []).length > 1) return null;
  if (/\{(?!PREFIJO\}|YYYY\}|YY\}|MM\}|N{3,8}\})[^}]*\}/.test(f)) return null;
  const [p, s, pad] = partesCert(f, 'XXXXXXXXXX');
  return p.length + pad + s.length <= 30 ? f : null;
}
/** [antes del correlativo, después, dígitos] con la fecha de hoy (certFormatoPartes). */
export function partesCert(f: string, pref: string, d = new Date()): [string, string, number] {
  const y = String(d.getFullYear());
  const t = f.replace(/\{PREFIJO\}/g, pref).replace(/\{YYYY\}/g, y).replace(/\{YY\}/g, y.slice(2)).replace(/\{MM\}/g, String(d.getMonth() + 1).padStart(2, '0'));
  const m = /\{(N{3,8})\}/.exec(t);
  return m ? [t.slice(0, m.index), t.slice(m.index + m[0].length), m[1]!.length] : [`${t}-`, '', 6];
}
export const prefijoCert = (p: string) => p.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 10) || 'CERT';
export type ValorCfg = boolean | number | string | unknown;
export interface DatosSeccionCfg {
  ajustes: Record<string, ValorCfg>;
  /** Datos de apoyo de la sección (p. ej. el próximo expediente). */
  extra: Record<string, unknown>;
  ultimo: { fecha: string; por: string } | null;
}

/** Vista previa del formato del expediente ({YYYY} {YY} {MM} {NNNNN}) con un número. */
export function formatoExpediente(fmt: string, num: number, fecha = new Date()): string {
  const y = String(fecha.getFullYear());
  return fmt.replace(/\{YYYY\}/g, y).replace(/\{YY\}/g, y.slice(2)).replace(/\{MM\}/g, String(fecha.getMonth() + 1).padStart(2, '0'))
    .replace(/\{(N{3,8})\}/g, (_, ns: string) => String(num).padStart(ns.length, '0'));
}
/** Largo del expediente como lo mide guardar_hc (máximo 20). */
export const largoExpediente = (fmt: string) => fmt.replace(/\{(N{3,8})\}/g, '$1').replace(/\{YYYY\}/g, '2026').replace(/\{YY\}/g, '26').replace(/\{MM\}/g, '01').length;

/** neFrasesDeTexto / neFrasesATexto: «Etiqueta | texto», una por línea, máximo 20. */
export function frasesDeTexto(txt: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l0 of txt.split(/\r\n|\r|\n/)) {
    const l = l0.replace(/<[^>]*>/g, '').trim();
    if (!l) continue;
    const i = l.indexOf('|');
    let e = i >= 0 ? l.slice(0, i).trim() : '', t = i >= 0 ? l.slice(i + 1).trim() : l;
    if (!t) continue;
    if (!e) e = t.length > 22 ? `${t.slice(0, 21)}…` : t;
    out[e.slice(0, 40)] = t.slice(0, 500);
    if (Object.keys(out).length >= 20) break;
  }
  return out;
}
export const frasesATexto = (f: Record<string, string>) => Object.entries(f).map(([e, t]) => `${e} | ${t}`).join('\n');
