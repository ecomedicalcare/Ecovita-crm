import { unzipSync } from 'fflate';
import { ej, num, sel, tx, uno } from '@/lib/pg';
import { salir } from '@/lib/salida';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigir, puede, type Quien } from '../ventas/comun';

/**
 * Padrón de contribuyentes de la DGII (fin-5a): el archivo público DGII_RNC (zip con un .TXT separado por «|», en
 * Windows-1252) se importa completo a finanzas.padron_rnc para buscar RNC y cédulas al instante y sin costo por consulta.
 * Se baja de la DGII (botón o tarea semanal /api/cron/padron) o se sube a mano si el servidor no llega a la DGII.
 * Columnas: RNC | razón social | nombre comercial | actividad | … | fecha | estado | régimen (las 3 últimas al final).
 */
export const URL_PADRON = 'https://dgii.gov.do/app/WebApps/Consultas/RNC/DGII_RNC.zip';
const LOTE = 5000, MB = 1024 * 1024, MAX_ZIP = 150 * MB, MAX_TXT = 600 * MB; // hoy pesan unos 25 y 100 MB
const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export interface FilaPadron { rnc: string; nombre: string; nombre_comercial: string; actividad: string; estado: string; regimen: string }
export interface EstadoPadron { filas: number; ultima: { fecha: string; origen: string; filas: number; ok: boolean; detalle: string } | null; url: string }

/** Zip o .TXT → texto. */
function texto(b: Uint8Array): string {
  let bytes = b;
  if (b[0] === 0x50 && b[1] === 0x4b) {
    const archivos = unzipSync(b, { filter: (f) => {
      if (!/\.(txt|csv)$/i.test(f.name)) return false;
      if (f.originalSize > MAX_TXT) throw err('El archivo del padrón es demasiado grande.', 413, 'muy_grande');
      return true;
    } });
    const [primero] = Object.values(archivos);
    if (!primero) throw err('El zip no trae el archivo del padrón (.TXT).');
    bytes = primero;
  }
  return new TextDecoder('windows-1252').decode(bytes);
}

export function leerPadron(t: string): FilaPadron[] {
  const out: FilaPadron[] = [], vistos = new Set<string>();
  for (const linea of t.split(/\r?\n/)) {
    const c = linea.split('|').map((x) => x.trim());
    const rnc = (c[0] ?? '').replace(/\D/g, '');
    if (!(rnc.length === 9 || rnc.length === 11) || !c[1] || vistos.has(rnc)) continue;
    vistos.add(rnc);
    const n = c.length;
    out.push({ rnc, nombre: c[1].replace(/\s+/g, ' ').slice(0, 250), nombre_comercial: (c[2] ?? '').replace(/\s+/g, ' ').slice(0, 250), actividad: (c[3] ?? '').slice(0, 250),
      estado: n >= 6 ? (c[n - 2] ?? '').toUpperCase().slice(0, 40) : '', regimen: n >= 6 ? (c[n - 1] ?? '').toUpperCase().slice(0, 40) : '' });
  }
  return out;
}

