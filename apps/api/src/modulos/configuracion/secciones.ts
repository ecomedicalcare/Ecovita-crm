import { CERT_FMT, ESQUEMAS_CFG, formatoCertValido, frasesNota, largoExpediente, prefijoCert, type CampoCfg, type DatosSeccionCfg, type TabEsquema } from '@ecovita/shared';
import { pg, uno } from '@/lib/pg';
import { cfg, cfgTexto } from '../acceso/config';
import { siguienteNumero } from '../certificados/numero';
import { imgPara } from '../docmed/archivo';
import type { Peticion } from '../acceso/registro';
import { siguienteExpediente } from '../historia/comun';
import { err, exigirCfg, limpio, s, type Quien } from './comun';
import { ponerCfg, type FilaCfg } from './escribir';

/**
 * Secciones de ajustes «sencillos» (ESQUEMAS_CFG): leer con sus valores por defecto y guardar validando como
 * configuracion-actions.php (guardar_hc, guardar_notaevolucion…). Las reglas propias de cada sección van en ESPECIAL.
 */
const TITULO: Record<TabEsquema, string> = { hc: 'Historia Clínica', notaevolucion: 'Nota de Evolución', certificados: 'Certificados' };
const esTab = (t: string): t is TabEsquema => t in ESQUEMAS_CFG;

async function leerValor(k: string, c: CampoCfg): Promise<unknown> {
  const v = await cfg(k, undefined);
  if (v === undefined || v === null) return c.d;
  if (c.t === 'bool') return v === true || v === 1 || v === '1';
  if (c.t === 'int') { const n = Number(v); return Number.isFinite(n) ? Math.max(c.min, Math.min(c.max, Math.round(n))) : c.d; }
  if (c.t === 'txt') { const t = String(v); return c.ops && !c.ops.includes(t) ? c.d : c.vacioDef && !t.trim() ? c.d : t; }
  if (typeof v === 'string') { try { return JSON.parse(v); } catch { return c.d; } }
  return v;
}

export async function leerSeccion(q: Quien, tab: string): Promise<DatosSeccionCfg> {
  if (!esTab(tab)) throw err('Sección no reconocida.', 404, 'accion');
  exigirCfg(q, tab);
  const ajustes: Record<string, unknown> = {};
  for (const [k, c] of Object.entries(ESQUEMAS_CFG[tab]) as [string, CampoCfg][]) ajustes[k] = await leerValor(k, c);
  const extra: Record<string, unknown> = {};
  if (tab === 'hc') extra.proximo = await siguienteExpediente(pg()).catch(() => '');
  if (tab === 'notaevolucion') extra.sugeridas = frasesNota(null);
  if (tab === 'certificados') Object.assign(extra, await extraCert());
  const ultimo = await uno<{ fecha: string; por: string }>(`SELECT to_char(a.creado_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH24:MI') AS fecha,
      coalesce((SELECT coalesce(nullif(x.nombre, ''), x.usuario) FROM seguridad.usuarios x WHERE x.id = a.usuario_id), '') AS por
    FROM sistema.auditoria a WHERE a.modulo = 'configuracion' AND a.accion = :a ORDER BY a.creado_en DESC LIMIT 1`, { a: `cfg:${tab}` }).catch(() => null);
  return { ajustes, extra, ultimo: ultimo ?? null };
}

/** Pulso de Certificados (este año, vigentes, por vencer) y los datos de la hoja de ejemplo. */
async function extraCert() {
  const r = await uno<{ e: number; v: number; p: number }>(`SELECT count(*)::int AS e, count(*) FILTER (WHERE fecha_vencimiento >= current_date)::int AS v,
      count(*) FILTER (WHERE fecha_vencimiento BETWEEN current_date AND current_date + 15)::int AS p
    FROM documentos.certificados WHERE deleted_at IS NULL AND coalesce(estado, '') <> 'anulado'
      AND extract(year FROM fecha_emision AT TIME ZONE 'America/Santo_Domingo') = extract(year FROM now() AT TIME ZONE 'America/Santo_Domingo')`).catch(() => null);
  return {
    proximo: await siguienteNumero().catch(() => ''), emitidos: r?.e ?? 0, vigentes: r?.v ?? 0, porVencer: r?.p ?? 0,
    clinica: (await cfgTexto('clinic_name', '')) || (await cfgTexto('clinic_nombre_com', 'ECOMEDICC')), rnc: await cfgTexto('clinic_rnc', ''),
    telefono: await cfgTexto('clinic_phone', ''), direccion: await cfgTexto('clinic_address', ''), logo: (await imgPara(await cfgTexto('clinic_logo_path', ''))) || null,
  };
}

