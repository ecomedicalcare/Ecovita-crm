import { urlArchivo } from '@/lib/archivos';

/**
 * Marca del sistema: Ecognia (E cursiva con el punto de luz, degradado turquesa → índigo). Es la que se ve por defecto
 * en todo el CRM; si la empresa sube su logo en Configuración › Logo y empresa, la API devuelve esa ruta y se usa en su
 * lugar. Los archivos están en `apps/web/public/marca/` (fuente y variantes en `docs/identidad/`).
 */
export const MARCA = {
  nombre: 'Ecognia',
  logo: '/marca/logo-ecognia.svg',
  logoBlanco: '/marca/logo-ecognia-blanco.svg',
  /** Sin el punto de la «i»: en el menú el punto es una luz aparte que viaja desde la E (PuntoLuz.tsx) */
  logoSinPunto: '/marca/logo-ecognia-sinpunto.svg',
  logoBlancoSinPunto: '/marca/logo-ecognia-blanco-sinpunto.svg',
  icono: '/marca/icono-ecognia.svg',
  /** La E sola, sin cuadro (modo oscuro, login, pie) */
  letra: '/marca/letra-ecognia.svg',
  letraOscuro: '/marca/letra-ecognia-oscuro.svg',
} as const;

/** Ruta del logo de la empresa (del CRM) o, si no subió uno, el archivo de la marca Ecognia. */
export const logoO = (rutaEmpresa: string | null | undefined, porDefecto: string) =>
  (rutaEmpresa ? urlArchivo(rutaEmpresa) : null) ?? porDefecto;

/** Título de la pestaña: «Pacientes · Ecognia» (como «Kontab — Sistema contable»). */
export const tituloPestana = (pagina?: string | null) => (pagina ? `${pagina} · ${MARCA.nombre}` : MARCA.nombre);
