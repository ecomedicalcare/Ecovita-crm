import { CFG_SECRETOS } from '@ecovita/shared';
import { ej, sel } from '@/lib/pg';
import { porCifrar } from '../../lib/secretos';
import { recargarConfig } from '../acceso/config';

/**
 * seg-claves: al arrancar cifra las claves que quedaron legibles y pasa a la clave propia las cifradas con la derivada. Se
 * puede repetir. El `valor = :antes` evita pisar una que alguien acaba de cambiar.
 */
export async function protegerClaves(): Promise<number> {
  const filas = await sel<{ clave: string; valor: string }>("SELECT clave, valor FROM sistema.configuracion WHERE clave IN (:c) AND coalesce(valor, '') <> ''", { c: [...CFG_SECRETOS] });
  let n = 0;
  for (const f of filas) {
    const valor = porCifrar(f.valor);
    if (valor !== null) n += await ej('UPDATE sistema.configuracion SET valor = :valor WHERE clave = :clave AND valor = :antes', { valor, clave: f.clave, antes: f.valor });
  }
  if (n) recargarConfig();
  return n;
}