/** Reglas propias (devuelven el valor ya limpio o lanzan el error del CRM). */
const ESPECIAL: Record<string, (v: unknown) => unknown> = {
  hc_expediente_formato: (v) => {
    let f = s(v).replace(/[^A-Za-z0-9\-_/.{}]/g, '');
    if (!/\{N{3,8}\}/.test(f)) f = 'HC-{YYYY}-{NNNNN}';
    const l = largoExpediente(f);
    if (l > 20) throw err(`El formato del expediente queda en ${l} caracteres; el máximo es 20.`);
    return f;
  },
  cert_prefijo: (v) => prefijoCert(s(v)),
  // Un formato que no sirve se guarda como el de siempre (como certFormatoNumero al guardar)
  cert_formato_numero: (v) => formatoCertValido(s(v)) ?? CERT_FMT,
  hc_tipos_sangre_custom: (v) => {
    const l = (Array.isArray(v) ? v : s(v).split(/\r\n|\r|\n|,/)).map((x) => limpio(x, 15)).filter((x) => x && x.toLowerCase() !== 'desconocido');
    const u = [...new Set(l)];
    return u.length ? u : ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  },
  // Sección vacía = usar las sugeridas (no se guarda)
  notaevol_frases: (v) => {
    const o: Record<string, Record<string, string>> = {};
    for (const sec of ['subjetivo', 'objetivo', 'analisis', 'plan']) {
      const f = (v as Record<string, unknown> | null)?.[sec];
      if (f && typeof f === 'object') {
        const e = Object.entries(f as Record<string, unknown>).filter(([a, t]) => limpio(a, 40) && limpio(t, 500)).slice(0, 20).map(([a, t]) => [limpio(a, 40), limpio(t, 500)]);
        if (e.length) o[sec] = Object.fromEntries(e);
      }
    }
    return o;
  },
};

function fila(k: string, c: CampoCfg, v: unknown): FilaCfg {
  if (k in ESPECIAL) { const r = ESPECIAL[k]!(v); return { clave: k, valor: typeof r === 'string' ? r : JSON.stringify(r), tipo: typeof r === 'string' ? 'string' : 'json' }; }
  if (c.t === 'bool') return { clave: k, valor: v === true || v === 1 || v === '1' ? '1' : '0', tipo: 'bool' };
  if (c.t === 'int') {
    const n = Math.round(Number(v)), ok = Number.isFinite(n) ? Math.max(c.min, Math.min(c.max, n)) : c.d;
    return { clave: k, valor: String(c.ops && !c.ops.includes(ok) ? c.d : ok), tipo: 'int' };
  }
  if (c.t === 'txt') {
    let t = limpio(v, c.max);
    if (c.ops && !c.ops.includes(t)) t = c.d;
    if (c.vacioDef && !t) t = c.d;
    return { clave: k, valor: t, tipo: c.max > 255 ? 'text' : 'string' };
  }
  return { clave: k, valor: JSON.stringify(v ?? c.d), tipo: 'json' };
}

export async function guardarSeccion(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const tab = s(i.tab);
  if (!esTab(tab)) throw err('Sección no reconocida.', 404, 'accion');
  exigirCfg(q, tab);
  const esq = ESQUEMAS_CFG[tab] as Record<string, CampoCfg>, aj = (i.ajustes ?? {}) as Record<string, unknown>;
  const filas = Object.entries(aj).filter(([k]) => k in esq).map(([k, v]) => fila(k, esq[k]!, v));
  const n = await ponerCfg(q, tab, filas, `${TITULO[tab]}: ${filas.length} ajuste(s)`, p);
  return { mensaje: n ? `Configuración de ${TITULO[tab]} guardada.` : 'No había cambios que guardar.' };
}
