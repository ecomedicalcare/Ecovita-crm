import { FONDOS_PZ, type ClaveColorPz, type TamPz } from '@ecovita/shared';
import './listas.css';

/**
 * Pinta «Personalizar apariencia»: arma una hoja <style id="crm-pz"> solo con los parámetros que la persona cambió
 * (lo demás sigue con la paleta). La usa el prepintado (antes de pintar, sin parpadeo) y el modal (en vivo).
 */
export interface Apariencia { colores?: Partial<Record<ClaveColorPz, string>>; tam?: Partial<TamPz>; fondo?: string; fondoOtras?: string }
const H = 'html[data-shell="v2"]', SB = `${H} .crm-sidebar`, HD = `${H} .crm-content-header`;

/** Luminancia relativa (0 oscuro – 1 claro) de #hex o rgba(); null si no se puede leer. */
export function luz(c: string): number | null {
  let r: number, g: number, b: number;
  const m = c.trim().match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else {
    let h = c.trim().replace('#', '');
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    if (!/^[0-9a-f]{6}/i.test(h)) return null;
    [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
  }
  const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
/** Contraste WCAG entre dos colores (1–21). */
export const contraste = (a: string, b: string) => { const x = luz(a) ?? 0, y = luz(b) ?? 1; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** El mismo tono, oscurecido lo justo para que la letra blanca se lea encima (≥ 4.5:1). Lo que no es #hex queda igual. */
export function legibleConBlanco(c: string): string {
  const m = c.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m || contraste('#ffffff', c) >= 4.5) return c;
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16));
  for (let k = 0; k < 60 && contraste('#ffffff', `#${[r, g, b].map((x) => x!.toString(16).padStart(2, '0')).join('')}`) < 4.5; k++) [r, g, b] = [r, g, b].map((x) => Math.floor(x! * 0.96));
  return `#${[r, g, b].map((x) => x!.toString(16).padStart(2, '0')).join('')}`;
}
/** Lleva letra clara si el blanco se lee mejor que el texto oscuro (antes un corte fijo dejaba el azul con texto gris a 2.8:1). */
const oscuro = (c?: string) => !!c && luz(c) !== null && contraste('#ffffff', c) >= contraste('#0f172a', c);
/** El texto (blanco o casi negro) que más se lee sobre un fondo. */
export const textoLegible = (fondo: string) => (oscuro(fondo) ? '#ffffff' : '#0f172a');
/** Texto que se lee sobre un fondo (cuando la persona no eligió uno). */
const textoAuto = (fondo: string) => (oscuro(fondo) ? '#f8fafc' : '#0f172a'); // solo para la barra superior
const fondoCss = (v: string) => (v.startsWith('tema:') ? FONDOS_PZ.find(([k]) => k === v.slice(5))?.[2] ?? '' : `url("${v.replace(/"/g, '')}") center / cover no-repeat fixed`);

