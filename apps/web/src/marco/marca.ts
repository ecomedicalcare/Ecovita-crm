/**
 * Marca del sistema: Ecognia (E cursiva con el punto de luz, degradado turquesa → índigo). Es la que se ve por defecto
 * en todo el marco del CRM (logo-1, Carlos 12-dic-2026: el logo de la clínica solo va en sus documentos). Los archivos están en `apps/web/public/marca/` (fuente y variantes en `docs/identidad/`).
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

/** Título de la pestaña: «Pacientes · Ecognia» (como «Kontab — Sistema contable»). */
export const tituloPestana = (pagina?: string | null) => (pagina ? `${pagina} · ${MARCA.nombre}` : MARCA.nombre);
