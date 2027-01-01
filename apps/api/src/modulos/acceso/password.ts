import { verificarPassword } from '@/lib/auth/password';
import { esFraseLarga } from '@ecovita/shared';
import type { Politica } from './politica';
import { estaFiltrada } from './filtradas';

/**
 * Reglas de una contraseña nueva = seg_validar_password() de auth_seguridad.php (devuelve la lista de problemas;
 * vacía = válida): longitud mínima y 72 bytes de bcrypt, mayúsculas y minúsculas, número, especial, sin espacios al
 * borde, lista de comunes, sin usuario / nombre / correo y distinta de la actual. Una frase larga no necesita mayúsculas,
 * números ni símbolos, y la que cumple todo se compara con las filtradas en internet (N1-04).
 */
const COMUNES = ['12345678', '123456789', '1234567890', '123456789a', '12345678a', 'password', 'password1', 'password123', 'contraseña',
  'contrasena', 'contrasena1', 'qwertyuiop', 'qwerty123', 'abc12345', 'abcd1234', '11111111', '00000000', 'iloveyou',
  'admin123', 'administrador', 'superadmin', 'bienvenido', 'bienvenido1', 'ecomedicc', 'ecomedicc1', 'ecomedicc123', 'ecognia', 'ecognia1', 'ecognia123',
  'ecomedical', 'medicina', 'doctor123', 'santodomingo', 'republicadominicana', 'dominicana', 'clave1234', 'cambiame'];

export interface ContextoPassword {
  username?: string;
  email?: string;
  nombre?: string;
  hashActual?: string;
}

export async function validarPassword(pwd: string, pol: Politica, ctx: ContextoPassword = {}): Promise<string[]> {
  const e: string[] = [];
  if ([...pwd].length < pol.pwdMin) e.push(`Debe tener al menos ${pol.pwdMin} caracteres.`);
  if (Buffer.byteLength(pwd, 'utf8') > 72) e.push('Es demasiado larga (máximo 72 caracteres).');
  const frase = esFraseLarga(pwd);
  if (!frase && pol.pwdMayus && (!/\p{Lu}/u.test(pwd) || !/\p{Ll}/u.test(pwd))) e.push('Debe combinar mayúsculas y minúsculas.');
  if (!frase && pol.pwdNum && !/\d/.test(pwd)) e.push('Debe incluir al menos un número.');
  if (!frase && pol.pwdEspecial && !/[^\p{L}\d]/u.test(pwd)) e.push('Debe incluir al menos un carácter especial.');
  if (/^\s|\s$/.test(pwd)) e.push('No puede empezar ni terminar con espacios.');
  const baja = pwd.toLowerCase();
  if (COMUNES.includes(baja) || /^(.)\1+$/u.test(pwd)) e.push('Es una contraseña demasiado común; elige otra.');
  if (pol.pwdSinDatos) {
    const partes = new Set<string>();
    for (const c of ['username', 'email', 'nombre'] as const) {
      let v = (ctx[c] ?? '').trim().toLowerCase();
      if (!v) continue;
      if (c === 'email') v = v.split('@')[0] ?? '';
      for (const t of v.split(/[\s._\-@]+/u)) if ([...t].length >= 4) partes.add(t);
    }
    if ([...partes].some((t) => baja.includes(t))) e.push('No debe contener tu usuario, nombre ni correo.');
  }
  if (ctx.hashActual && (await verificarPassword(pwd, ctx.hashActual))) e.push('Debe ser distinta de tu contraseña actual.');
  if (!e.length && (await estaFiltrada(pwd))) e.push('Esta contraseña ya salió en una filtración de internet; elige otra.');
  return e;
}
