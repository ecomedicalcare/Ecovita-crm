import { createHash } from 'node:crypto';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { encolar } from './cola';

/**
 * Sello diario de la bitácora (Nivel 7 de la auditoría de seguridad, aprobado por Carlos el 1-ene-2027). La tarea
 * programada guarda la huella de las filas hasta ayer, encadenada con la anterior, y vuelve a calcular las de los últimos
 * sellos. Si una no cuadra, alguien cambió o borró filas por fuera de Ecognia y sale un aviso de seguridad.
 */
export interface Sello { hasta: string; desde: string | null; filas: number; anterior: string; huella: string }
/** Sellos que se vuelven a comprobar cada día. */
const REVISA = 30;
const ZONA = 'America/Santo_Domingo';

export const huellaDe = (s: Omit<Sello, 'huella'>, contenido: string) =>
  createHash('sha256').update(`${s.anterior}|${s.desde ?? ''}|${s.hasta}|${s.filas}|${contenido}`).digest('hex');

/** La cadena no tiene huecos: cada sello apunta a la huella del que va antes. */
export const cadenaRota = (sellos: Sello[]): string | null => sellos.find((s, i) => i > 0 && s.anterior !== sellos[i - 1]!.huella)?.hasta ?? null;

/** Cuántas filas hay en el tramo y la huella de todas, en orden. La fecha va en segundos, para que no dependa de la zona de la conexión. */
async function resumen(desde: string | null, hasta: string, c?: Cliente) {
  return (await uno<{ filas: number; contenido: string }>(`SELECT count(*)::int AS filas, coalesce(encode(sha256(string_agg(sha256(convert_to(
      jsonb_build_array(a.id, a.usuario_id, a.modulo, a.accion, a.descripcion, a.referencia_id, a.antes, a.despues, a.ip, a.agente, extract(epoch FROM a.creado_en), a.deleted_at IS NULL)::text, 'UTF8')), ''::bytea ORDER BY a.id)), 'hex'), '') AS contenido
    FROM sistema.auditoria a WHERE a.creado_en < ((:hasta::date + 1)::timestamp AT TIME ZONE '${ZONA}')
      AND (:desde::date IS NULL OR a.creado_en >= (:desde::date::timestamp AT TIME ZONE '${ZONA}'))`, { desde, hasta }, c))!;
}

/** Sella hasta ayer (desde la 1 a. m., para que nada quede a medias) y comprueba los últimos sellos. Una vez al día. */
export async function sellarBitacora(): Promise<{ sellado: string | null; alterado: string | null }> {
  const sellado = await tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(4182)');
    const t = (await uno<{ ayer: string; lista: boolean; desde: string | null; anterior: string | null; hecho: boolean }>(`SELECT d.ayer::text AS ayer, d.hora >= 1 AS lista,
        (s.hasta + 1)::text AS desde, s.huella AS anterior, coalesce(s.hasta >= d.ayer, false) AS hecho
      FROM (SELECT (now() AT TIME ZONE '${ZONA}')::date - 1 AS ayer, extract(hour FROM now() AT TIME ZONE '${ZONA}') AS hora) d
      LEFT JOIN LATERAL (SELECT hasta, huella FROM sistema.auditoria_sellos ORDER BY hasta DESC LIMIT 1) s ON true`, {}, c))!;
    if (!t.lista || t.hecho) return null;
    const r = await resumen(t.desde, t.ayer, c), s = { hasta: t.ayer, desde: t.desde, filas: r.filas, anterior: t.anterior ?? '' };
    await ej('INSERT INTO sistema.auditoria_sellos (hasta, desde, filas, anterior, huella) VALUES (:hasta, :desde, :filas, :anterior, :huella)', { ...s, huella: huellaDe(s, r.contenido) }, c);
    return t.ayer;
  });
  return { sellado, alterado: sellado ? await comprobar() : null };
}

async function comprobar(): Promise<string | null> {
  const sellos = (await sel<Sello>(`SELECT hasta::text AS hasta, desde::text AS desde, filas, anterior, huella FROM sistema.auditoria_sellos ORDER BY hasta DESC LIMIT ${REVISA}`)).reverse();
  let malo = cadenaRota(sellos);
  for (const s of sellos) {
    if (malo) break;
    const r = await resumen(s.desde, s.hasta);
    if (huellaDe({ ...s, filas: r.filas }, r.contenido) !== s.huella) malo = s.hasta;
  }
  if (malo) await encolar({ eventoId: `bitacora-alterada:${malo}`, tema: 'seguridad', irregular: true, titulo: '🚨 La bitácora fue alterada',
    cuerpo: `El sello del ${malo} no cuadra: alguien cambió o borró registros por fuera de Ecognia. Sigue la guía de incidentes y no borres nada.`, url: '/configuracion/seguridad?s=bitacora' });
  return malo;
}
