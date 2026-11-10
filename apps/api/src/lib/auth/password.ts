import bcrypt from 'bcryptjs';

/**
 * PHP `password_hash()` genera bcrypt con prefijo `$2y$`. Es el mismo algoritmo que `$2b$`,
 * así que se normaliza el prefijo antes de comparar con bcryptjs.
 */
export function verificarPassword(plano: string, hash: string): Promise<boolean> {
  const normal = hash.startsWith('$2y$') ? `$2b$${hash.slice(4)}` : hash;
  return bcrypt.compare(plano, normal);
}

/**
 * Hash con el formato de PHP (seg_hash: bcrypt costo 12, prefijo `$2y$`), así el CRM lo reconoce como suyo
 * y su password_needs_rehash() no lo vuelve a generar.
 */
export async function hashPassword(plano: string): Promise<string> {
  return (await bcrypt.hash(plano, 12)).replace(/^\$2[ab]\$/, '$2y$');
}

/** ¿Hay que regenerarlo al costo actual? (password_needs_rehash con costo 12) */
export const necesitaRehash = (hash: string) => !/^\$2[aby]\$/.test(hash) || bcrypt.getRounds(hash.replace(/^\$2y\$/, '$2b$')) !== 12;

let relleno: string | undefined;

/** Hash de relleno para igualar el tiempo de respuesta cuando el usuario no existe. */
export async function hashRelleno(): Promise<string> {
  relleno ??= await bcrypt.hash('relleno-sin-uso', 12);
  return relleno;
}