/** Reemplaza el padrón completo en una transacción (si falla, queda el anterior). */
export async function importarPadron(q: Quien | null, origen: 'descarga' | 'archivo', archivo: Uint8Array | null, p: Peticion | null) {
  if (q) exigir(q, 'puede_cfg_contabilidad', 'Solo quien configura la contabilidad puede actualizar el padrón.');
  const inicio = Date.now();
  try {
    let b = archivo;
    if (origen === 'descarga') {
      const url = (await cfgTexto('padron_rnc_url', URL_PADRON)) || URL_PADRON;
      const r = await salir(url, { signal: AbortSignal.timeout(120_000) }, { dominios: ['dgii.gov.do'], saltos: 3 }).catch((e: Error) => { throw err(`No se pudo descargar el padrón de la DGII: ${e.message}`, 502, 'descarga'); });
      if (!r.ok) throw err(`La DGII respondió ${r.status} al descargar el padrón.`, 502, 'descarga');
      if (Number(r.headers.get('content-length') ?? 0) > MAX_ZIP) throw err('El archivo del padrón es demasiado grande.', 413, 'muy_grande');
      b = new Uint8Array(await r.arrayBuffer());
    }
    if (!b?.length) throw err('Sube el archivo del padrón (DGII_RNC.zip o .TXT).');
    const filas = leerPadron(texto(b));
    if (filas.length < 1000 && origen === 'descarga') throw err(`El archivo trae solo ${filas.length} contribuyentes: no parece el padrón completo.`);
    if (!filas.length) throw err('El archivo no trae contribuyentes con el formato de la DGII (RNC|nombre|…).');
    await tx(async (t) => {
      await ej("SET LOCAL statement_timeout = '10min'", {}, t); // ~700 mil filas: pasa del tope de 120 s del rol (096)
      await ej('CREATE TEMP TABLE padron_nuevo (LIKE finanzas.padron_rnc INCLUDING DEFAULTS) ON COMMIT DROP', {}, t);
      for (let i = 0; i < filas.length; i += LOTE) {
        const l = filas.slice(i, i + LOTE);
        await ej(`INSERT INTO padron_nuevo (rnc, nombre, nombre_comercial, actividad, estado, regimen, nombre_busca)
          SELECT * FROM unnest(:a::text[], :b::text[], :c::text[], :d::text[], :e::text[], :f::text[], :g::text[]) ON CONFLICT DO NOTHING`, {
          a: l.map((x) => x.rnc), b: l.map((x) => x.nombre), c: l.map((x) => x.nombre_comercial || null), d: l.map((x) => x.actividad || null), e: l.map((x) => x.estado || null),
          f: l.map((x) => x.regimen || null), g: l.map((x) => sinTildes(`${x.nombre} ${x.nombre_comercial}`)) }, t);
      }
      await ej('TRUNCATE finanzas.padron_rnc', {}, t);
      await ej('INSERT INTO finanzas.padron_rnc SELECT * FROM padron_nuevo', {}, t);
      await ej(`INSERT INTO finanzas.padron_importaciones (origen, filas, ok, detalle, creado_por) VALUES (:o, :n, true, :d, :u)`,
        { o: origen, n: filas.length, d: `${Math.round((Date.now() - inicio) / 1000)} s`, u: q?.uid ?? null }, t);
    });
    if (q && p) await registrarLog(q.uid, 'importar_padron', 'finanzas', `Actualizó el padrón de RNC de la DGII (${filas.length.toLocaleString('es-DO')} contribuyentes, ${origen})`, p);
    return { ok: true, filas: filas.length, mensaje: `Padrón actualizado: ${filas.length.toLocaleString('es-DO')} contribuyentes.` };
  } catch (e) {
    await ej(`INSERT INTO finanzas.padron_importaciones (origen, filas, ok, detalle, creado_por) VALUES (:o, 0, false, :d, :u)`, { o: origen, d: (e as Error).message.slice(0, 500), u: q?.uid ?? null }).catch(() => undefined);
    throw e;
  }
}

export async function estadoPadron(q: Quien): Promise<EstadoPadron> {
  exigir(q, 'puede_cfg_contabilidad', 'No tienes permiso.');
  const u = await uno<NonNullable<EstadoPadron['ultima']>>(`SELECT creado_en::text AS fecha, origen, filas, ok, coalesce(detalle, '') AS detalle FROM finanzas.padron_importaciones ORDER BY id DESC LIMIT 1`);
  return { filas: await num('SELECT count(*) FROM finanzas.padron_rnc'), ultima: u ?? null, url: (await cfgTexto('padron_rnc_url', URL_PADRON)) || URL_PADRON };
}

/** Buscar en el padrón por RNC / cédula (exacto o por el inicio) o por nombre. */
export async function buscarPadron(q: Quien, t0: string, limite = 8): Promise<FilaPadron[]> {
  if (!['puede_ver_facturas', 'puede_crear_facturas', 'puede_ver_contabilidad', 'puede_ver_existencias', 'puede_cfg_contabilidad'].some((x) => puede(q, x as never))) throw err('No tienes permiso.', 403, 'sin_permiso');
  return buscarPadronSin(t0, limite);
}
export async function buscarPadronSin(t0: string, limite = 8): Promise<FilaPadron[]> {
  const t = t0.trim().slice(0, 80), dig = t.replace(/\D/g, '');
  const campos = `rnc, nombre, coalesce(nombre_comercial, '') AS nombre_comercial, coalesce(actividad, '') AS actividad, coalesce(estado, '') AS estado, coalesce(regimen, '') AS regimen`;
  if (dig.length >= 3 && dig.length === t.replace(/[\s-]/g, '').length) return sel<FilaPadron>(`SELECT ${campos} FROM finanzas.padron_rnc WHERE rnc LIKE :d || '%' ORDER BY length(rnc), rnc LIMIT ${limite}`, { d: dig });
  if (t.length < 3) return [];
  return sel<FilaPadron>(`SELECT ${campos} FROM finanzas.padron_rnc WHERE nombre_busca LIKE '%' || :t || '%' ORDER BY (estado = 'ACTIVO') DESC, length(nombre) LIMIT ${limite}`, { t: sinTildes(t) });
}
