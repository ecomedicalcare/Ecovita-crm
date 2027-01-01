import { SignJWT, jwtVerify } from 'jose';
import { env } from '@/lib/env';
import { HttpError } from '@/lib/http';
import type { Contexto } from '@/lib/auth/guard';

/**
 * N2-03 (auditoría de seguridad): lo que da o quita acceso a otras personas, y lo que saca pacientes en bloque, pide
 * confirmar la contraseña aunque la sesión esté abierta. Vale 10 minutos y solo en esa sesión: el pase lleva la persona y su
 * familia de sesión, la web lo guarda en memoria y lo manda en `X-Confirmacion`.
 */
export const MINUTOS_CONFIRMACION = 10;
const AUDIENCIA = 'ecognia-confirmacion';
const clave = () => new TextEncoder().encode(`${env().JWT_ACCESS_SECRET}:confirmacion`);

export const firmarConfirmacion = (uid: number, familia: string) =>
  new SignJWT({ fam: familia }).setProtectedHeader({ alg: 'HS256' }).setSubject(String(uid)).setAudience(AUDIENCIA)
    .setIssuedAt().setExpirationTime(`${MINUTOS_CONFIRMACION}m`).sign(clave());

/** Lanza 403 `confirmar_identidad` si esta sesión no confirmó su contraseña hace poco. La web abre la ventana y repite. */
export async function exigirConfirmacion(req: Request, ctx: Pick<Contexto, 'usuarioId' | 'claims'>): Promise<void> {
  const pase = req.headers.get('x-confirmacion');
  if (pase && ctx.claims.fam) {
    try {
      const { payload } = await jwtVerify(pase, clave(), { audience: AUDIENCIA, algorithms: ['HS256'] });
      if (Number(payload.sub) === ctx.usuarioId && payload.fam === ctx.claims.fam) return;
    } catch { /* vencido o alterado: se pide otra vez */ }
  }
  throw new HttpError(403, 'Confirma tu contraseña para continuar.', 'confirmar_identidad');
}
