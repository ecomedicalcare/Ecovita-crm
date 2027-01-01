import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import { INICIO_MES } from '../ia/uso';

/** Micrófono de Eco · Los minutos que oye ElevenLabs: se apartan antes de mandar el audio, como las letras de la voz. */
const SUMA = `SELECT coalesce(sum(ms), 0) AS ms FROM sistema.eco_oido_uso WHERE estado <> 'fallo' AND creado_en >= ${INICIO_MES}`;
export const usadoMs = async () => Number((await uno<{ ms: string }>(SUMA))?.ms ?? 0);

export async function apartarMs(uid: number, modelo: string, ms: number, topeMinutos: number): Promise<number> {
  return tx(async (t) => {
    await ej(`SELECT pg_advisory_xact_lock(hashtext('eco_oido_uso'))`, {}, t);
    const u = await uno<{ ms: string }>(SUMA, {}, t);
    if (Number(u?.ms ?? 0) + ms > topeMinutos * 60_000) throw new HttpError(429, 'ElevenLabs llegó a su tope de minutos de este mes.', 'oido_tope');
    return Number((await uno<{ id: number }>('INSERT INTO sistema.eco_oido_uso (usuario_id, modelo, ms) VALUES (:uid, :modelo, :ms) RETURNING id', { uid, modelo, ms }, t))?.id);
  });
}
/** Lo que no contestó pudo cobrarse: se deja contado. Lo que rechazó, no. */
export const cerrarMs = (id: number, estado: 'hecho' | 'fallo', motivo: string | null = null) =>
  ej('UPDATE sistema.eco_oido_uso SET estado = :estado, motivo = :motivo WHERE id = :id', { id, estado, motivo }).catch(() => 0);
/** Por qué falló la última vez de este mes; `null` si la última salió bien. */
export const ultimaFalla = async () => (await uno<{ motivo: string | null }>(`SELECT motivo FROM sistema.eco_oido_uso WHERE estado <> 'reservado' AND creado_en >= ${INICIO_MES} ORDER BY id DESC LIMIT 1`))?.motivo ?? null;
