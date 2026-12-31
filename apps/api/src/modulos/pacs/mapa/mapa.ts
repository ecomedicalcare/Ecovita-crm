import { datosMapaZ, mapaVacio, mensajeMapaInvalido, regionMapa, sistemaVascular, sistemasDelMapa, type DatosMapa, type HabilitaMapa, type MapaPacs, type RegionMapa, type RespMapaPacs, type SistemaVaso } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, texto, type Entrada, type Quien } from '../comun';
import { cobroFila } from '../../clinico/cobroListas';
import { ordenDelMapeo, ordenMapa } from './cobro';

/**
 * map-1 · el mapa vascular de un estudio (plan-pacs-completo §C1 y §C5). Se habilita cuando la orden o la factura del
 * estudio trae el servicio «Mapeo vascular» (Ítems › mapeo_region); si no, el médico puede agregarlo y queda pendiente de
 * cobro (D3). Mismos permisos que el informe. Al firmar el informe se congela; corregir crea otra versión con motivo (I4).
 */
const P = 'puede_informar_pacs';
type Fila = Omit<MapaPacs, 'datos'> & { datos: DatosMapa | string };
const COLS = `id::int, version::int, region, cobro, congelado, datos, to_char(actualizado_en, 'YYYY-MM-DD HH24:MI:SS.US') AS actualizado`;
const leer = (f: Fila | null | undefined): MapaPacs | null => (f ? { ...f, datos: typeof f.datos === 'string' ? (JSON.parse(f.datos) as DatosMapa) : f.datos } : null);
const vigente = async (estudioId: number) => leer(await uno<Fila>(`SELECT ${COLS} FROM pacs.mapas WHERE estudio_id = :e AND deleted_at IS NULL ORDER BY version DESC LIMIT 1`, { e: estudioId }));

/**
 * El servicio de mapeo que trae el estudio. map-6 (Carlos, 31-dic-2026): el mapeo pegado a la línea del Doppler de este
 * estudio (`linea_padre_id`) o el ítem de mapeo del estudio o de su orden. Las facturas de antes de map-6 (sin ningún
 * mapeo pegado) siguen como antes: cualquier línea de mapeo de la factura de la orden.
 */
export async function habilitaMapa(estudioId: number): Promise<HabilitaMapa | null> {
  const f = await sel<{ region: RegionMapa; origen: 'factura' | 'orden'; servicio: string; sis: string | null; sis_dop: string | null }>(`
    WITH e AS (SELECT e.item_id, o.item_id AS o_item, o.factura_id, o.factura_linea_id,
        (SELECT i.vascular_sistema FROM finanzas.items i WHERE i.id = coalesce(e.item_id, o.item_id)) AS sis_dop
      FROM pacs.estudios e LEFT JOIN clinico.ordenes o ON o.id = e.orden_id AND o.estado <> 'anulada' WHERE e.id = :e)
    SELECT i.mapeo_region AS region, 'factura' AS origen, i.nombre AS servicio, i.vascular_sistema AS sis, e.sis_dop, 1 AS o FROM e
      JOIN ventas.lineas l ON l.documento_id = e.factura_id AND l.linea_padre_id = e.factura_linea_id JOIN finanzas.items i ON i.id = l.item_id
      WHERE i.mapeo_region IS NOT NULL
    UNION ALL
    SELECT i.mapeo_region, 'orden', i.nombre, i.vascular_sistema, e.sis_dop, 2 FROM e JOIN finanzas.items i ON i.id IN (e.item_id, e.o_item)
      WHERE i.mapeo_region IS NOT NULL AND i.deleted_at IS NULL
    UNION ALL
    SELECT i.mapeo_region, 'factura', i.nombre, i.vascular_sistema, e.sis_dop, 3 FROM e JOIN ventas.lineas l ON l.documento_id = e.factura_id
      JOIN finanzas.items i ON i.id = l.item_id
      WHERE i.mapeo_region IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ventas.lineas x WHERE x.documento_id = e.factura_id AND x.linea_padre_id IS NOT NULL)
    ORDER BY 6 LIMIT 1`, { e: estudioId });
  const x = f[0];
  return x ? { region: x.region, origen: x.origen, servicio: x.servicio, sistemas: sistemasDelMapa(sistemaVascular(x.sis), sistemaVascular(x.sis_dop)) } : null;
}

