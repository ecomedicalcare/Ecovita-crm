import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';

/**
 * Logo propio de la empresa (pedido de Carlos): por defecto todo el sistema muestra la marca Ecognia; si la empresa sube
 * el suyo en Configuración › Logo y empresa, se usa ese en todas partes. Se guarda en `configuracion_clinica` con claves
 * propias de Ecognia (`marca_*`), aparte de los logos del CRM PHP (`clinic_logo_*`), para que el logo que ya tenía el CRM
 * no reemplace la marca sin que la empresa lo elija aquí. Vacío = Ecognia.
 */
export interface MarcaPropia {
  logo: string;
  logoBlanco: string;
  icono: string;
  iconoBlanco: string;
}

const CLAVES = ['marca_logo_path', 'marca_logo_white_path', 'marca_icono_path', 'marca_icono_white_path'];
const TTL_MS = 10 * 60 * 1000;
let cache: { datos: MarcaPropia | null; hasta: number } | null = null;

export async function marcaPropia(): Promise<MarcaPropia | null> {
  if (cache && cache.hasta > Date.now()) return cache.datos;
  const d: Record<string, string> = {};
  try {
    const filas = await sequelize().query<{ clave: string; valor: string | null }>(
      'SELECT clave, valor FROM configuracion_clinica WHERE clave IN (:claves)',
      { type: QueryTypes.SELECT, replacements: { claves: CLAVES } },
    );
    for (const { clave, valor } of filas) d[clave] = (valor ?? '').trim();
  } catch {
    /* sin la tabla: marca Ecognia */
  }
  const logo = d.marca_logo_path ?? '';
  const icono = d.marca_icono_path || logo;
  const datos = logo || icono
    ? { logo: logo || icono, logoBlanco: d.marca_logo_white_path || logo || icono, icono, iconoBlanco: d.marca_icono_white_path || icono }
    : null;
  cache = { datos, hasta: Date.now() + TTL_MS };
  return datos;
}
