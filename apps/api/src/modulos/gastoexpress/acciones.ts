import { HttpError } from '@/lib/http';
import type { GxDatos, GxLectura, GxRegla, GxResumen, GxUltimo } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgNum } from '../acceso/config';
import { registrarLog } from '../perfil/registro';
import { dinero, err, exigir, puede, s, type Quien } from '../tesoreria/comun';
import { clasificar, conceptosGx, origenesGx, origenSugerido } from './clasificar';
import { descartarTemporal, guardarTemporal } from './comprobante';
import { iaGx, llamarGx, promptSistema, topeDia, usadasHoy } from './ia';
import { hoyRD, leerTexto, norm, sanear } from './lector';

/**
 * Gasto Express (fin-7b2) = gasto-express-actions.php del CRM: resumen del mes, leer una foto/PDF, interpretar lo dictado
 * o escrito (con IA si está activa; si falla o no hay, con el lector propio), clasificar y las reglas. Guardar: guardar.ts.
 * Permisos del CRM: entrar «puede_usar_gasto_express», leer/guardar «puede_registrar_gasto_express», reglas «puede_editar_reglas_gasto».
 */
const VIVO = `g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') = 'activo'`;
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export async function resumenGx(q: Quien): Promise<GxResumen> {
  exigir(q, 'puede_usar_gasto_express', 'No tienes permiso para Gasto Express.');
  const mes = `date_trunc('month', current_date)`;
  const m = await uno<{ n: number; t: number; ant: number }>(`SELECT count(*) FILTER (WHERE g.fecha >= ${mes})::int AS n, coalesce(sum(g.total) FILTER (WHERE g.fecha >= ${mes}), 0)::float AS t,
      coalesce(sum(g.total) FILTER (WHERE g.fecha >= ${mes} - interval '1 month' AND g.fecha <= current_date - interval '1 month'), 0)::float AS ant
    FROM contabilidad.gastos g WHERE ${VIVO} AND coalesce(g.estado, '') <> 'anulado' AND g.fecha >= ${mes} - interval '1 month' AND g.fecha <= current_date`);
  const por = await sel<{ k: string; t: number }>(`SELECT coalesce(c.nombre, 'Sin concepto') AS k, sum(g.total)::float AS t FROM contabilidad.gastos g LEFT JOIN contabilidad.conceptos c ON c.id = g.concepto_id
    WHERE ${VIVO} AND coalesce(g.estado, '') <> 'anulado' AND g.fecha >= ${mes} AND g.fecha <= current_date GROUP BY 1 ORDER BY 2 DESC LIMIT 6`);
  const ult = await sel<GxUltimo>(`SELECT g.id::int AS id, coalesce(nullif(g.numero, ''), 'G-' || lpad(coalesce(g.numero_secuencial, g.id)::text, 5, '0')) AS numero, g.fecha::text AS fecha,
      coalesce(g.proveedor, '') AS proveedor, coalesce(g.total, 0)::float AS total, coalesce(g.estado, 'pendiente') AS estado, coalesce(c.nombre, '') AS concepto,
      coalesce(nullif(g.comprobante, ''), g.comprobante_path) IS NOT NULL AS foto, coalesce(g.origen_captura, 'manual') AS via, g.asiento_id IS NOT NULL AS contab
    FROM contabilidad.gastos g LEFT JOIN contabilidad.conceptos c ON c.id = g.concepto_id WHERE ${VIVO} ORDER BY g.id DESC LIMIT 8`);
  const [foto, texto] = [await iaGx('foto'), await iaGx('texto')];
  return { diario_listo: (await cfgNum('diario_gastos_id', 0, 0, 1e12)) > 0, ia_foto: foto?.proveedor ?? null, ia_texto: texto?.proveedor ?? null,
    tope: await topeDia(), usadas_hoy: await usadasHoy(q.uid), mes: m!, por_concepto: por, ultimos: ult, conceptos: await conceptosGx(), origenes: await origenesGx(),
    cuenta_general: (await cfgNum('cuenta_gastos_defecto_id', 0, 0, 1e12)) > 0,
    cuentas: await sel<{ id: number; lbl: string }>(`SELECT id::int AS id, coalesce(codigo, '') || ' — ' || nombre AS lbl FROM contabilidad.cuentas
      WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' AND coalesce(permite_movimiento, true) ORDER BY codigo, nombre`),
    centros: await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM contabilidad.centros_costo WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' ORDER BY nombre`),
    puede_crear: puede(q, 'puede_registrar_gasto_express'), puede_reglas: puede(q, 'puede_editar_reglas_gasto') };
}

