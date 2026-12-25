import { createHash } from 'node:crypto';
import { ej, uno } from './pg';
import { HttpError } from './http';

/**
 * fin-14b · Idempotencia (migración 094). La web manda una clave única por envío (`Idempotency-Key`, lib/api.ts de la web).
 * La primera vez se hace la acción y se guarda su respuesta; si la misma clave vuelve (doble clic, la red que reintenta,
 * el token renovado), se devuelve esa respuesta y no se registra dos veces la factura, el cobro, el pago ni su asiento.
 * Sin clave (scripts viejos) la acción se hace como antes. Si la acción falla, la clave se libera para reintentar.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function idempotente<T>(req: Request, uid: number, accion: string, cuerpo: unknown, hacer: () => Promise<T>): Promise<T> {
  const clave = req.headers.get('idempotency-key');
  if (!clave) return hacer();
  if (!UUID.test(clave)) throw new HttpError(400, 'La clave del envío no es válida. Recarga la página e inténtalo de nuevo.', 'idempotencia');
  const huella = createHash('sha256').update(JSON.stringify(cuerpo ?? null)).digest('hex');
  const nueva = await uno(`INSERT INTO seguridad.idempotencia (usuario_id, clave, accion, huella) VALUES (:u, :k, :a, :h)
    ON CONFLICT DO NOTHING RETURNING 1 AS ok`, { u: uid, k: clave, a: accion, h: huella });
  if (!nueva) return repetida<T>(uid, clave, accion, huella);
  if (Math.random() < 0.01) void ej(`DELETE FROM seguridad.idempotencia WHERE creado_en < now() - interval '7 days'`).catch(() => undefined);
  let r: T;
  try { r = await hacer(); } catch (e) {
    await ej(`DELETE FROM seguridad.idempotencia WHERE usuario_id = :u AND clave = :k`, { u: uid, k: clave }).catch(() => undefined);
    throw e;
  }
  const guardable = !(r instanceof Response);
  await ej(`UPDATE seguridad.idempotencia SET estado = 'hecho', respuesta = :r::jsonb, terminado_en = now() WHERE usuario_id = :u AND clave = :k`,
    { u: uid, k: clave, r: guardable ? JSON.stringify(r ?? null) : null });
  return r;
}

/** La clave ya llegó antes: la misma respuesta si terminó, o «en curso» si la primera todavía se está registrando. */
async function repetida<T>(uid: number, clave: string, accion: string, huella: string): Promise<T> {
  const y = await uno<{ accion: string; huella: string; estado: string; respuesta: T | null }>(`SELECT accion, huella, estado, respuesta
    FROM seguridad.idempotencia WHERE usuario_id = :u AND clave = :k`, { u: uid, k: clave });
  if (!y) throw new HttpError(409, 'El envío anterior falló. Inténtalo de nuevo.', 'idempotencia');
  if (y.accion !== accion || y.huella !== huella) throw new HttpError(422, 'Esta clave de envío ya se usó con otros datos. Recarga la página e inténtalo de nuevo.', 'idempotencia');
  if (y.estado !== 'hecho') throw new HttpError(409, 'Esta operación ya se está registrando. Espera unos segundos y recarga para ver si quedó.', 'idempotencia');
  if (y.respuesta === null) throw new HttpError(409, 'Esta operación ya se registró. Recarga la página para verla.', 'idempotencia');
  return y.respuesta;
}