export function cssApariencia(a: Apariencia): string {
  const c = a.colores ?? {}, t = a.tam ?? {}, r: string[] = [];
  if (c.sbBg) {
    r.push(`${SB} .crm-sidebar-wrapper { background: ${c.sbBg} !important; }`);
    if (oscuro(c.sbBg)) r.push(`${SB} { color-scheme: dark; --sidebar-fg-rgb: 255, 255, 255; --sidebar-text: rgba(255,255,255,.8); --sidebar-text-hover: #fff; --sg-sep: rgba(255,255,255,.1); --sg-field: rgba(255,255,255,.06); --sg-bd: rgba(255,255,255,.08); }
${SB} .crm-sidebar-logo--light { display: none; } ${SB} .crm-sidebar-logo--dark { display: block; }`);
  }
  if (c.sbTx) r.push(`${SB} { --sidebar-text: ${c.sbTx}; --sidebar-text-hover: ${c.sbTx}; } ${SB} :is(.crm-nav-item, .crm-nav-item .text, .crm-nav-item > .icon, .crm-sidebar-empresa-nombre) { color: ${c.sbTx}; }`);
  if (c.sbItem) r.push(`${SB} .crm-nav-item:not(.active) { background: ${c.sbItem}; }`);
  if (c.sbHover) r.push(`${SB} { --sg-hov: ${c.sbHover}; } ${SB} .crm-nav-item:not(.active):hover { background: ${c.sbHover} !important; }`);
  // ui-marco-1 (S8): el color propio pinta el rail (sus gotas) y el activo del pie, sin tapar el rail con un fondo encima
  if (c.sbActivo) r.push(`${SB} { --sg-act-1: ${c.sbActivo}; --sg-act-2: ${c.sbActivo}; --sg-act-bd: transparent; --sb-acc: ${c.sbActivo}; }
${SB} .crm-nav-indicator i { background: ${c.sbActivo} !important; } ${SB} .crm-nav-indicator { opacity: 1 !important; }
${SB} .crm-nav-item.active:not(.crm-nav *) { background: ${c.sbActivo} !important; }
${SB} :is(.crm-nav-item, .crm-submenu-item).active :is(.text, .icon, svg) { color: ${textoLegible(c.sbActivo)} !important; }`);
  if (c.sbSubTx) r.push(`${SB} .crm-submenu-item { color: ${c.sbSubTx}; }`);
  if (c.sbSubBg) r.push(`${SB} .crm-submenu { background: ${c.sbSubBg}; border-radius: 12px; }`);
  if (c.sbSubHover) r.push(`${SB} .crm-submenu-item:hover, ${SB} .crm-submenu-item.active { background: ${c.sbSubHover}; }`);
  if (t.sbTexto && t.sbTexto !== '14') r.push(`${SB} .crm-nav-item .text, ${SB} .crm-submenu-item { font-size: ${t.sbTexto}px; }`);
  if (t.sbIcono && t.sbIcono !== '18') r.push(`${SB} { --sidebar-icon-size: ${t.sbIcono}px; } ${SB} .crm-nav-item > :is(.icon, svg) { width: ${t.sbIcono}px; height: ${t.sbIcono}px; }`);
  if (t.subEsp && t.subEsp !== '4') r.push(`${SB} .crm-submenu-item { margin-top: ${Number(t.subEsp) / 2}px; margin-bottom: ${Number(t.subEsp) / 2}px; }`);
  const anim: Record<string, string> = {
    desliza: `${SB} .crm-nav-item:hover { transform: translateX(4px); }`,
    subrayado: `${SB} .crm-nav-item .text { background: linear-gradient(currentColor, currentColor) 0 100% / 0 1.5px no-repeat; transition: background-size .25s; } ${SB} .crm-nav-item:hover .text { background-size: 100% 1.5px; }`,
    brillo: `${SB} .crm-nav-item:hover { filter: brightness(1.12); box-shadow: 0 0 0 1px color-mix(in srgb, currentColor 18%, transparent), 0 6px 18px -8px currentColor; }`,
    ninguna: `${SB} .crm-nav-item:hover { transform: none; filter: none; }`,
    escala: `${SB} .crm-nav-item:hover { transform: scale(1.02); }`,
  };
  if (t.anim && anim[t.anim]) r.push(`${SB} .crm-nav-item { transition: background .2s, transform .2s, filter .2s, box-shadow .2s; } ${anim[t.anim]}`);
  if (c.hdBg) r.push(`${HD} { background: ${c.hdBg} !important; -webkit-backdrop-filter: none; backdrop-filter: none; }`);
  const hdTx = c.hdTx ?? (c.hdBg ? textoAuto(c.hdBg) : '');
  if (hdTx) r.push(`${HD} { color: ${hdTx}; } ${HD} :is(.header-page-title, .header-page-texts, .header-page-id, .sep-chevron, .crm-ico, .hdr-search-btn, .hdr-search-btn *, time, .crm-header-actions :is(span, small, b, strong, div):not([class*="badge"]):not([class*="dot"]):not(.theme-knob)) { color: ${hdTx} !important; }
${HD} input::placeholder { color: color-mix(in srgb, ${hdTx} 60%, transparent); }`);
  // Botones y cajas del encabezado (buscador, reloj, clima): el color elegido o, si la barra es oscura, un vidrio claro sobre ella
  const hdBtn = c.hdBtn ?? (c.hdBg && oscuro(c.hdBg) ? 'rgba(255, 255, 255, .1)' : '');
  if (hdBtn) r.push(`${HD} :is(.crm-header-notif-btn, .theme-toggle, .hdr-search-btn, .header-search-box, .header-clock, .hdr-ambient) { background: ${hdBtn} !important; border-color: color-mix(in srgb, ${hdTx || '#94a3b8'} 18%, transparent) !important; }
${HD} :is(.header-search-input, .clock-time, .clock-date, .header-search-icon, .header-search-kbd) { color: ${hdTx || 'inherit'} !important; } ${HD} .header-search-kbd { background: transparent !important; }`);
  if (c.hdBorde) r.push(`${HD} { border-color: ${c.hdBorde} !important; box-shadow: 0 1px 0 ${c.hdBorde}; }`);
  // Fondo del panel (detrás de las tarjetas): el texto, los contenedores y la corriente de fondo NO cambian (Carlos, 24-nov-2026)
  const pag = (sel: string, color?: string, img?: string) => {
    if (!color && !img) return;
    const capas = [img ? fondoCss(img) : '', color ?? ''].filter(Boolean).join(', ');
    r.push(`${sel} body { background: ${capas} !important; ${img ? 'background-attachment: fixed;' : ''} }`);
    // Con fondo propio, el vidrio se hace casi opaco para que el texto gris siga leyéndose (TOK-009)
    r.push(`${sel} { --ck-vidrio-op: 94%; --sg-glass: color-mix(in srgb, var(--ck-card) 94%, transparent); }`);
  };
  pag(`${H}[data-pz-inicio="1"]`, c.bg, a.fondo);
  pag(`${H}:not([data-pz-inicio="1"])`, c.bg2 ?? c.bg, a.fondoOtras || a.fondo);
  // Componentes: solo botones principales, ícono de cada módulo y el selector activo (degradado acc → acc2)
  if (c.acc) {
    // La letra de estos botones es blanca: el acento elegido o generado se oscurece lo justo para que se lea (WCAG 4.5)
    const a1 = legibleConBlanco(c.acc), a2 = legibleConBlanco(c.acc2 ?? c.acc), g = `linear-gradient(90deg, ${a1}, ${a2})`, g135 = `linear-gradient(135deg, ${a1}, ${a2})`;
    r.push(`${H} { --pz-acc: ${a1}; --pz-grad: ${g}; }
${H} :is(.ck-btn--primary, .crm-sidebar .crm-btn-create, .dash-btn--cta, .pv-btn--primary) { color: #fff !important; background: ${g} !important; border-color: transparent !important;
  box-shadow: 0 10px 22px -10px color-mix(in srgb, ${a1} 70%, transparent), inset 0 1px 0 rgba(255,255,255,.28) !important; }
${H} :is(.ck-btn--primary, .crm-sidebar .crm-btn-create, .dash-btn--cta):hover { filter: brightness(1.08); }
${H} :is(.ck-title__ico, .ck-seg__btn.is-active .ck-seg__ico) { color: #fff !important; background: ${g135} !important; box-shadow: 0 10px 20px -8px color-mix(in srgb, ${a1} 65%, transparent) !important; }
${H} .ck-alt__ind { background: ${g} !important; } ${H} .ck-goo { --goo-g: ${g}; }`);
  }
  return r.join('\n');
}

export function pintarApariencia(a: Apariencia) {
  let s = document.getElementById('crm-pz') as HTMLStyleElement | null;
  if (!s) { s = document.createElement('style'); s.id = 'crm-pz'; document.head.appendChild(s); }
  s.textContent = cssApariencia(a);
}