/** Datos saneados + clasificación + caja/banco sugerido + aviso de NCF repetido (gxRespuesta del CRM). */
async function respuesta(d0: Partial<GxDatos>, texto: string, fuente: GxLectura['fuente'], aviso: string | null, token: string | null): Promise<GxLectura> {
  const conceptos = await conceptosGx(), d = sanear(d0);
  const cl = await clasificar(d.proveedor, d.rnc, `${d.descripcion} ${texto}`, d.concepto_id, conceptos);
  const dup = d.ncf ? await uno<{ id: number; fecha: string; total: number }>(`SELECT id::int AS id, fecha::text AS fecha, total::float AS total FROM contabilidad.gastos
      WHERE ncf = :ncf AND deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' AND coalesce(estado, '') <> 'anulado' AND (:rnc = '' OR coalesce(rnc, '') IN ('', :rnc)) LIMIT 1`, { ncf: d.ncf, rnc: d.rnc }) : null;
  return { token, fuente, aviso, datos: d, clasificacion: cl, origen_sugerido: origenSugerido(await origenesGx(), d.metodo_pago, d.total, `${texto} ${d.proveedor}`),
    duplicado: dup ? `Ojo: ese NCF ya está en el gasto #${dup.id} del ${dup.fecha} (${dinero(dup.total)}).` : null };
}

export async function leerGx(q: Quien, b: Buffer, p: Peticion): Promise<GxLectura> {
  exigir(q, 'puede_registrar_gasto_express', 'No tienes permiso para registrar gastos.');
  const t = await guardarTemporal(q.uid, b);
  const vacio = (aviso: string): GxLectura => ({ token: t.token, fuente: 'ninguna', datos: null, clasificacion: null, origen_sugerido: null, duplicado: null, aviso });
  const ia = await iaGx('foto');
  if (!ia) return vacio('Sin IA: se leerá en tu teléfono.');
  const tope = await topeDia();
  if ((await usadasHoy(q.uid)) >= tope) return vacio(tope > 0 ? `Llegaste al tope de ${tope} lecturas con IA por hoy. Se leerá en tu teléfono.` : 'La lectura con IA está en 0 por día. Se leerá en tu teléfono.');
  let d: Record<string, unknown>, con: string;
  try {
    const l = await llamarGx(q.uid, ia, promptSistema(await conceptosGx()), `Lee este comprobante y registra el gasto. Hoy es ${hoyRD()}.`, { mime: t.mime, b64: t.datos.toString('base64') });
    d = l.r.datos; con = l.c.proveedor;
  } catch (e) {
    return vacio(e instanceof HttpError ? `${e.message} Se leerá en tu teléfono.` : 'La IA no respondió bien. Se leerá en tu teléfono.');
  }
  await registrarLog(q.uid, 'gasto_express_ia', 'tesoreria', `Leyó un comprobante con IA (${con})`, p);
  return respuesta(d as Partial<GxDatos>, '', 'ia', d.es_comprobante === false ? 'No parece un comprobante. Revisa los datos o toma otra foto.' : null, t.token);
}

