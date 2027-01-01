import { AVISO_TOPE_IA, MODULOS_IA, TOPE_IA, proveedorIa, type GastoIa, type ModuloIa } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import { cfgNum, cfgTexto } from '../acceso/config';
import { deProveedor, type ConfigIa } from '../evaluaciones/ia';
import { costoBusqueda, costoUsd } from '../eco/ia-precio';

/**
 * Plan de mejoras de la IA, ronda 1 · Toda llamada a la IA de pago pasa por aquí: se aparta el costo más alto posible antes de
 * mandar, para que varias a la vez no pasen del tope del módulo, y al contestar se deja el real. Si la IA principal no puede
 * (sin saldo, saturada, clave vencida, sin conexión) y hay una de respaldo, lo intenta con ella. No se guarda ningún texto.
 */
export const INICIO_MES = `(date_trunc('month', now() AT TIME ZONE 'America/Santo_Domingo') AT TIME ZONE 'America/Santo_Domingo')`;
export const INICIO_DIA = `(date_trunc('day', now() AT TIME ZONE 'America/Santo_Domingo') AT TIME ZONE 'America/Santo_Domingo')`;
const CUENTA_HOY = `imagenes = 0 AND creado_en >= ${INICIO_DIA} AND (estado <> 'fallo' OR costo_usd > 0)`;
const CANDADO = 'SELECT pg_advisory_xact_lock(hashtext(\'eco_ia_uso\'))';
const def = (k: ModuloIa) => MODULOS_IA.find((m) => m.k === k)!;
export const topeMes = (k: ModuloIa) => cfgNum(def(k).tope, def(k).def, TOPE_IA.min, TOPE_IA.max);

export interface Reserva { /** null: lo pidió un paciente, sin sesión. */ uid: number | null; modulo: ModuloIa; proveedor: string; modelo: string; costo: number; imagenes?: number; tapados?: number }
/** `dia`: preguntas por persona. `diaTodos`: las de todo el módulo. `dice`: cómo se explica cada tope a quien preguntó. */
export interface Topes { mes: number; dia?: number; diaTodos?: number; dice?: { mes?: () => Promise<string>; dia?: () => Promise<string> } }

/** Aparta de una en una. Una imagen gasta del mes, pero no cuenta como pregunta. */
export async function apartar(x: Reserva, tope: Topes): Promise<number> {
  try {
    return await tx(async (t) => {
      await ej(CANDADO, {}, t);
      const u = await uno<{ mes: string; hoy: string; hoy_todos: string }>(`SELECT coalesce(sum(costo_usd), 0) AS mes,
          count(*) FILTER (WHERE usuario_id = :uid AND ${CUENTA_HOY}) AS hoy, count(*) FILTER (WHERE ${CUENTA_HOY}) AS hoy_todos
        FROM sistema.eco_ia_uso WHERE modulo = :modulo AND creado_en >= ${INICIO_MES}`, { uid: x.uid, modulo: x.modulo }, t);
      // N4-13: se cuenta aquí, con el candado, para que varias a la vez tampoco pasen del tope del día
      const llena = (tope.dia !== undefined && Number(u?.hoy ?? 0) >= tope.dia) || (tope.diaTodos !== undefined && Number(u?.hoy_todos ?? 0) >= tope.diaTodos);
      if (llena && !x.imagenes) throw new HttpError(429, (await tope.dice?.dia?.()) ?? 'Llegaste a tu tope de hoy.', 'ia_tope_dia');
      if (Number(u?.mes ?? 0) + x.costo > tope.mes) throw new HttpError(429, (await tope.dice?.mes?.()) ?? `La IA de ${def(x.modulo).t} llegó a su tope de este mes. El superadministrador puede subirlo en Configuración › IA y APIs.`, 'ia_tope_mes');
      const f = await uno<{ id: number }>(`INSERT INTO sistema.eco_ia_uso (usuario_id, modulo, proveedor, modelo, costo_usd, imagenes, tapados)
        VALUES (:uid, :modulo, :proveedor, :modelo, :costo, :imagenes, :tapados) RETURNING id`, { ...x, imagenes: x.imagenes ?? 0, tapados: x.tapados ?? 0 }, t);
      return Number(f?.id);
    });
  } catch (e) {
    if (e instanceof HttpError && e.codigo === 'ia_tope_mes') void avisar(x.modulo, 'tope', tope.mes);
    throw e;
  }
}

