import { ej, sel } from '@/lib/pg';
import { claveDe, limpiar } from '../eco/registro';

/** eco-8 · Lo que pasó en la recepcionista, sin decir quién. La pregunta, solo si no la supo y ya limpia. */
export type TipoUso = 'respuesta' | 'no_entendida' | 'emergencia' | 'mensaje' | 'reserva';
let cuenta = 0;
export async function anotarUso(tipo: TipoUso, tema: string | null = null, texto = '', conIa = false): Promise<void> {
  try {
    const limpia = tipo === 'no_entendida' ? await limpiar(texto) : null;
    await ej('INSERT INTO sistema.recepcion_uso (tipo, tema, pregunta, clave, con_ia) VALUES (:tipo, :tema, :p, :k, :ia)', { tipo, tema, ia: conIa, p: limpia, k: limpia ? claveDe(limpia) : null });
    if (++cuenta % 50 === 0) await ej(`DELETE FROM sistema.recepcion_uso WHERE creado_en < now() - interval '90 days'`);
  } catch (e) {
    // Anotar nunca impide contestar
    console.error('[recepcion] no se pudo anotar', (e as Error).message);
  }
}

export interface RespuestaGuardada { id: number; pregunta: string; respuesta: string }
let guardadas: { en: number; filas: RespuestaGuardada[] } | null = null;
/** Las respuestas de la clínica; se releen cada minuto para que otro proceso las vea. */
export async function respuestasGuardadas(): Promise<RespuestaGuardada[]> {
  if (guardadas && Date.now() - guardadas.en < 60_000) return guardadas.filas;
  try {
    guardadas = { en: Date.now(), filas: await sel<RespuestaGuardada>('SELECT id::int, pregunta, respuesta FROM sistema.recepcion_respuestas WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 300') };
  } catch {
    guardadas = { en: Date.now(), filas: guardadas?.filas ?? [] };
  }
  return guardadas.filas;
}
export const olvidarRespuestas = () => { guardadas = null; };
