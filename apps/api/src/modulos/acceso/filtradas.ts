import { createHash } from 'node:crypto';
import { env } from '@/lib/env';

/**
 * ¿La contraseña ya salió en una filtración de internet? (N1-04). Se pregunta a Have I Been Pwned, gratis y sin clave:
 * solo salen los 5 primeros caracteres de la huella, nunca la contraseña, el usuario ni el correo. Con «Add-Padding» la
 * respuesta mide siempre parecido y trae líneas de relleno con cuenta 0. Si el servicio no responde, se deja pasar:
 * nadie se queda sin poder cambiar su contraseña por una caída ajena (siguen las demás reglas).
 */
export async function estaFiltrada(pwd: string): Promise<boolean> {
  const base = env().CLAVES_FILTRADAS_URL;
  if (!base) return false;
  const huella = createHash('sha1').update(pwd, 'utf8').digest('hex').toUpperCase();
  try {
    const r = await fetch(`${base}/range/${huella.slice(0, 5)}`, { signal: AbortSignal.timeout(3000), headers: { 'Add-Padding': 'true', 'User-Agent': 'verificador-de-claves' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const resto = huella.slice(5);
    return (await r.text()).split(/\r?\n/).some((l) => {
      const [fin, veces] = l.split(':');
      return fin === resto && Number(veces) > 0;
    });
  } catch (e) {
    console.warn('[contraseña] no se pudo consultar la lista de filtradas:', (e as Error).message);
    return false;
  }
}
