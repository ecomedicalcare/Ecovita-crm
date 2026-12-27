import { esSecreto } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { leerSecreto } from '../../lib/secretos';

/**
 * Lectura de sistema.configuracion (configuracion_clinica del CRM) = cfg_clinica / cfg_clinica_num de includes/config_clinica.php: el valor se
 * convierte según su columna `tipo` (int, bool, json) y, si la clave no está, vale el respaldo. Caché de 60 s por
 * proceso (en el CRM se lee una vez por petición). Las claves secretas están cifradas en la base y aquí se abren (seg-claves).
 */
type Fila = { clave: string; valor: string | null; tipo?: string | null };
let cache: { mapa: Map<string, Fila>; hasta: number } | null = null;

async function cargar(): Promise<Map<string, Fila>> {
  if (cache && cache.hasta > Date.now()) return cache.mapa;
  let filas: Fila[] = [];
  try {
    filas = await sel<Fila>('SELECT clave, valor, tipo FROM sistema.configuracion');
  } catch {
    filas = [];
  }
  const mapa = new Map(filas.map((f) => [f.clave, esSecreto(f.clave) ? { ...f, valor: leerSecreto(f.valor ?? '', f.clave) } : f]));
  cache = { mapa, hasta: Date.now() + 60_000 };
  return mapa;
}

/** Olvida la caché (después de guardar algo en la tabla). */
export const recargarConfig = () => {
  cache = null;
};

export async function cfg<T>(clave: string, porDefecto: T): Promise<T | string | number | boolean | unknown> {
  const f = (await cargar()).get(clave);
  if (!f) return porDefecto;
  const v = f.valor ?? '';
  switch (f.tipo) {
    case 'int':
      return Number.parseInt(v, 10) || 0;
    case 'bool':
      return (Number.parseInt(v, 10) || 0) !== 0;
    case 'json':
      try {
        return JSON.parse(v) as unknown;
      } catch {
        return porDefecto;
      }
    default:
      return v;
  }
}

export async function cfgTexto(clave: string, porDefecto = ''): Promise<string> {
  const v = await cfg(clave, porDefecto);
  return v === null || v === undefined ? porDefecto : String(v);
}

/** Booleano como lo lee el PHP: (bool) del valor ('' / '0' → false). */
export async function cfgBool(clave: string, porDefecto: boolean): Promise<boolean> {
  const v = await cfg(clave, porDefecto);
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  const t = String(v);
  return t !== '' && t !== '0';
}

/** Número acotado entre min y max; si no es numérico, el respaldo (cfg_clinica_num). */
export async function cfgNum(clave: string, porDefecto: number, min: number, max: number): Promise<number> {
  const v = await cfg(clave, porDefecto);
  const n = typeof v === 'number' ? v : Number(v);
  if (v === '' || Number.isNaN(n)) return porDefecto;
  return Math.max(min, Math.min(max, n));
}
