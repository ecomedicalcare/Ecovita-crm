import type { AmbienteEcf } from '@ecovita/shared';
import { abrirP12, type P12 } from './certificado';
import { pedirSemilla, validarSemilla } from './dgii';
import { firmarXml } from './firma';
import { leerSecreto } from './secretos';

/**
 * Certificado y token de la DGII para enviar (fin-5c1). El certificado se abre del resguardo cifrado y el token (válido
 * ~1 hora) se guarda en memoria 50 minutos por ambiente; si la DGII lo rechaza (401), se descarta y se pide otro.
 */
export async function certificadoActual(): Promise<P12> {
  const b = await leerSecreto('certificado');
  if (!b) throw new Error('No hay certificado digital: súbelo en Configuraciones › Finanzas › Facturación electrónica.');
  return abrirP12(b, (await leerSecreto('clave_certificado'))?.toString('utf8') ?? '');
}

const cache = new Map<string, { token: string; hasta: number }>();
export function olvidarToken(base: string, a: AmbienteEcf) { cache.delete(`${base}|${a}`); }

export async function tokenDgii(base: string, a: AmbienteEcf, cert?: P12): Promise<string> {
  const k = `${base}|${a}`, c = cache.get(k);
  if (c && c.hasta > Date.now()) return c.token;
  const p = cert ?? (await certificadoActual());
  const { token } = await validarSemilla(base, a, firmarXml(await pedirSemilla(base, a), p.llave, p.certB64));
  cache.set(k, { token, hasta: Date.now() + 50 * 60_000 });
  return token;
}
