import { cn } from '@/lib/utils';

/**
 * Bandera de un país (código ISO de 2 letras) como imagen SVG servida desde el propio sitio. Los emojis de bandera no se
 * ven en Windows (salen «DO», «GB»): por eso las banderas son SVG (country-flag-icons, MIT), un archivo pequeño por país
 * que el navegador pide solo cuando se usa.
 */
const ARCHIVOS = import.meta.glob<string>('../../../../node_modules/country-flag-icons/3x2/*.svg', { query: '?url&no-inline', import: 'default', eager: true });
const URLS: Record<string, string> = {};
for (const [ruta, url] of Object.entries(ARCHIVOS)) URLS[ruta.slice(-6, -4)] = url;

/** Códigos ISO con bandera disponible (para elegir país). */
export const CODIGOS_BANDERA = Object.keys(URLS).filter((c) => /^[A-Z]{2}$/.test(c)).sort();
export const urlBandera = (pais: string | null | undefined) => (pais ? URLS[pais.toUpperCase()] ?? null : null);

/** Nombre del país en español con Intl (República Dominicana, Francia…). */
const NOMBRES = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['es'], { type: 'region' }) : null;
export const nombrePais = (pais: string) => { try { return NOMBRES?.of(pais.toUpperCase()) ?? pais; } catch { return pais; } };

/** Imagen 3:2 con esquinas suaves y un filo para que el blanco no se pierda en el fondo claro (antes kit/estilos/13-bandera.css). */
const BASE = 'inline-block flex-none aspect-3/2 object-cover align-[-.15em] bg-muted shadow-bandera dark:shadow-bandera-osc';
const ALTO = { sm: 'h-[.85em] rounded-graf-3', md: 'h-[1.05em] rounded-graf-3', lg: 'h-[1.6em] rounded-xs' } as const;
const VACIA = 'w-auto bg-[repeating-linear-gradient(45deg,var(--ck-line)_0_3px,transparent_3px_6px)]';

interface Props { pais: string | null | undefined; tamano?: 'sm' | 'md' | 'lg'; titulo?: string; className?: string }
export function Bandera({ pais, tamano = 'md', titulo, className = '' }: Props) {
  const u = urlBandera(pais);
  if (!u) return <span className={cn(BASE, ALTO[tamano], VACIA, className)} aria-hidden="true" />;
  return <img className={cn(BASE, ALTO[tamano], className)} src={u} alt={titulo ?? ''} title={titulo} aria-hidden={titulo ? undefined : true} loading="lazy" decoding="async" />;
}
