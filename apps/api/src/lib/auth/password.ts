import bcrypt from 'bcryptjs';

/**
 * PHP `password_hash()` genera bcrypt con prefijo `$2y$`. Es el mismo algoritmo que `$2b$`,
 * así que se normaliza el prefijo antes de comparar con bcryptjs.
 */
export function verificarPassword(plano: string, hash: string): Promise<boolean> {
  const normal = hash.startsWith('$2y$') ? `$2b$${hash.slice(4)}` : hash;
  return bcrypt.compare(plano, normal);
}

/** Hash compatible con PHP (`password_verify` acepta `$2b$`). */
export function hashPassword(plano: string): Promise<string> {
  return bcrypt.hash(plano, 12);
}

let relleno: string | undefined;

/** Hash de relleno para igualar el tiempo de respuesta cuando el usuario no existe. */
export async function hashRelleno(): Promise<string> {
  relleno ??= await bcrypt.hash('relleno-sin-uso', 12);
  return relleno;
}