export interface Gasto { entrada: number; salida: number; busquedas?: number }
/** Deja el costo real. De una en una, para que solo la que cruza el 80 % del tope lo avise; las que siguen en camino no cuentan todavía. */
export async function cerrar(id: number, modulo: ModuloIa, tope: number, r: Gasto & { costo: number }) {
  const u = await tx(async (t) => {
    await ej(CANDADO, {}, t);
    await ej(`UPDATE sistema.eco_ia_uso SET estado = 'hecho', entrada = :e, salida = :s, costo_usd = :c, busquedas = :b WHERE id = :id`, { id, e: r.entrada, s: r.salida, c: r.costo, b: r.busquedas ?? 0 }, t);
    return uno<{ antes: string; ahora: string }>(`SELECT coalesce(sum(costo_usd) FILTER (WHERE id <> :id), 0) AS antes, coalesce(sum(costo_usd), 0) AS ahora
      FROM sistema.eco_ia_uso WHERE modulo = :modulo AND estado <> 'reservado' AND creado_en >= ${INICIO_MES}`, { id, modulo }, t);
  });
  const limite = tope * AVISO_TOPE_IA;
  if (Number(u?.antes ?? 0) < limite && Number(u?.ahora ?? 0) >= limite) void avisar(modulo, 'aviso', tope);
}

/** El proveedor la rechazó sin contestar: no se cobra. En las demás fallas pudo cobrarse y se deja lo apartado. */
const SIN_COBRO = new Set(['ia_clave', 'ia_saldo', 'ia_cuota', 'ia_saturada', 'ia_pedido']);
const codigo = (e: unknown) => (e instanceof HttpError ? e.codigo ?? '' : '');
export const fallar = (id: number, e: unknown) =>
  ej(`UPDATE sistema.eco_ia_uso SET estado = 'fallo'${SIN_COBRO.has(codigo(e)) ? ', costo_usd = 0' : ''} WHERE id = :id AND estado = 'reservado'`, { id }).catch(() => 0);

