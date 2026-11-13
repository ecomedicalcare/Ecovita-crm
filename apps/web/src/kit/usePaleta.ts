import { useEffect, useState } from 'react';

/**
 * Colores de la paleta elegida en «Personalizar» para lo que se pinta con JS (gráficas de Chart.js, SVG): lee las
 * variables --eco-* del documento y vuelve a leerlas cuando cambian la paleta o el tema. Regla del kit: ningún módulo
 * fija su color principal; lo toma de aquí (o de var(--ck-acc) en CSS).
 */
export interface Paleta { acc: string; acc2: string; g1: string; g2: string; tinte: string }

const leer = (): Paleta => {
  const c = getComputedStyle(document.documentElement);
  const v = (n: string, d: string) => c.getPropertyValue(n).trim() || d;
  return { acc: v('--eco-acc', '#1a66d6'), acc2: v('--eco-acc2', '#007f88'), g1: v('--eco-g1', '#1a66d6'), g2: v('--eco-g2', '#0a7f89'), tinte: v('--eco-tint', 'rgba(26,102,214,.12)') };
};

export function usePaleta(): Paleta {
  const [p, setP] = useState<Paleta>(leer);
  useEffect(() => {
    const otra = () => requestAnimationFrame(() => setP((a) => { const n = leer(); return JSON.stringify(n) === JSON.stringify(a) ? a : n; }));
    window.addEventListener('crm:preferencias', otra);
    const mo = new MutationObserver(otra);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-pal'] });
    return () => (window.removeEventListener('crm:preferencias', otra), mo.disconnect());
  }, []);
  return p;
}
