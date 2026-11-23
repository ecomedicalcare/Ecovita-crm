import type { DatosPie } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { marcaPropia } from './marcaPropia';

/**
 * Marca de la clínica para el pie y el menú de usuario = crmClinica() de includes/crm-shell.php (valores sin espacios
 * sobrantes; los vacíos no pisan el valor por defecto). El CRM además comprueba que el archivo del logo exista en su
 * disco; aquí no se puede, así que la web quita la imagen si no carga (igual que el onerror del footer del CRM).
 * Caché de 10 minutos, como la marca del menú.
 */
const TTL_MS = 10 * 60 * 1000;
let cache: { datos: DatosPie; hasta: number } | null = null;
/** Olvida la caché (Configuraciones › Mi empresa acaba de guardar). */
export const olvidarCache = () => { cache = null; };
const CLAVES = ['clinic_name', 'clinic_nombre_com', 'clinic_slogan', 'clinic_rnc', 'clinic_phone', 'clinic_email', 'clinic_logo_path', 'clinic_logoadmin_path'];

export async function datosPie(): Promise<DatosPie> {
  if (cache && cache.hasta > Date.now()) return cache.datos;
  const d: Record<string, string> = Object.fromEntries(CLAVES.map((k) => [k, '']));
  d.clinic_name = 'Ecomedicc';
  try {
    const filas = await sel<{ clave: string; valor: string | null }>('SELECT clave, valor FROM sistema.configuracion WHERE clave IN (:claves)', { claves: CLAVES });
    for (const { clave, valor } of filas) if ((valor ?? '').trim() !== '') d[clave] = (valor ?? '').trim();
  } catch {
    /* sin la tabla: quedan los valores por defecto */
  }
  const limpiar = (p: string) => p.replace(/\\/g, '/').replace(/^\/+/, '');
  const datos: DatosPie = {
    marca: d.clinic_nombre_com || d.clinic_name || 'Ecomedicc',
    slogan: d.clinic_slogan ?? '',
    rnc: d.clinic_rnc ?? '',
    telefono: d.clinic_phone ?? '',
    email: d.clinic_email ?? '',
    logo: limpiar((await marcaPropia())?.icono ?? ''), // vacío = marca Ecognia
  };
  cache = { datos, hasta: Date.now() + TTL_MS };
  return datos;
}
