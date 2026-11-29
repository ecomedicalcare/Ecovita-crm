import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { carpetaArchivos, guardarArchivo } from '@/lib/archivos';
import { env } from '@/lib/env';
import { ej, sel, uno } from '@/lib/pg';
import { FUENTES, candidatas, filtroSql, fuenteSegura, pareceRuta, rutaSql, type Fuente } from './fuentes';

/**
 * des-1 · Copia los archivos del CRM viejo a la carpeta propia de Ecognia, sin tocar todavía las columnas (eso es des-2).
 * Dos fuentes:
 *   · «carpeta»: la carpeta uploads/ (e images/) del CRM copiada por FTP dentro de <carpeta de Ecognia>/_crm/. Sirve para
 *     todo, también lo clínico, que el CRM cierra a la web con web.config;
 *   · «web»: descarga desde el CRM (CRM_PUBLICO_URL); solo funciona con lo público (logos, fotos, firmas, sellos).
 * Cada archivo se comprueba por su contenido (tipo real), tamaño y huella SHA-256; dos filas con el mismo archivo
 * comparten la copia. Lo que falta o se rechaza queda anotado y se puede reintentar.
 */
export type FuenteCopia = 'carpeta' | 'web';
const MAX = 50 * 1024 * 1024, TIEMPO_MS = 20_000;
const ACEPTAR = ['pdf', 'png', 'jpg', 'webp', 'gif'] as const;
const t = (f: Fuente) => `${f.tabla} t`;

export const carpetaCrm = () => path.join(carpetaArchivos(), '_crm');

/** Por fuente: cuántas filas tienen una ruta del CRM, cuántas ya se copiaron, cuántas faltan o fallaron. */
export async function analizar() {
  const filas = await Promise.all(FUENTES.map(fuenteSegura).map(async (f) => {
    const r = await uno<{ total: number; pend: number }>(`SELECT count(*)::int AS total,
        count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM sistema.archivos_copiados c WHERE c.tabla = :tb AND c.columna = :col AND c.fila_id = t.id AND c.ruta_crm = ${rutaSql(f)}))::int AS pend
      FROM ${t(f)} WHERE ${filtroSql(f)}`, { tb: f.tabla, col: f.columna }).catch(() => null);
    const est = await sel<{ estado: string; n: number }>(`SELECT estado, count(*)::int AS n FROM sistema.archivos_copiados
      WHERE tabla = :tb AND columna = :col GROUP BY 1`, { tb: f.tabla, col: f.columna }).catch(() => []);
    const de = (e: string) => est.find((x) => x.estado === e)?.n ?? 0;
    return { clave: f.clave, titulo: f.titulo, sub: f.sub, existe: r !== null, total: r?.total ?? 0, pendientes: r?.pend ?? 0,
      copiados: de('copiado'), faltantes: de('faltante'), rechazados: de('rechazado') + de('error') };
  }));
  const b = await uno<{ n: number; mb: number }>(`SELECT count(*)::int AS n, coalesce(round(sum(bytes) / 1048576.0, 1), 0)::float AS mb
    FROM (SELECT DISTINCT ON (sha256) sha256, bytes FROM sistema.archivos_copiados WHERE estado = 'copiado') u`).catch(() => null);
  return { fuentes: filas, archivosUnicos: b?.n ?? 0, megas: b?.mb ?? 0, carpeta: carpetaCrm(), web: !!env().CRM_PUBLICO_URL };
}

async function leerLocal(cands: string[]): Promise<Buffer | null> {
  const base = path.resolve(carpetaCrm());
  for (const c of cands) {
    const abs = path.resolve(base, c);
    if (!abs.startsWith(base + path.sep)) continue;
    const b = await readFile(abs).catch(() => null);
    if (b) return b;
  }
  return null;
}
async function leerWeb(cands: string[]): Promise<Buffer | null> {
  const base = env().CRM_PUBLICO_URL.replace(/\/$/, '');
  for (const c of cands) {
    const r = await fetch(`${base}/${c.split('/').map(encodeURIComponent).join('/')}`, { signal: AbortSignal.timeout(15_000), redirect: 'error' }).catch(() => null);
    if (!r?.ok) continue;
    const largo = Number(r.headers.get('content-length') ?? 0);
    if (largo > MAX) return Buffer.alloc(MAX + 1);
    return Buffer.from(await r.arrayBuffer());
  }
  return null;
}

interface Anota { f: Fuente; id: number; ruta: string; estado: 'copiado' | 'faltante' | 'rechazado' | 'error'; nueva?: string; sha?: string; bytes?: number; tipo?: string; error?: string }
async function anotar(a: Anota, fuente: FuenteCopia, uid: number) {
  await ej(`INSERT INTO sistema.archivos_copiados (tabla, columna, fila_id, ruta_crm, ruta_nueva, sha256, bytes, tipo, estado, error, fuente, copiado_por)
    VALUES (:tb, :col, :id, :ruta, :nueva, :sha, :bytes, :tipo, :estado, :error, :fuente, :uid)
    ON CONFLICT (tabla, columna, fila_id, ruta_crm) DO UPDATE SET ruta_nueva = EXCLUDED.ruta_nueva, sha256 = EXCLUDED.sha256, bytes = EXCLUDED.bytes,
      tipo = EXCLUDED.tipo, estado = EXCLUDED.estado, error = EXCLUDED.error, fuente = EXCLUDED.fuente, copiado_por = EXCLUDED.copiado_por, copiado_en = now()`,
  { tb: a.f.tabla, col: a.f.columna, id: a.id, ruta: a.ruta.slice(0, 1000), nueva: a.nueva ?? null, sha: a.sha ?? null, bytes: a.bytes ?? null,
    tipo: a.tipo ?? null, estado: a.estado, error: a.error?.slice(0, 300) ?? null, fuente, uid: uid || null });
}

