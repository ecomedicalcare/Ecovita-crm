import type { CSSProperties } from 'react';
import diccionario from './iconos/diccionario.json';

/**
 * Ícono del CRM = CrmModern.icon(nombre): usa EL MISMO diccionario de SVG que el CRM PHP
 * (copiado con tools/extraer-iconos.mjs desde crm-modern.js › ICONOS y ALIAS) y genera el mismo
 * <svg class="crm-ico" …>. Nombres en kebab-case: <Icono n="circle-check" />.
 */
const { iconos, alias, emojis } = diccionario as { iconos: Record<string, string>; alias: Record<string, string>; emojis: Record<string, string> };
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

/** Nombre del ícono equivalente a un emoji (CrmModern.emoji), o null si no está en la tabla del CRM. */
export const emojiANombre = (e: string) => emojis[e.replace(/\uFE0F/g, '').trim()] ?? null;

/**
 * Emoji → ícono para datos que llegan de la base o de configuración (CrmModern.emoji):
 * si el emoji está en la tabla del CRM se dibuja su ícono; si no, se deja el emoji tal cual.
 */
export function IconoEmoji({ e, className }: { e: string; className?: string }) {
  const n = emojiANombre(e);
  return n && existeIcono(n) ? <Icono n={n} className={className} /> : <>{e}</>;
}

/**
 * Ícono escrito en el CRM como <i data-lucide="n" class="…"> ya convertido por crm-modern.js (svgDesde):
 * <svg class="lucide lucide-n …" width="24" height="24">, SIN crm-ico. Usarlo donde el CSS copiado del CRM
 * apunta a esa forma (sidebar, header…), para que las reglas apliquen igual.
 */
export function IconoLucide({ n, className, style }: { n: string; className?: string; style?: CSSProperties }) {
  const interior = iconos[n] ?? iconos[alias[n] ?? ''];
  if (!interior) return null;
  return (
    <svg
      className={['lucide', `lucide-${n}`, className].filter(Boolean).join(' ')}
      xmlns="http://www.w3.org/2000/svg"
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
      dangerouslySetInnerHTML={{ __html: interior }}
    />
  );
}

/** HTML del ícono = CrmModern.icon(n) (cadena), para avisos que se crean fuera de React. '' si no existe. */
export function htmlIcono(n: string): string {
  const interior = iconos[n] ?? iconos[alias[n] ?? ''];
  if (!interior) return '';
  return `<svg class="crm-ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${interior}</svg>`;
}
