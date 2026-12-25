import { esLadoPacs, LADO_PACS, type LadoPacs } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, type Entrada, type Quien } from '../comun';

/**
 * pacs-m1 (Carlos, 19-dic-2026; auditoría docs/auditoria/pacs-flujo.md).
 * - PAC-2 (I5/F3): con el informe firmado no se suben, cambian ni quitan imágenes o collages, ni se cambia el lado: el
 *   envío y el portal llevan exactamente lo que el médico vio al firmar. Para cambiarlo se re-edita el informe (queda
 *   una versión nueva con su motivo).
 * - PAC-7 (F2): el lado del estudio.
 */
export async function exigirSinFirma(estudioId: number, que: string, c?: Cliente) {
  const f = await uno(`SELECT 1 FROM pacs.informes WHERE estudio_id = :e AND deleted_at IS NULL AND estado_informe = 'final' LIMIT 1`, { e: estudioId }, c);
  if (f) throw err(`El informe de este estudio está firmado: ${que} cambiaría lo que el médico firmó. Usa «Re-editar informe firmado» y vuelve a firmar (queda una versión nueva con su motivo).`, 409, 'firmado');
}

/**
 * Ids de las imágenes y collages de la versión firmada vigente; null si el informe no está firmado. En los firmados
 * antes de pacs-m1 (sin lista guardada), los subidos hasta la firma (pacs-e1, PAC-15/18: lo mismo que manda el correo).
 */
export async function archivosFirmados(estudioId: number): Promise<number[] | null> {
  const v = await uno<{ a: number[] | null; f: string | null }>(`SELECT (SELECT v.archivos FROM pacs.informes_versiones v WHERE v.informe_id = i.id
      AND v.deleted_at IS NULL AND v.version = coalesce(i.version, 1) ORDER BY v.id DESC LIMIT 1) AS a, i.firmado_en::text AS f
    FROM pacs.informes i WHERE i.estudio_id = :e AND i.deleted_at IS NULL AND i.estado_informe = 'final' ORDER BY i.id DESC LIMIT 1`, { e: estudioId });
  if (!v) return null;
  if (v.a) return v.a.map(Number);
  if (!v.f) return null;
  const r = await sel<{ id: number }>('SELECT id::int FROM pacs.archivos WHERE estudio_id = :e AND deleted_at IS NULL AND creado_en <= :f::timestamptz', { e: estudioId, f: v.f });
  return r.map((x) => Number(x.id));
}

export const ladoDe = (v: unknown): LadoPacs | null => (esLadoPacs(v) ? v : null);

export async function guardarLado(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para editar el estudio.');
  const e = await uno<{ id: number; numero: string; lado: string | null }>(`SELECT id::int, numero_estudio AS numero, lado FROM pacs.estudios
    WHERE id = :id AND deleted_at IS NULL`, { id: id(i.estudio_id) });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  if (s(i.lado) && !esLadoPacs(i.lado)) throw err('Lado inválido.');
  const lado = ladoDe(i.lado);
  if (lado === ladoDe(e.lado)) return { ok: true, lado, msg: 'Sin cambios.' };
  await exigirSinFirma(e.id, 'cambiar el lado');
  await ej('UPDATE pacs.estudios SET lado = :l, actualizado_por = :u WHERE id = :id', { l: lado, u: q.uid, id: e.id });
  await log(q, 'pacs_lado', `Estudio ${e.numero}: lado ${lado ? LADO_PACS[lado].l.toLowerCase() : 'no aplica'}`, p, e.id);
  // PAC-11: la hoja de contacto de un collage ya guardado lleva el lado escrito; se avisa para rehacerla
  const cols = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM pacs.archivos WHERE estudio_id = :id AND deleted_at IS NULL
    AND (coalesce(nombre_archivo, '') LIKE 'collage_%' OR coalesce(anotacion, '') LIKE '%"tipo":"collage"%')`, { id: e.id }))?.n ?? 0);
  return { ok: true, lado, msg: 'Lado guardado.',
    aviso: cols ? `Hay ${cols === 1 ? '1 collage guardado' : `${cols} collages guardados`} con el lado anterior: vuelve a guardarlos para que la hoja muestre el lado nuevo.` : null };
}
