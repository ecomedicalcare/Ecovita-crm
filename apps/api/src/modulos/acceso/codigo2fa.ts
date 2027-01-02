import { ej } from '@/lib/pg';
import { descifrarSecreto } from '@/lib/auth/secreto2fa';
import { avisarUsuario } from './correo';
import { segLog, type Peticion } from './registro';
import { verificarRespaldo, verificarTotp } from './totp';

/** Comprueba y gasta un código: el de la app o uno de respaldo (XXXX-XXXX, un solo uso). null = no sirve. */
export async function gastarCodigo(uid: number, secretoCifrado: string | null, respaldos: string | null, crudo: string): Promise<'app' | 'respaldo' | null> {
  const codigo = crudo.trim(), secreto = descifrarSecreto(secretoCifrado ?? '');
  if (secreto && (await verificarTotp(uid, secreto, codigo))) return 'app';
  if (!respaldos || !/^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/.test(codigo)) return null;
  const restantes = await verificarRespaldo((codigo.length === 8 ? `${codigo.slice(0, 4)}-${codigo.slice(4)}` : codigo).toUpperCase(), respaldos);
  if (restantes === null) return null;
  // Seguridad S3 (8-dic-2026): solo vale si la lista no cambió desde que se leyó. Dos peticiones a la vez con el mismo
  // código ya no entran las dos: la segunda no encuentra la lista vieja y falla.
  const n = await ej('UPDATE seguridad.usuarios SET dosfa_respaldo = :r::jsonb WHERE id = :uid AND dosfa_respaldo::text = :antes', { r: restantes, uid, antes: respaldos });
  return n === 1 ? 'respaldo' : null;
}

/** Queda en la bitácora y se avisa por correo: un código de respaldo usado por otra persona es señal de robo. */
export async function avisarRespaldo(uid: number, p: Peticion, hecho = 'Se inició sesión en tu cuenta') {
  await segLog('2fa_respaldo', 'Usó un código de respaldo de la verificación en dos pasos', uid, p);
  await avisarUsuario(uid, 'Se usó un código de respaldo', 'Código de respaldo utilizado', [
    `${hecho} con uno de tus códigos de respaldo de la verificación en dos pasos.`,
    'Cada código sirve una sola vez. Si te quedan pocos, genera nuevos en tu perfil.',
  ], p);
}