/** map-6 (D3 de Carlos: solo avisar): se cobró el mapeo y el estudio todavía no tiene mapa. */
export async function mapaFalta(estudioId: number): Promise<boolean> {
  if (await uno('SELECT 1 AS x FROM pacs.mapas WHERE estudio_id = :e AND deleted_at IS NULL', { e: estudioId })) return false;
  return !!(await habilitaMapa(estudioId));
}

const informeFirmado = async (estudioId: number) =>
  !!(await uno(`SELECT 1 FROM pacs.informes WHERE estudio_id = :e AND deleted_at IS NULL AND estado_informe = 'final' ORDER BY id DESC LIMIT 1`, { e: estudioId }));
async function estudioVivo(estudioId: number) {
  const e = await uno<{ num: string; estado: string }>('SELECT numero_estudio AS num, estado FROM pacs.estudios WHERE id = :id AND deleted_at IS NULL', { id: estudioId });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  if (e.estado === 'cancelado') throw err('El estudio está cancelado. Reábrelo antes de editar su mapa.', 409, 'cancelado');
  return e;
}

export async function obtenerMapa(q: Quien, estudio: unknown): Promise<RespMapaPacs> {
  exigir(puede(q, 'puede_ver_pacs'));
  const e = id(estudio);
  if (!e) throw err('ID de estudio requerido.');
  const [habilita, mapa, firmado, n] = await Promise.all([habilitaMapa(e), vigente(e), informeFirmado(e),
    uno<{ n: number }>('SELECT count(*)::int AS n FROM pacs.mapas WHERE estudio_id = :e AND deleted_at IS NULL', { e })]);
  const om = mapa ? await ordenMapa(e) : null;
  return { habilita, mapa, informeFirmado: firmado, versiones: n?.n ?? 0, cobroMapeo: om ? await cobroFila(om) : null };
}

