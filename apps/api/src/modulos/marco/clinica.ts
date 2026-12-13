import type { DatosClinica } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { identidadDocs } from './identidad';
import { marcaPropia } from './marcaPropia';

/**
 * Marca de la clínica para la barra lateral = obtenerDatosClinicaSidebar de includes/sidebar.php.
 * Los logos ya no salen de los del CRM: son los de la marca propia (marcaPropia.ts) o, vacíos, la marca Ecognia.
 * Mismos valores por defecto, misma cadena de respaldo de logos y caché de 10 minutos
 * (en el CRM la caché vive en la sesión; aquí en memoria del proceso, porque es igual para todos).
 */
const TTL_MS = 10 * 60 * 1000;
let cache: { datos: DatosClinica; hasta: number } | null = null;
/** Olvida la caché (Configuraciones › Mi empresa acaba de guardar). */
export const olvidarCache = () => { cache = null; };

const CLAVES = [
  'clinic_nombre_com', 'clinic_rnc', 'clinic_logo_path', 'clinic_logo_white_path',
  'clinic_logo_sidebar_path', 'clinic_logo_sidebar_white_path',
  'clinic_logoadmin_path', 'clinic_logoadmin_white_path',
  'logo_sidebar_width_px', 'logo_sidebar_height_px',
  'logoadmin_width_px', 'logoadmin_height_px',
];

export async function datosClinica(): Promise<DatosClinica> {
  if (cache && cache.hasta > Date.now()) return cache.datos;

  const d = {
    nombreCom: 'Ecognia',
    rnc: '',
    logo: 'images/logo.png',
    logoBlanco: '',
    logoSidebar: '',
    logoSidebarBlanco: '',
    logoColapsado: 'images/logoadmin.png',
    logoColapsadoBlanco: '',
    logoSidebarAncho: 170,
    logoSidebarAlto: 64,
    logoColapsadoAncho: 54,
    logoColapsadoAlto: 54,
  };

  let filas: { clave: string; valor: string | null }[] = [];
  try {
    filas = await sel<{ clave: string; valor: string | null }>('SELECT clave, valor FROM sistema.configuracion WHERE clave IN (:claves)', { claves: CLAVES });
  } catch {
    /* sin la tabla: se quedan los valores por defecto, como en el CRM */
  }

  for (const { clave, valor: v } of filas) {
    const valor = v ?? '';
    const lleno = valor !== '';
    const num = Number.parseInt(valor, 10) || 0;
    switch (clave) {
      case 'clinic_nombre_com': if (lleno) d.nombreCom = valor; break;
      case 'clinic_rnc': d.rnc = valor; break;
      case 'clinic_logo_path': if (lleno) d.logo = valor; break;
      case 'clinic_logo_white_path': d.logoBlanco = valor; break;
      case 'clinic_logo_sidebar_path': d.logoSidebar = valor; break;
      case 'clinic_logo_sidebar_white_path': d.logoSidebarBlanco = valor; break;
      case 'clinic_logoadmin_path': if (lleno) d.logoColapsado = valor; break;
      case 'clinic_logoadmin_white_path': d.logoColapsadoBlanco = valor; break;
      case 'logo_sidebar_width_px': if (lleno) d.logoSidebarAncho = num; break;
      case 'logo_sidebar_height_px': if (lleno) d.logoSidebarAlto = num; break;
      case 'logoadmin_width_px': if (lleno && num > 0) d.logoColapsadoAncho = num; break;
      case 'logoadmin_height_px': if (lleno && num > 0) d.logoColapsadoAlto = num; break;
    }
  }

  // Cadena de respaldo: campo dedicado del sidebar → logo de PDF reutilizado → default fijo
  if (d.logoSidebar === '') d.logoSidebar = d.logo;
  if (d.logoSidebarBlanco === '') d.logoSidebarBlanco = d.logoBlanco !== '' ? d.logoBlanco : d.logoSidebar;
  if (d.logoColapsadoBlanco === '') d.logoColapsadoBlanco = d.logoColapsado;

  // Logos: los de la empresa si los subió en Ecognia (marca_*); si no, vacíos y la web muestra la marca Ecognia.
  const m = await marcaPropia();
  d.logoSidebar = m?.logo ?? '';
  d.logoSidebarBlanco = m?.logoBlanco ?? '';
  d.logoColapsado = m?.icono ?? '';
  d.logoColapsadoBlanco = m?.iconoBlanco ?? '';

  const { logo: _logo, logoBlanco: _blanco, ...resto } = d;
  const datos: DatosClinica = { ...resto, identidad: await identidadDocs() };
  cache = { datos, hasta: Date.now() + TTL_MS };
  return datos;
}
