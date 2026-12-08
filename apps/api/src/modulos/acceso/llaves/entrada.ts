import { generateAuthenticationOptions, verifyAuthenticationResponse, type AuthenticationResponseJSON } from '@simplewebauthn/server';
import { ej, uno } from '@/lib/pg';
import { permitir } from '@/lib/limites';
import { segLog, type Peticion } from '../registro';
import { firmarReto, gastarReto, type Rp } from './rp';

/**
 * acc-1 · Entrar con una llave de acceso. Sin escribir el usuario: el equipo ofrece las llaves de Ecognia que tiene y
 * la que se elige dice de quién es. La llave ya es dos factores (el equipo + la huella, el rostro o el PIN), así que no
 * se pide el código de 2FA. El bloqueo por contraseñas fallidas no la frena: frena a quien adivina la contraseña, no
 * a quien tiene la llave. La cuenta desactivada, borrada o pendiente sí.
 */
export type ResultadoLlave = { ok: true; uid: number } | { ok: false; error: string };

const NO = { ok: false as const, error: 'No se pudo entrar con la llave. Vuelve a intentarlo o entra con tu contraseña.' };

export async function opcionesEntrada(rp: Rp, p: Peticion) {
  if (!(await permitir(`llave-ent:${p.ip}`, 30, 300))) return { ok: false as const, error: 'Demasiados intentos. Espera unos minutos.' };
  const opciones = await generateAuthenticationOptions({ rpID: rp.id, userVerification: 'required' });
  return { ok: true as const, opciones, reto: await firmarReto('llave-ent', opciones.challenge) };
}

interface Fila {
  id: number;
  usuario_id: number;
  clave_publica: Buffer;
  contador: string;
  transportes: string[];
  nombre: string;
  activo: boolean;
}

export async function entrarConLlave(reto: string, respuesta: unknown, rp: Rp, p: Peticion): Promise<ResultadoLlave> {
  const r = await gastarReto('llave-ent', reto);
  const resp = respuesta as AuthenticationResponseJSON;
  if (!r || typeof resp?.id !== 'string') return NO;
  const f = await uno<Fila>(
    `SELECT l.id, l.usuario_id, l.clave_publica, l.contador, l.transportes, l.nombre, u.activo
       FROM seguridad.llaves_acceso l JOIN seguridad.usuarios u ON u.id = l.usuario_id AND u.deleted_at IS NULL
      WHERE l.credencial_id = :cid AND l.deleted_at IS NULL`,
    { cid: resp.id.slice(0, 1400) },
  );
  if (!f) {
    await segLog('llave_desconocida', 'Intento de entrar con una llave de acceso que no está registrada', null, p);
    return NO;
  }
  let v;
  try {
    v = await verifyAuthenticationResponse({
      response: resp,
      expectedChallenge: r.reto,
      expectedOrigin: rp.origen,
      expectedRPID: rp.id,
      requireUserVerification: true,
      credential: { id: resp.id, publicKey: new Uint8Array(f.clave_publica), counter: Number(f.contador), transports: f.transportes as never },
    });
  } catch {
    v = null; // incluye el contador que retrocede (llave clonada)
  }
  const uid = Number(f.usuario_id);
  if (!v?.verified) {
    await segLog('llave_fallida', `No se pudo verificar la llave «${f.nombre}»`, uid, p);
    return NO;
  }
  if (!f.activo) return { ok: false, error: 'Tu cuenta está desactivada. Contacta al administrador del sistema.' };
  await ej('UPDATE seguridad.llaves_acceso SET contador = :c, ultimo_uso = now() WHERE id = :id', { c: v.authenticationInfo.newCounter, id: f.id });
  return { ok: true, uid };
}
