import type { ClaveColorPz } from '@ecovita/shared';
import { contraste, legibleConBlanco, luz } from './estilos';

/**
 * «Generar tema» (como el ejemplo de Carlos): una combinación nueva con criterio de color —monocromático, análogo,
 * complementario, tríada o neutro elegante— a partir de un tono al azar: barra lateral (clara u oscura), barra superior y
 * componentes (botones principales e íconos de módulo). El texto y los contenedores del CRM no cambian; el de las barras
 * siempre se lee (contraste WCAG ≥ 4.5).
 */
export const CRITERIOS = { mono: 'Monocromático', analogo: 'Análogo', comp: 'Complementario', triada: 'Tríada', neutro: 'Neutro elegante' } as const;
export type Criterio = keyof typeof CRITERIOS;
const NOMBRES: [number, string][] = [[0, 'Rubí'], [20, 'Coral'], [38, 'Ámbar'], [55, 'Oro'], [85, 'Lima'], [140, 'Esmeralda'], [170, 'Turquesa'], [195, 'Océano'], [215, 'Azul'], [240, 'Índigo'], [265, 'Violeta'], [290, 'Orquídea'], [325, 'Fucsia'], [360, 'Rubí']];
export const nombreTono = (h: number) => NOMBRES.reduce((a, x) => (Math.abs(x[0] - h) < Math.abs(a[0] - h) ? x : a))[1];

function hex(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12, a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${[f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
const rgba = (h: number, s: number, l: number, al: number) => { const c = hex(h, s, l); return `rgba(${parseInt(c.slice(1, 3), 16)}, ${parseInt(c.slice(3, 5), 16)}, ${parseInt(c.slice(5, 7), 16)}, ${al})`; };
/** El texto más cercano al tono que todavía se lee sobre `fondo`. */
function textoPara(fondo: string, h: number, s: number) {
  const claro = (luz(fondo) ?? 1) < 0.25;
  for (let l = claro ? 92 : 18; claro ? l <= 100 : l >= 0; l += claro ? 2 : -3) { const t = hex(h, Math.min(s, 40), l); if (contraste(t, fondo) >= 4.5) return t; }
  return claro ? '#ffffff' : '#0f172a';
}

export function generarTema(criterio?: Criterio, tono?: number): { colores: Partial<Record<ClaveColorPz, string>>; nombre: string; criterio: Criterio } {
  const cr = criterio ?? (Object.keys(CRITERIOS) as Criterio[])[Math.floor(Math.random() * 5)]!;
  const h = tono ?? Math.floor(Math.random() * 360), s = cr === 'neutro' ? 14 : 45 + Math.floor(Math.random() * 30);
  const h2 = cr === 'mono' || cr === 'neutro' ? h : cr === 'analogo' ? (h + 30) % 360 : cr === 'comp' ? (h + 180) % 360 : (h + 120) % 360;
  const noche = document.documentElement.getAttribute('data-theme') === 'dark', sbOscuro = noche || Math.random() < 0.65;
  const sbBg = sbOscuro ? hex(h, Math.min(s, 55), 14 + Math.floor(Math.random() * 6)) : hex(h, Math.min(s, 40), 97);
  const acento = hex(h2, Math.max(s, 55), sbOscuro ? 45 : 42);
  const c: Partial<Record<ClaveColorPz, string>> = {
    sbBg, sbTx: textoPara(sbBg, h, s), sbItem: 'transparent', sbHover: rgba(h2, 60, sbOscuro ? 55 : 45, sbOscuro ? 0.22 : 0.1), sbActivo: acento,
    sbSubTx: textoPara(sbOscuro ? hex(h, s, 20) : '#ffffff', h2, s), sbSubBg: sbOscuro ? rgba(h, s, 10, 0.55) : rgba(h, 30, 92, 0.7), sbSubHover: rgba(h2, 60, 50, sbOscuro ? 0.3 : 0.14),
    // La barra superior acompaña a la lateral; el panel, el texto y los contenedores no se tocan (Carlos, 24-nov-2026)
    hdBg: noche ? hex(h, Math.min(s, 30), 13) : sbOscuro ? hex(h, Math.min(s, 25), 99) : hex(h, Math.min(s, 50), 16), hdBorde: rgba(h, 30, 50, noche ? 0.3 : 0.18),
    // Componentes: botones principales e íconos de módulo con el degradado del tono y su pareja
    // llevan letra blanca encima: se oscurecen lo justo para que se lea (antes, Oro o Lima quedaban en 1.7:1)
    acc: legibleConBlanco(hex(h, Math.max(s, 60), 46)), acc2: legibleConBlanco(hex(h2 === h ? (h + 35) % 360 : h2, Math.max(s, 55), 42)),
  };
  c.hdTx = textoPara(c.hdBg!, h, s); c.hdBtn = noche ? rgba(h, 40, 60, 0.14) : sbOscuro ? rgba(h, 40, 50, 0.1) : rgba(h, 30, 90, 0.12);
  return { colores: c, nombre: `${CRITERIOS[cr]} · ${nombreTono(h)}${h2 !== h ? ` + ${nombreTono(h2)}` : ''}`, criterio: cr };
}
