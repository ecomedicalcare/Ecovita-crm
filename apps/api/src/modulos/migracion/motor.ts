import type { PoolClient } from 'pg';
import { pg, q } from '@/lib/pg';
import { hayTablaMy, paginaMy } from './mysql';
import type { Col, Fila, Mapa, Refs, ResultadoMapa } from './tipos';

/**
 * Motor de la copia MySQL → PostgreSQL. Repetible: cada fila se reconoce por su legacy_id (y legacy_tabla si la tabla
 * reúne varias), así que volver a correrlo actualiza en vez de duplicar. Las llaves foráneas se traducen al id nuevo;
 * si el registro al que apunta no existe, el valor queda vacío y se cuenta como huérfano (no se inventa nada).
 */
const LOTE = 400;

/** Fechas de MySQL (texto en hora de Santo Domingo, sin horario de verano) → valores para PostgreSQL. */
const fechaVacia = (s: string) => !s || s.startsWith('0000') || s.startsWith('1000-01-01');
export function convertir(v: unknown, tipo: Col['tipo']): unknown {
  if (v === null || v === undefined) return null;
  switch (tipo) {
    case 'int': return v === '' ? null : Math.trunc(Number(v));
    case 'num': return v === '' ? null : String(v);
    case 'bool': return v === '' ? null : Number(v) === 1 || v === true || v === '1';
    case 'fecha': { const s = String(v).slice(0, 10); return fechaVacia(s) ? null : s; }
    case 'fechahora': { const s = String(v); return fechaVacia(s) ? null : `${s.slice(0, 19).replace(' ', 'T')}-04:00`; }
    case 'hora': return String(v).slice(0, 8);
    case 'json': {
      if (typeof v !== 'string') return JSON.stringify(v);
      const t = v.trim();
      if (!t) return null;
      try { return JSON.stringify(JSON.parse(t)); } catch { return JSON.stringify({ texto: t }); }
    }
    case 'lista': return `{${String(v).split(',').map((x) => x.trim()).filter(Boolean).map((x) => `"${x.replace(/["\\]/g, '')}"`).join(',')}}`;
    default: return String(v);
  }
}

/** legacy_id (u otra clave) → id nuevo de una tabla destino (para traducir llaves foráneas); se recarga en cada corrida. */
export function crearRefs(): Refs {
  const cache = new Map<string, Map<string, number>>();
  return async (tabla: string, clave = 'legacy_id::text', legacyTabla?: string) => {
    const k = `${tabla}|${clave}|${legacyTabla ?? ''}`;
    if (!cache.has(k)) {
      const filtro = legacyTabla ? ' AND legacy_tabla = $1' : '';
      const filas = await q<{ l: string; id: string }>(`SELECT ${clave} AS l, id::text AS id FROM ${tabla} WHERE ${clave} IS NOT NULL${filtro}`, legacyTabla ? [legacyTabla] : []);
      cache.set(k, new Map(filas.map((r) => [r.l, Number(r.id)])));
    }
    return cache.get(k)!;
  };
}

const specDe = (c: Col | string): Col => (typeof c === 'string' ? { de: c } : c);

async function insertarLote(c: PoolClient, m: Mapa, filas: Fila[], refs: Refs, huerf: Map<string, string[]>) {
  const cols = Object.keys(m.columnas);
  // Se conserva el id del CRM (mismo registro en los dos sistemas) salvo donde dos orígenes pueden repetirlo
  const conId = !m.legacyTabla && !m.conflicto && !m.sinId;
  const todas = [...(conId ? ['id'] : []), ...cols, ...(m.refsCrudas ? ['legacy_refs'] : []), ...(m.conflicto ? [] : ['legacy_id']), ...(m.legacyTabla ? ['legacy_tabla'] : [])];
  const filasOk: unknown[][] = [];
  const vistas = new Set<string>(); // una llave repetida en el mismo lote haría fallar el ON CONFLICT: queda la primera
  for (const f of filas) {
    const llave = m.conflicto ? m.conflicto.split(',').map((c) => String(f[c.trim()])).join('|') : String(f[m.legacy ?? 'id']);
    if (vistas.has(llave)) continue;
    vistas.add(llave);
    const fila: unknown[] = [];
    let saltar = false;
    const crudas: Record<string, unknown> = {};
    if (conId) fila.push(Number(f[m.legacy ?? 'id']));
    for (const k of cols) {
      const spec = specDe(m.columnas[k]!);
      let v = spec.fn ? spec.fn(f) : spec.de ? f[spec.de] : undefined;
      if (spec.ref) {
        if (v === null || v === undefined || v === '' || Number(v) === 0) v = null;
        else {
          crudas[k] = v;
          const nuevo = (await refs(spec.ref, spec.refClave, spec.refTabla)).get(String(Math.trunc(Number(v))));
          if (nuevo === undefined) {
            huerf.set(k, [...(huerf.get(k) ?? []), String(f[m.legacy ?? 'id'])].slice(-2000));
            if (spec.requerido) saltar = true;
          }
          v = nuevo ?? null;
        }
      } else v = convertir(v, spec.tipo);
      fila.push(v ?? spec.def ?? null);
    }
    if (saltar) continue;
    if (m.refsCrudas) fila.push(Object.keys(crudas).length ? JSON.stringify(crudas) : null);
    if (!m.conflicto) fila.push(Number(f[m.legacy ?? 'id']));
    if (m.legacyTabla) fila.push(m.legacyTabla);
    filasOk.push(fila);
  }
  if (!filasOk.length) return 0;
  const conflicto = m.conflicto ?? (m.legacyTabla ? 'legacy_tabla, legacy_id' : 'legacy_id');
  const insertar = async (lote: unknown[][], columnas: string[], fijarId: boolean) => {
    if (!lote.length) return;
    let n = 0;
    const tuplas = lote.map((fl) => `(${fl.map(() => `$${++n}`).join(', ')})`);
    await c.query(
      `INSERT INTO ${m.destino} (${columnas.join(', ')}) ${fijarId ? 'OVERRIDING SYSTEM VALUE ' : ''}VALUES ${tuplas.join(', ')}
       ON CONFLICT (${conflicto}) DO UPDATE SET ${columnas.filter((k) => k !== 'id' && (!k.startsWith('legacy_') || k === 'legacy_refs')).map((k) => `${k} = EXCLUDED.${k}`).join(', ')}`,
      lote.flat(),
    );
  };
  if (!conId) { await insertar(filasOk, todas, false); return filasOk.length; }
  // Mientras conviven los dos sistemas, Ecognia también crea registros (cobros de la Agenda: asientos, caja chica,
  // notificaciones). Si el id del CRM ya lo ocupa uno de esos, la fila del CRM entra con un id nuevo y se enlaza por legacy_id.
  const ids = filasOk.map((fl) => Number(fl[0]));
  const ocupados = new Set((await c.query<{ id: string }>(`SELECT id::text AS id FROM ${m.destino} WHERE id = ANY($1::bigint[]) AND legacy_id IS DISTINCT FROM id`, [ids])).rows.map((r) => Number(r.id)));
  await insertar(filasOk.filter((fl) => !ocupados.has(Number(fl[0]))), todas, true);
  if (ocupados.size) { // el contador va detrás de los id copiados: se adelanta antes de pedir uno nuevo
    await c.query(`SELECT setval(s, GREATEST((SELECT coalesce(max(id), 0) FROM ${m.destino}), 1)) FROM pg_get_serial_sequence($1, 'id') AS s WHERE s IS NOT NULL`, [m.destino]);
    await insertar(filasOk.filter((fl) => ocupados.has(Number(fl[0]))).map((fl) => fl.slice(1)), todas.slice(1), false);
  }
  return filasOk.length;
}

