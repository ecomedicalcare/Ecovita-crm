import { cifrar, descifrarCon } from './cifrado';

/**
 * seg-claves (Carlos, 27-dic-2026): las claves de Configuraciones (IA de pago, correo, SMS, WhatsApp, JCE) van cifradas en
 * la base. Formato «cif1:» + base64. Las de antes, sin prefijo, se leen tal cual hasta que el arranque las cifra.
 */
const PREFIJO = 'cif1:';
const bytes = (v: string) => Buffer.from(v.slice(PREFIJO.length), 'base64');

export const guardarSecreto = (claro: string) => (claro === '' ? '' : PREFIJO + cifrar(Buffer.from(claro, 'utf8')).toString('base64'));

/** La clave en claro, o '' si no la abre la clave del servidor: el módulo dice que falta y se vuelve a escribir. */
export function leerSecreto(guardado: string, nombre = ''): string {
  if (!guardado.startsWith(PREFIJO)) return guardado;
  try {
    return descifrarCon(bytes(guardado)).datos.toString('utf8');
  } catch {
    console.error(`[claves] No se pudo leer ${nombre || 'una clave'}: cambió ECF_CLAVE_CIFRADO o JWT_REFRESH_SECRET. Hay que volver a escribirla.`);
    return '';
  }
}

/** Lo que debe quedar en la base, o null si ya está bien (o si no se puede leer: eso no se toca). */
export function porCifrar(guardado: string): string | null {
  if (!guardado.trim()) return null;
  if (!guardado.startsWith(PREFIJO)) return guardarSecreto(guardado);
  try {
    const { datos, vigente } = descifrarCon(bytes(guardado));
    return vigente ? null : guardarSecreto(datos.toString('utf8'));
  } catch {
    return null;
  }
}
