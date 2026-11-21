import { ej, uno, type Cliente } from '@/lib/pg';

/**
 * Número del estudio MOD-AÑO-000001 (generarNumeroEstudio del CRM). Se reserva con un candado por prefijo dentro de la
 * transacción que crea el estudio, para que dos personas a la vez no repitan número (el CRM podía repetirlo).
 * Lo usan «Nuevo estudio» y los estudios automáticos desde la Agenda.
 */
export async function numeroEstudio(modalidad: string, c: Cliente): Promise<string> {
  const anio = new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 4);
  const prefijo = `${modalidad}-${anio}-`;
  await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_numero_${prefijo}` }, c);
  const n = Number((await uno<{ n: number }>(`SELECT coalesce(max(nullif(regexp_replace(split_part(numero_estudio, '-', 3), '\\D', '', 'g'), '')::bigint), 0) + 1 AS n
      FROM pacs.estudios WHERE numero_estudio LIKE :p`, { p: `${prefijo}%` }, c))?.n ?? 1);
  return `${prefijo}${String(n).padStart(6, '0')}`;
}
