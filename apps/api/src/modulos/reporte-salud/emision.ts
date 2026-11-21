import { randomBytes } from 'node:crypto';
import { FILTROS_RS0, tienePermiso, type FiltrosRs } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { firmaMedico } from '../evaluaciones/form';
import { calcular, umbralesRs, type Quien } from './servicio';

/**
 * Reportes de salud EMITIDOS (M5 + M6, reporte-salud-2; migración 031). Emitir = fijar lo que se reporta: filtros y modo,
 * un resumen, las recomendaciones que el médico revisó o editó y el médico que firma; recibe código RS-AAAA-NNNNN y un
 * token para el QR de verificación pública. El PDF se arma de nuevo con lo guardado (con las mismas recomendaciones).
 * Permiso: puede_descargar_reporte_salud. En modo «Para la empresa» exige el mínimo de personas.
 */
type Fila = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v));
const exigirPdf = (q: Quien) => { if (!tienePermiso(q.claims.permisos, q.claims.rol, 'puede_descargar_reporte_salud')) throw new HttpError(403, 'No tienes permiso para emitir el reporte de salud.', 'sin_permiso'); };

export async function emitirRs(q: Quien, c: Fila, p: Peticion) {
  exigirPdf(q);
  const f: FiltrosRs = { ...FILTROS_RS0, ...(c.filtros as Partial<FiltrosRs>) };
  const u = await umbralesRs(), r = await calcular(f);
  if (!r.datos.total) throw new HttpError(400, 'No hay evaluaciones en este filtro.', 'vacio');
  if (f.modo === 'empresa' && r.datos.total < u.minimo) throw new HttpError(400, `Se necesitan al menos ${u.minimo} evaluados para el reporte a la empresa.`, 'minimo');
  const medico = Number(c.medico_id) || null;
  if (medico && !(await uno(`SELECT 1 AS x FROM clinico.medicos WHERE id = :id AND coalesce(activo, true) AND deleted_at IS NULL`, { id: medico }))) throw new HttpError(400, 'El médico elegido no está activo.', 'medico');
  const recs = (Array.isArray(c.recomendaciones) ? c.recomendaciones : []).map((x) => s(x).trim().slice(0, 600)).filter(Boolean).slice(0, 12);
  const resumen = { total: r.datos.total, indice: r.datos.indice, kpi: r.datos.kpi, empresa: r.empresa?.nombre ?? null };
  const token = randomBytes(16).toString('hex');
  const fila = await tx(async (t) => {
    await t.query("SELECT pg_advisory_xact_lock(hashtext('ocupacional.reportes_salud.codigo'))");
    const anio = new Date().getFullYear();
    const n = await uno<{ n: number }>(`SELECT coalesce(max(nullif(split_part(codigo, '-', 3), '')::int), 0)::int AS n FROM ocupacional.reportes_salud WHERE codigo LIKE :pre`, { pre: `RS-${anio}-%` }, t);
    const codigo = `RS-${anio}-${String((n?.n ?? 0) + 1).padStart(5, '0')}`;
    return uno<{ id: number; codigo: string }>(`INSERT INTO ocupacional.reportes_salud (codigo, empresa_id, modo, filtros, resumen, recomendaciones, medico_id, qr_token, emitido_por)
      VALUES (:codigo, :emp, :modo, :f::jsonb, :res::jsonb, :rec::jsonb, :med, :tok, :yo) RETURNING id::int, codigo`,
      { codigo, emp: f.empresa || null, modo: f.modo, f: JSON.stringify(f), res: JSON.stringify(resumen), rec: JSON.stringify(recs.length ? recs : r.datos.recomendaciones), med: medico, tok: token, yo: q.uid }, t);
  });
  await registrarLog(q.uid, 'emitir', 'reporte_salud', `Reporte de salud ${fila!.codigo} emitido (${f.modo}, ${r.datos.total} evaluado(s)${r.empresa ? `, ${r.empresa.nombre}` : ''})`, p, { referencia: fila!.id });
  return { id: fila!.id, codigo: fila!.codigo, mensaje: `Reporte ${fila!.codigo} emitido.` };
}