export async function copiar(m: Mapa, refs: Refs): Promise<ResultadoMapa> {
  const t0 = Date.now();
  const r: ResultadoMapa = { clave: m.clave, titulo: m.titulo, origen: m.origen, destino: m.destino, leidos: 0, escritos: 0, enDestino: 0, huerfanos: [], ms: 0 };
  try {
    if (!(await hayTablaMy(m.origen))) return { ...r, error: 'La tabla no existe en el MySQL (se omite).', ms: Date.now() - t0 };
    const huerf = new Map<string, string[]>();
    const orden = m.orden ?? 'id';
    const legados: number[] = [];
    const llaves = orden.split(',').map((c) => c.trim());
    let desde: unknown[] | null = null;
    for (;;) {
      const filas = await paginaMy(m.origen, orden, desde, LOTE);
      if (!filas.length) break;
      desde = llaves.map((k) => filas[filas.length - 1]![k]);
      r.leidos += filas.length;
      if (!m.especial && !m.conflicto) legados.push(...filas.map((f) => Number(f[m.legacy ?? 'id'])));
      const c = await pg().connect();
      try {
        await c.query('BEGIN');
        await c.query("SET LOCAL sistema.copiando = 'si'"); // el disparador sistema.tocar respeta las fechas del CRM
        r.escritos += m.especial ? await m.especial(c, filas, refs) : await insertarLote(c, m, filas, refs, huerf);
        await c.query('COMMIT');
      } catch (e) {
        await c.query('ROLLBACK').catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
      if (filas.length < LOTE) break;
    }
    r.huerfanos = [...huerf].map(([columna, l]) => ({ columna, n: l.length, ejemplos: l.slice(0, 5) }));
    // Validación: cuántas de las filas leídas quedaron de verdad en el destino
    r.enDestino = m.especial || m.conflicto ? r.escritos : Number((await q<{ n: string }>(
      `SELECT count(*)::text AS n FROM ${m.destino} WHERE legacy_id = ANY($1::bigint[])${m.legacyTabla ? ' AND legacy_tabla = $2' : ''}`,
      m.legacyTabla ? [legados, m.legacyTabla] : [legados]))[0]?.n ?? 0);
  } catch (e) {
    r.error = (e as Error).message;
  }
  r.ms = Date.now() - t0;
  return r;
}

/** Después de copiar con los id del CRM, el contador de cada tabla sigue desde el mayor (los registros nuevos no chocan). */
export async function ajustarContadores(tablas: string[]) {
  for (const t of new Set(tablas)) {
    await q(`SELECT setval(s, GREATEST((SELECT coalesce(max(id), 0) FROM ${t}), 1)) FROM pg_get_serial_sequence($1, 'id') AS s WHERE s IS NOT NULL`, [t]).catch(() => undefined);
  }
}

/** Vacía todos los datos copiados (no las migraciones ni el registro de corridas) para copiar de nuevo desde cero. */
export async function vaciarTodo(): Promise<number> {
  const tablas = await q<{ t: string }>(
    `SELECT format('%I.%I', schemaname, tablename) AS t FROM pg_tables
      WHERE schemaname IN ('seguridad','sistema','clinico','ocupacional','agenda','documentos','pacs','finanzas','contabilidad','inventario')
        AND NOT (schemaname = 'sistema' AND tablename IN ('migraciones','migracion_corridas'))`);
  if (tablas.length) await q(`TRUNCATE ${tablas.map((x) => x.t).join(', ')} RESTART IDENTITY CASCADE`);
  return tablas.length;
}
