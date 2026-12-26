import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import type { Quien } from '../agenda/comun';
import { INICIO_MES } from './ia-ajustes';

/** eco-9 · Las letras que lee ElevenLabs: se apartan antes de pedir, de una en una, para que varias a la vez no pasen del tope. */
interface Lectura { voz: string; modelo: string; letras: number }

export async function apartarLetras(q: Quien, x: Lectura, tope: number): Promise<number> {
  return tx(async (t) => {
    await ej(`SELECT pg_advisory_xact_lock(hashtext('eco_voz_uso'))`, {}, t);
    const u = await uno<{ letras: string }>(`SELECT coalesce(sum(letras), 0) AS letras FROM sistema.eco_voz_uso WHERE estado <> 'fallo' AND creado_en >= ${INICIO_MES}`, {}, t);
    if (Number(u?.letras ?? 0) + x.letras > tope) throw new HttpError(429, 'ElevenLabs llegó a su tope de este mes.', 'voz_tope');
    const f = await uno<{ id: number }>('INSERT INTO sistema.eco_voz_uso (usuario_id, voz, modelo, letras) VALUES (:uid, :voz, :modelo, :letras) RETURNING id', { uid: q.uid, ...x }, t);
    return Number(f?.id);
  });
}
export const cerrarLetras = (id: number) => ej(`UPDATE sistema.eco_voz_uso SET estado = 'hecho' WHERE id = :id`, { id });
/** ElevenLabs no cobra lo que rechaza; si no hubo respuesta pudo cobrarlo, y lo apartado se deja contado. */
export const fallarLetras = (id: number, cobrado: boolean) => ej(`UPDATE sistema.eco_voz_uso SET estado = :e WHERE id = :id`, { id, e: cobrado ? 'hecho' : 'fallo' }).catch(() => 0);
export const anotarGuardado = (q: Quien, voz: string, modelo: string) =>
  ej(`INSERT INTO sistema.eco_voz_uso (usuario_id, voz, modelo, estado) VALUES (:uid, :voz, :modelo, 'guardado')`, { uid: q.uid, voz, modelo }).catch(() => 0);
