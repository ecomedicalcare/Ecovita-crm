import { useEffect, useState } from 'react';
import { SERIES_GRAF } from '@ecovita/shared';
import { prefsGraficos } from './temaChart';

/**
 * Colores de la paleta elegida en «Personalizar» para lo que se pinta con JS (gráficas de Chart.js, SVG): lee las
 * variables --eco-* del documento y vuelve a leerlas cuando cambian la paleta o el tema. Regla del kit: ningún módulo
 * fija su color principal; lo toma de aquí (o de var(--ck-acc) en CSS).
 */
export interface Paleta { acc: string; acc2: string; g1: string; g2: string; tinte: string; /** Colores de las series de gráficas (Personalizar › Gráficos). */ series: string[] }

/** Respaldo de las series 4 a 7 si la hoja aún no cargó (los tokens --graf-serie-* mandan). */
const SERIES_APOYO = ['#f59e0b', '#db2777', '#7c3aed', '#64748b'];

const leer = (): Paleta => {
  const c = getComputedStyle(document.documentElement);
  const v = (n: string, d: string) => c.getPropertyValue(n).trim() || d;
  const p = { acc: v('--eco-acc', '#1a66d6'), acc2: v('--eco-acc2', '#007f88'), g1: v('--eco-g1', '#1a66d6'), g2: v('--eco-g2', '#0a7f89'), tinte: v('--eco-tint', 'rgba(26,102,214,.12)') };
  // Personalizar › Gráficos: otra paleta para las series (la «del tema» usa los colores de la paleta del CRM)
  const s = SERIES_GRAF[prefsGraficos().paleta];
  return s ? { ...p, acc: s[0]!, acc2: s[1]!, g1: s[0]!, g2: s[2]!, series: s } : { ...p, series: [p.acc, p.acc2, p.g2, ...[4, 5, 6, 7].map((n, i) => v(`--graf-serie-${n}`, SERIES_APOYO[i]!))] };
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