/** Copia un lote (hasta 20 s o `limite` archivos) de lo pendiente; devuelve qué pasó y si queda más. */
export async function copiarLote(fuente: FuenteCopia, uid: number, limite = 60) {
  const fin = Date.now() + TIEMPO_MS, r = { copiados: 0, reusados: 0, faltantes: 0, rechazados: 0, quedan: false };
  for (const f of FUENTES.map(fuenteSegura)) {
    while (Date.now() < fin && r.copiados + r.reusados + r.faltantes + r.rechazados < limite) {
      const filas = await sel<{ id: number; ruta: string }>(`SELECT t.id::bigint AS id, ${rutaSql(f)} AS ruta FROM ${t(f)}
        WHERE ${filtroSql(f)} AND NOT EXISTS (SELECT 1 FROM sistema.archivos_copiados c
          WHERE c.tabla = :tb AND c.columna = :col AND c.fila_id = t.id AND c.ruta_crm = ${rutaSql(f)}) ORDER BY t.id LIMIT 10`, { tb: f.tabla, col: f.columna }).catch(() => []);
      if (!filas.length) break;
      for (const x of filas) {
        const id = Number(x.id), ruta = String(x.ruta ?? '');
        if (!pareceRuta(ruta)) { await anotar({ f, id, ruta, estado: 'rechazado', error: 'No es una ruta de archivo (puede ser una imagen guardada en la base)' }, fuente, uid); r.rechazados++; continue; }
        const cands = candidatas(ruta);
        const b = fuente === 'carpeta' ? await leerLocal(cands) : await leerWeb(cands);
        if (!b) { await anotar({ f, id, ruta, estado: 'faltante', error: fuente === 'carpeta' ? 'No está en la carpeta _crm' : 'El CRM no lo entrega por la web' }, fuente, uid); r.faltantes++; continue; }
        if (b.length > MAX) { await anotar({ f, id, ruta, estado: 'rechazado', error: 'Pasa de 50 MB' }, fuente, uid); r.rechazados++; continue; }
        const sha = createHash('sha256').update(b).digest('hex');
        // Mismo archivo ya copiado en la misma subcarpeta (así cada módulo solo lee la suya): se comparte la copia
        const ya = await uno<{ ruta_nueva: string; tipo: string }>(`SELECT ruta_nueva, tipo FROM sistema.archivos_copiados
          WHERE sha256 = :sha AND estado = 'copiado' AND ruta_nueva LIKE :pre LIMIT 1`, { sha, pre: `ecognia:${f.sub}/%` });
        if (ya) { await anotar({ f, id, ruta, estado: 'copiado', nueva: ya.ruta_nueva, sha, bytes: b.length, tipo: ya.tipo }, fuente, uid); r.reusados++; continue; }
        try {
          const g = await guardarArchivo(f.sub, b, { maxBytes: MAX, aceptar: [...ACEPTAR] });
          await anotar({ f, id, ruta, estado: 'copiado', nueva: `ecognia:${g.ruta}`, sha, bytes: b.length, tipo: g.ext }, fuente, uid);
          r.copiados++;
        } catch (e) {
          await anotar({ f, id, ruta, estado: 'rechazado', error: (e as Error).message || 'Tipo no admitido' }, fuente, uid);
          r.rechazados++;
        }
      }
    }
    if (Date.now() >= fin || r.copiados + r.reusados + r.faltantes + r.rechazados >= limite) { r.quedan = true; break; }
  }
  return r;
}

/** Vuelve a poner en cola lo faltante y lo rechazado (por ejemplo, después de subir la carpeta _crm). */
export const reintentar = () => ej(`DELETE FROM sistema.archivos_copiados WHERE estado <> 'copiado'`);

/** CSV de lo que no se pudo copiar, para buscarlo a mano. */
export async function faltantesCsv(): Promise<{ csv: string; n: number }> {
  const f = await sel<Record<string, unknown>>(`SELECT tabla, columna, fila_id, ruta_crm, estado, error, fuente, to_char(copiado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha
    FROM sistema.archivos_copiados WHERE estado <> 'copiado' ORDER BY tabla, columna, fila_id`);
  const c = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return { n: f.length, csv: ['tabla,columna,fila,ruta_crm,estado,motivo,fuente,fecha', ...f.map((x) =>
    [x.tabla, x.columna, x.fila_id, x.ruta_crm, x.estado, x.error, x.fuente, x.fecha].map(c).join(','))].join('\r\n') };
}