async function avisar(modulo: ModuloIa, que: 'aviso' | 'tope', tope: number) {
  try {
    const { avisarPorCorreo, correoAviso } = await import('../respaldos/aviso'), t = def(modulo).t, donde = `El tope se cambia en Configuración › Inteligencia › ${modulo === 'eco' ? 'Asistente IA' : 'IA y APIs'}.`;
    // Uno por módulo y mes: solo escribe (y avisa) quien cambia el mes guardado
    if (!(await correoAviso()) || !(await uno(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, to_char(now() AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM'), 'string', 'ia', now())
      ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now() WHERE configuracion.valor IS DISTINCT FROM excluded.valor RETURNING clave`, { k: `ia_avisado_${que}_${modulo}` }))) return;
    await avisarPorCorreo(`ia_${que}:${modulo}`, que === 'aviso' ? `La IA de ${t} va por el 80 % de su tope` : `La IA de ${t} llegó a su tope del mes`,
      que === 'aviso' ? `La IA de ${t} ya gastó el 80 % de sus US$${tope} de este mes. Al llegar al tope deja de contestar hasta el mes siguiente.\n${donde}`
        : `La IA de ${t} llegó a sus US$${tope} de este mes y no contesta hasta el mes siguiente. Lo demás de Ecognia sigue igual.\n${donde}`);
  } catch (e) { console.error('[ia] aviso del tope', (e as Error).message); }
}

/** La otra IA, si hay una elegida, es distinta, tiene clave y sirve para lo que se pide. */
export async function respaldoDe(principal: string, sirve: readonly string[] = ['claude', 'openai', 'gemini']): Promise<ConfigIa | null> {
  const k = await cfgTexto('ia_respaldo', '');
  if (!k || k === principal || !sirve.includes(k)) return null;
  const c = await deProveedor(proveedorIa(k));
  return c.clave ? c : null;
}
const CON_RESPALDO = new Set([...SIN_COBRO, 'ia_conexion']);
/** Pasado este rato, la persona ya esperó bastante: se le dice que falló. */
const ESPERA_MS = 60_000;

export interface Llamada<R extends Gasto> {
  uid: number | null; modulo: ModuloIa; c: ConfigIa; tapados?: number; topes?: Topes;
  /** El modelo que usa este módulo con cada proveedor, en vez del elegido en Configuración. */
  modelos?: Readonly<Record<string, string>>;
  /** Qué IA sirve de respaldo; vacío = ninguna (las mediciones). */
  sirve?: readonly string[];
  /** Lo más que puede gastar: tokens que entran, los que salen y búsquedas. */
  techo: (c: ConfigIa) => Required<Gasto>;
  hacer: (c: ConfigIa) => Promise<R>;
}
const costoDe = (c: ConfigIa, g: Gasto) => costoUsd(c.modelo, g.entrada, g.salida) + (g.busquedas ?? 0) * costoBusqueda(c.proveedor);

export async function conTope<R extends Gasto>(x: Llamada<R>): Promise<{ r: R; c: ConfigIa }> {
  const topes = x.topes ?? { mes: await topeMes(x.modulo) }, desde = Date.now();
  const una = async (base: ConfigIa) => {
    const c = { ...base, modelo: x.modelos?.[base.proveedor] ?? base.modelo };
    const id = await apartar({ uid: x.uid, modulo: x.modulo, proveedor: c.proveedor, modelo: c.modelo, costo: costoDe(c, x.techo(c)), tapados: x.tapados }, topes);
    try {
      const r = await x.hacer(c);
      await cerrar(id, x.modulo, topes.mes, { ...r, costo: costoDe(c, r) });
      return { r, c };
    } catch (e) { await fallar(id, e); throw e; }
  };
  try { return await una(x.c); } catch (e) {
    const otra = CON_RESPALDO.has(codigo(e)) && Date.now() - desde < ESPERA_MS ? await respaldoDe(x.c.proveedor, x.sirve).catch(() => null) : null;
    if (!otra) throw e;
    console.warn(`[ia] ${x.modulo}: ${x.c.proveedor} falló (${codigo(e)}); sigue con ${otra.proveedor}`);
    return una(otra);
  }
}

/** La pantalla de gasto (Configuración › IA y APIs, solo superadministrador): cuánto va, qué se tapó y quién la usa. */
export async function gastoIa(): Promise<GastoIa> {
  const [mods, personas, topes, para] = await Promise.all([
    sel<{ modulo: ModuloIa; gastado: string; usos: string; tapados: string }>(`SELECT modulo, sum(costo_usd) AS gastado, count(*) FILTER (WHERE estado = 'hecho') AS usos,
      coalesce(sum(tapados) FILTER (WHERE estado = 'hecho'), 0) AS tapados FROM sistema.eco_ia_uso WHERE creado_en >= ${INICIO_MES} GROUP BY modulo`),
    sel<{ nombre: string; gastado: string; usos: string }>(`SELECT CASE WHEN x.modulo = 'recepcion' AND x.usuario_id IS NULL THEN 'Pacientes (recepcionista)' ELSE coalesce(nullif(u.nombre, ''), u.usuario, 'Usuario borrado') END AS nombre, sum(x.costo_usd) AS gastado, count(*) FILTER (WHERE x.estado = 'hecho') AS usos
      FROM sistema.eco_ia_uso x LEFT JOIN seguridad.usuarios u ON u.id = x.usuario_id WHERE x.creado_en >= ${INICIO_MES} GROUP BY x.usuario_id, 1 HAVING sum(x.costo_usd) > 0 ORDER BY 2 DESC LIMIT 5`),
    Promise.all(MODULOS_IA.map((m) => topeMes(m.k))), import('../respaldos/aviso').then((a) => a.correoAviso()).catch(() => '')]);
  return { correo: !!para,
    modulos: MODULOS_IA.map((m, i) => { const f = mods.find((x) => x.modulo === m.k); return { k: m.k, tope: topes[i]!, gastado: Number(f?.gastado ?? 0), usos: Number(f?.usos ?? 0), tapados: Number(f?.tapados ?? 0) }; }),
    personas: personas.map((p) => ({ nombre: p.nombre, gastado: Number(p.gastado), usos: Number(p.usos) })) };
}