/** «Empezar el mapa»: con el servicio en la orden, o «Agregar mapeo» sin él (queda pendiente de cobro, D3). */
export async function crearMapa(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para informar estudios.');
  const e = id(i.estudio_id), est = await estudioVivo(e);
  const hab = await habilitaMapa(e);
  const region = (hab?.region ?? s(i.region)) as RegionMapa;
  if (!regionMapa(region)) throw err('Elige la región del mapa.');
  // map-6: con el mapeo pegado a su Doppler, los sistemas los dice el servicio cobrado (no se elige otro)
  const sistemas = hab?.sistemas ?? (Array.isArray(i.sistemas) ? i.sistemas : []).filter((x): x is SistemaVaso => x === 'arterial' || x === 'venoso');
  if (!sistemas.length) throw err('Elige arterial, venoso o ambos.');
  if (!hab && i.sin_orden !== true) throw err('El estudio no trae el servicio «Mapeo vascular». Confirma que lo agregas pendiente de cobro.', 409, 'mapa_sin_orden');
  const r = await tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_mapa_${e}` }, c);
    if (await uno('SELECT 1 FROM pacs.mapas WHERE estudio_id = :e AND deleted_at IS NULL', { e }, c)) throw err('Este estudio ya tiene su mapa.', 409, 'mapa_existe');
    // map-2b: sin el servicio en la orden, el mapeo deja su orden «Por facturar» (Caja y Agenda) y retiene la entrega
    const orden = hab ? null : await ordenDelMapeo(c, e, region, sistemas, est.num, q.uid);
    return uno<{ id: number }>(`INSERT INTO pacs.mapas (estudio_id, region, datos, cobro, orden_id, creado_por, actualizado_por)
      VALUES (:e, :r, :d::jsonb, :c, :o, :u, :u) RETURNING id::int`, { e, r: region, d: JSON.stringify(mapaVacio(region, sistemas, i.fistula === true)), c: hab ? 'orden' : 'pendiente', o: orden, u: q.uid }, c);
  });
  await log(q, 'pacs_mapa_crear', `Mapa vascular del estudio ${est.num} (${regionMapa(region)!.t}${hab ? '' : ', pendiente de cobro'})`, p, e);
  return { ok: true, id: r!.id, msg: hab ? 'Mapa vascular listo para llenar.' : 'Mapa agregado. Queda «Por facturar» en Caja: el informe se entrega cuando se cobre.' };
}

export async function guardarMapa(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para informar estudios.');
  const e = id(i.estudio_id);
  await estudioVivo(e);
  const v = datosMapaZ.safeParse(i.datos);
  if (!v.success) throw err(mensajeMapaInvalido(v.error.issues[0], i.datos));
  const r = await tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_mapa_${e}` }, c);
    const m = await uno<{ id: number; region: string; congelado: boolean; a: string; sis: string[] | null; fav: boolean | null }>(`SELECT id::int, region, congelado,
      to_char(actualizado_en, 'YYYY-MM-DD HH24:MI:SS.US') AS a, ARRAY(SELECT jsonb_array_elements_text(datos->'sistemas')) AS sis, (datos->>'fistula')::boolean AS fav
      FROM pacs.mapas WHERE estudio_id = :e AND deleted_at IS NULL ORDER BY version DESC LIMIT 1`, { e }, c);
    if (!m) throw err('Este estudio todavía no tiene mapa.', 404, 'sin_mapa');
    if (m.congelado) throw err('El mapa se firmó con el informe. Para cambiarlo, crea una nueva versión con su motivo.', 409, 'mapa_congelado');
    if (m.region !== v.data.region) throw err('No se puede cambiar la región de un mapa empezado.');
    if ([...(m.sis ?? [])].sort().join() !== [...v.data.sistemas].sort().join() || !!m.fav !== !!v.data.fistula) throw err('No se pueden cambiar los sistemas ni el mapeo para fístula de un mapa empezado.');
    if (s(i.base) && s(i.base) !== m.a) throw err('Otra persona u otra pestaña guardó este mapa después de que lo abriste. Recarga para ver la última versión.', 409, 'conflicto');
    await ej('UPDATE pacs.mapas SET datos = :d::jsonb, actualizado_por = :u WHERE id = :id', { d: JSON.stringify(v.data), u: q.uid, id: m.id }, c);
    return uno<{ a: string }>(`SELECT to_char(actualizado_en, 'YYYY-MM-DD HH24:MI:SS.US') AS a FROM pacs.mapas WHERE id = :id`, { id: m.id }, c);
  });
  if (i.registrar === true) await log(q, 'pacs_mapa', `Mapa vascular guardado (${v.data.hallazgos.length} hallazgos)`, p, e);
  return { ok: true, base: r?.a ?? '' };
}

/** Corregir un mapa firmado: la versión siguiente parte de la anterior, con su motivo. */
export async function versionMapa(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para informar estudios.');
  const e = id(i.estudio_id), motivo = texto(i.motivo, 255);
  const est = await estudioVivo(e);
  if (motivo.length < 5) throw err('Escribe el motivo de la corrección.');
  // El PDF firmado, el QR y el portal muestran la última versión: no se abre otra con el informe todavía firmado.
  if (await informeFirmado(e)) throw err('Primero corrige el informe; después crea la versión del mapa.', 409, 'informe_firmado');
  const r = await tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_mapa_${e}` }, c);
    const m = await uno<{ id: number; version: number; congelado: boolean }>(`SELECT id::int, version::int, congelado FROM pacs.mapas
      WHERE estudio_id = :e AND deleted_at IS NULL ORDER BY version DESC LIMIT 1`, { e }, c);
    if (!m) throw err('Este estudio todavía no tiene mapa.', 404, 'sin_mapa');
    if (!m.congelado) throw err('El mapa todavía no está firmado: se puede cambiar sin crear otra versión.', 409, 'mapa_abierto');
    return uno<{ v: number }>(`INSERT INTO pacs.mapas (estudio_id, region, version, datos, cobro, orden_id, motivo_version, creado_por, actualizado_por)
      SELECT estudio_id, region, version + 1, datos, cobro, orden_id, :mot, :u, :u FROM pacs.mapas WHERE id = :id RETURNING version::int AS v`, { id: m.id, mot: motivo, u: q.uid }, c);
  });
  await log(q, 'pacs_mapa_version', `Mapa vascular del estudio ${est.num}: versión ${r!.v} (${motivo})`, p, e);
  return { ok: true, version: r!.v, msg: `Versión ${r!.v} del mapa lista para corregir.` };
}