export async function interpretarGx(q: Quien, i: Record<string, unknown>, p: Peticion): Promise<GxLectura> {
  exigir(q, 'puede_registrar_gasto_express', 'No tienes permiso para registrar gastos.');
  const modo = (['voz', 'texto', 'ocr'] as const).find((x) => x === i.modo) ?? 'texto', tk = s(i.token) || null;
  const txt = s(i.texto).trim().slice(0, modo === 'ocr' ? 4000 : 600);
  if (txt.length < 3) throw err('No se entendió nada. Intenta de nuevo.');
  const ia = modo === 'ocr' ? null : await iaGx('texto');
  if (ia && (await usadasHoy(q.uid)) < (await topeDia())) {
    try {
      const { r: { datos: d }, c } = await llamarGx(q.uid, ia, promptSistema(await conceptosGx()), `Hoy es ${hoyRD()} (${DIAS[new Date(`${hoyRD()}T12:00:00Z`).getUTCDay()]}). La persona ${modo === 'voz' ? 'dictó' : 'escribió'} este gasto:\n«${txt}»`, null);
      await registrarLog(q.uid, 'gasto_express_ia', 'tesoreria', `Interpretó un gasto ${modo === 'voz' ? 'dictado' : 'escrito'} con IA (${c.proveedor})`, p);
      return respuesta(d as Partial<GxDatos>, txt, 'ia', null, tk);
    } catch (e) {
      return respuesta(leerTexto(txt), txt, 'local', `${e instanceof HttpError ? e.message : 'La IA no respondió bien.'} Se usó el lector integrado.`, tk);
    }
  }
  return respuesta(leerTexto(txt, modo === 'ocr'), modo === 'ocr' ? '' : txt, 'local', modo === 'ocr' ? 'Leído en tu teléfono: revisa bien los montos.' : null, tk);
}

export async function clasificarGx(q: Quien, i: Record<string, unknown>) {
  exigir(q, 'puede_registrar_gasto_express', 'No tienes permiso para registrar gastos.');
  return { clasificacion: await clasificar(s(i.proveedor).slice(0, 100), s(i.rnc), s(i.texto).slice(0, 300), 0, await conceptosGx()) };
}

export async function descartarGx(q: Quien, i: Record<string, unknown>) {
  exigir(q, 'puede_registrar_gasto_express', 'No tienes permiso para registrar gastos.');
  await descartarTemporal(q.uid, s(i.token));
  return { ok: true };
}

export async function reglasGx(q: Quien): Promise<{ reglas: GxRegla[] }> {
  exigir(q, 'puede_usar_gasto_express', 'No tienes permiso para Gasto Express.');
  return { reglas: await sel<GxRegla>(`SELECT r.id::int AS id, r.palabra, r.concepto_id::int AS concepto_id, coalesce(c.nombre, '') AS concepto FROM contabilidad.gasto_reglas r
    LEFT JOIN contabilidad.conceptos c ON c.id = r.concepto_id WHERE r.deleted_at IS NULL ORDER BY r.palabra`) };
}

export async function reglaGuardarGx(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_reglas_gasto', 'No tienes permiso para cambiar las reglas.');
  const pal = norm(s(i.palabra)).trim().slice(0, 80), cid = Number(i.concepto_id) || 0;
  if (pal.length < 3) throw err('La palabra debe tener al menos 3 letras.');
  const c = await uno<{ nombre: string }>(`SELECT nombre FROM contabilidad.conceptos WHERE id = :cid AND deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`, { cid });
  if (!c) throw err('Elige un concepto válido.');
  const ya = await uno(`UPDATE contabilidad.gasto_reglas SET concepto_id = :cid WHERE palabra = :pal AND deleted_at IS NULL RETURNING id`, { cid, pal });
  if (!ya) await ej(`INSERT INTO contabilidad.gasto_reglas (palabra, concepto_id, creado_por, creado_en, veces) VALUES (:pal, :cid, :u, now(), 0)`, { pal, cid, u: q.uid });
  await registrarLog(q.uid, 'gasto_regla', 'tesoreria', `Regla de gastos: «${pal}» → ${c.nombre}`, p);
  return { mensaje: 'Regla guardada.' };
}

export async function reglaBorrarGx(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_reglas_gasto', 'No tienes permiso para cambiar las reglas.');
  const id = Number(i.id) || 0, r = await uno<{ palabra: string }>(`UPDATE contabilidad.gasto_reglas SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL RETURNING palabra`, { id, u: q.uid });
  if (!r) throw err('Esa regla ya no existe.', 404, 'no_encontrado');
  await registrarLog(q.uid, 'gasto_regla', 'tesoreria', `Borró la regla de gastos «${r.palabra}»`, p, { referencia: id });
  return { mensaje: 'Regla borrada.' };
}
