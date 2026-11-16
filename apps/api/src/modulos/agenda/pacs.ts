import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { ahoraRd } from './comun';

/**
 * Estudios PACS automáticos desde una cita (pacsAutoCrearEstudiosDesdeCita de api-agenda.php): por cada estudio de la
 * cita cuyo ítem pertenece a una subcategoría con modalidad PACS (ECO, RX, TAC, RMN, OTR) se crea su estudio en
 * `pacs.estudios` («solicitado»), con número MOD-AÑO-000001. Idempotente por (cita, ítem): llamarlo dos veces no
 * duplica. Se llama al completar una cita con paciente y al vincular su paciente. Nunca rompe la acción que lo llama.
 * Mejora: el número se reserva con un candado por prefijo (dos recepcionistas a la vez no repiten número).
 */
const MODALIDADES = ['ECO', 'RX', 'TAC', 'RMN', 'OTR'];

export async function pacsDesdeCita(citaId: number, pacienteId: number, uid: number, p: Peticion): Promise<string[]> {
  if (!citaId || !pacienteId) return [];
  try {
    const lineas = await sel<{ item_id: number; estudio: string | null; modalidad: string }>(`SELECT ce.item_id, ce.estudio, upper(trim(sc.pacs_modalidad)) AS modalidad
        FROM agenda.cita_estudios ce JOIN finanzas.items i ON i.id = ce.item_id JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
       WHERE ce.cita_id = :c AND ce.deleted_at IS NULL AND coalesce(trim(sc.pacs_modalidad), '') <> ''`, { c: citaId });
    const creados: string[] = [];
    for (const l of lineas) {
      if (!MODALIDADES.includes(l.modalidad)) continue;
      const numero = await tx(async (c) => {
        const prefijo = `${l.modalidad}-${ahoraRd().slice(0, 4)}-`;
        await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_numero_${prefijo}` }, c);
        const ya = await uno('SELECT 1 FROM pacs.estudios WHERE cita_id = :c AND item_id = :i AND deleted_at IS NULL LIMIT 1', { c: citaId, i: l.item_id }, c);
        if (ya) return null;
        const n = Number((await uno<{ n: number }>(`SELECT coalesce(max(nullif(regexp_replace(split_part(numero_estudio, '-', 3), '\\D', '', 'g'), '')::bigint), 0) + 1 AS n
            FROM pacs.estudios WHERE numero_estudio LIKE :p`, { p: `${prefijo}%` }, c))?.n ?? 1);
        const num = `${prefijo}${String(n).padStart(6, '0')}`;
        await ej(`INSERT INTO pacs.estudios (numero_estudio, paciente_id, cita_id, item_id, medico_solicitante_texto, modalidad, tipo_estudio, region_anatomica,
            indicacion_clinica, urgente, estado, prioridad, fecha_solicitud, equipo_utilizado, notas_tecnico, creado_por, creado_en, actualizado_en)
          VALUES (:num, :pac, :c, :i, '', :mod, :tipo, '', '', false, 'solicitado', 'normal', now(), '', '', :u, now(), now())`,
        { num, pac: pacienteId, c: citaId, i: l.item_id, mod: l.modalidad, tipo: (l.estudio ?? '').trim() || 'Estudio agendado', u: uid || null }, c);
        return num;
      });
      if (numero) {
        creados.push(numero);
        await registrarLog(uid, 'pacs_auto_crear', 'pacs', `Estudio PACS ${numero} creado automáticamente desde la cita #${citaId}`, p, { referencia: citaId });
      }
    }
    return creados;
  } catch (e) {
    console.error('[pacs] no se pudieron crear los estudios de la cita', citaId, e instanceof Error ? e.message : e);
    return [];
  }
}
