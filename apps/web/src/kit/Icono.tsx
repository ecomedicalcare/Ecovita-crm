import type { CSSProperties } from 'react';
import diccionario from './iconos/diccionario.json';

/**
 * Ícono del CRM = CrmModern.icon(nombre): usa EL MISMO diccionario de SVG que el CRM PHP
 * (copiado con tools/extraer-iconos.mjs desde crm-modern.js › ICONOS y ALIAS) y genera el mismo
 * <svg class="crm-ico" …>. Nombres en kebab-case: <Icono n="circle-check" />.
 */
const { iconos, alias } = diccionario as { iconos: Record<string, string>; alias: Record<string, string> };
const avisados = new Set<string>();

export const existeIcono = (n: string) => n in iconos || n in alias;

export function Icono({ n, className = '', style }: { n: string; className?: string; style?: CSSProperties }) {
  const interior = iconos[n] ?? iconos[alias[n] ?? ''];
  if (!interior) {
    if (import.meta.env.DEV && !avisados.has(n)) {
      avisados.add(n);
      console.warn(`[Icono] ícono desconocido: ${n}`);
    }
    return null;
  }
  return (
    <svg
      className={`crm-ico ${className}`.trim()}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={style}
      // Contenido fijo del diccionario del CRM (no viene del usuario)
      dangerouslySetInnerHTML={{ __html: interior }}
    />
  );
}
