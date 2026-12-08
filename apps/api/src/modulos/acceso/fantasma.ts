import { uno } from '@/lib/pg';
import { intentos, permitir } from '@/lib/limites';
import { politica } from './politica';

export { normalizarUsuario } from './huellas';

/**
 * Seguridad S4 (8-dic-2026): un usuario que no existe se «bloquea» igual que uno real. Antes, el aviso de bloqueo solo
 * salía con cuentas que existen, y bastaba con fallar 5 veces para saber si un usuario o un correo estaba registrado.
 * Se cuenta en seguridad.limites por el usuario normalizado; los textos son los mismos que los de una cuenta real.
 */
export const avisoBloqueoNuevo = (min: number) => `Demasiados intentos fallidos. Por seguridad, el acceso queda bloqueado ${min} minutos.`;
export const avisoBloqueado = (min: number) =>
  `Por seguridad, el acceso está bloqueado temporalmente. Intenta de nuevo en ${min} minuto(s) o usa «¿Olvidaste tu contraseña?».`;


export type Fantasma = { codigo: 'bloqueada'; error: string; recien: boolean } | null;

/** Antes de responder «incorrectos» a un usuario que no existe: ¿ya está «bloqueado» o lo bloquea este fallo? */
export async function fallarFantasma(usuario: string): Promise<Fantasma> {
  const pol = await politica();
  const k = `login-x:${usuario.toLowerCase()}`;
  const bloq = await uno<{ seg: number }>(
    `SELECT ceil(extract(epoch FROM creado_en + make_interval(secs => :s) - now()))::int AS seg FROM seguridad.limites
      WHERE clave = :kb AND creado_en > now() - make_interval(secs => :s) ORDER BY creado_en DESC LIMIT 1`,
    { kb: `${k}:bloq`, s: pol.bloqueoSeg },
  ).catch(() => undefined);
  if (bloq) return { codigo: 'bloqueada', error: avisoBloqueado(Math.max(1, Math.ceil(Number(bloq.seg) / 60))), recien: false };

  await permitir(k, 1_000_000, 86_400);
  if ((await intentos(k, 86_400)) < pol.maxIntentos) return null;
  await permitir(`${k}:bloq`, 1_000_000, pol.bloqueoSeg);
  return { codigo: 'bloqueada', error: avisoBloqueoNuevo(Math.max(1, Math.round(pol.bloqueoSeg / 60))), recien: true };
}