/** Un reporte emitido con lo que hace falta para rearmar su PDF (filtros, recomendaciones y el médico con firma y sello). */
export async function emitidoRs(id: number) {
  const r = await uno<Fila>(`SELECT r.id::int, r.codigo, r.filtros, r.recomendaciones, r.qr_token, r.medico_id::int AS mid, r.anulado_en,
      to_char(r.emitido_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) AS mn, coalesce(m.sexo, 'M') AS ms, coalesce(m.exequatur, '') AS mexe, coalesce(m.cmd, '') AS mcmd,
      coalesce(es.nombre, '') AS mesp
    FROM ocupacional.reportes_salud r LEFT JOIN clinico.medicos m ON m.id = r.medico_id LEFT JOIN clinico.especialidades es ON es.id = m.especialidad_id
    WHERE r.id = :id AND r.deleted_at IS NULL`, { id });
  if (!r) throw new HttpError(404, 'Reporte emitido no encontrado.', 'no_encontrado');
  if (r.anulado_en) throw new HttpError(410, 'Ese reporte fue anulado.', 'anulado');
  const fm = r.mid ? await firmaMedico(Number(r.mid)).catch(() => null) : null;
  return {
    filtros: { ...FILTROS_RS0, ...(r.filtros as Partial<FiltrosRs>) }, recomendaciones: (r.recomendaciones as string[]) ?? [],
    emision: { id: Number(r.id), codigo: s(r.codigo), token: s(r.qr_token), fecha: s(r.fecha),
      medico: r.mid ? { nombre: `${r.ms === 'F' ? 'Dra.' : 'Dr.'} ${s(r.mn)}`, especialidad: s(r.mesp), exequatur: s(r.mexe), cmd: s(r.mcmd), firma: fm?.firma ?? null, sello: fm?.sello ?? null, sello_forma: fm?.sello_forma ?? '' } : null },
  };
}

/** Los emitidos (de una empresa o todos), los más recientes primero. */
export async function emitidosRs(empresa: number) {
  return sel(`SELECT r.id::int, r.codigo, r.modo, to_char(r.emitido_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      coalesce((r.resumen->>'total')::int, 0) AS total, r.resumen->'indice' AS indice, r.anulado_en IS NOT NULL AS anulado,
      coalesce(nullif(emp.nombre_comercial, ''), emp.nombre) AS empresa, trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) AS medico
    FROM ocupacional.reportes_salud r LEFT JOIN ocupacional.empresas emp ON emp.id = r.empresa_id LEFT JOIN clinico.medicos m ON m.id = r.medico_id
    WHERE r.deleted_at IS NULL ${empresa ? 'AND r.empresa_id = :e' : ''} ORDER BY r.emitido_en DESC LIMIT 50`, { e: empresa });
}

export async function anularRs(q: Quien, c: Fila, p: Peticion) {
  exigirPdf(q);
  const id = Number(c.id) || 0, motivo = s(c.motivo).trim().slice(0, 300);
  if (motivo.length < 5) throw new HttpError(400, 'Escribe el motivo de la anulación (al menos 5 caracteres).', 'motivo');
  const r = await uno<{ codigo: string }>(`UPDATE ocupacional.reportes_salud SET anulado_en = now(), anulado_por = :yo, motivo_anulacion = :m
    WHERE id = :id AND anulado_en IS NULL AND deleted_at IS NULL RETURNING codigo`, { id, yo: q.uid, m: motivo });
  if (!r) throw new HttpError(404, 'El reporte no existe o ya estaba anulado.', 'no_encontrado');
  await registrarLog(q.uid, 'anular', 'reporte_salud', `Reporte ${r.codigo} anulado: ${motivo}`, p, { referencia: id });
  return { mensaje: `Reporte ${r.codigo} anulado: su QR ya lo muestra como anulado.` };
}

/** Médicos que pueden firmar el reporte. */
export const medicosRs = () => sel(`SELECT m.id::int, trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) AS nombre, coalesce(m.sexo, 'M') AS sexo
  FROM clinico.medicos m WHERE coalesce(m.activo, true) AND m.deleted_at IS NULL ORDER BY m.apellido, m.nombre`);
