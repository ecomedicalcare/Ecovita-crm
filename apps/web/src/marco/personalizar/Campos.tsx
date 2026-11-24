import { useEffect, useState, type ReactNode } from 'react';
import { colorValido } from '@ecovita/shared';
import { Icono } from '@/kit';

/** Campo de color del ejemplo de Carlos: la muestra abre el selector y al lado el código (#hex, rgba() o transparent). */
const aHex = (c: string) => {
  const m = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) return `#${[m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('')}`;
  if (/^#[0-9a-f]{3}$/i.test(c)) return `#${c.slice(1).split('').map((x) => x + x).join('')}`;
  return /^#[0-9a-f]{6}/i.test(c) ? c.slice(0, 7) : '#000000';
};
export function CampoColor({ etiqueta, valor, defecto, onCambiar }: { etiqueta: string; valor?: string; defecto: string; onCambiar: (v: string | undefined) => void }) {
  const [txt, setTxt] = useState(valor ?? '');
  useEffect(() => setTxt(valor ?? ''), [valor]);
  const mal = txt.trim() !== '' && !colorValido(txt.trim());
  return (
    <div className="pz-color">
      <span className="pz-color__l">{etiqueta}</span>
      <div className="pz-color__f">
        <label className={`pz-color__m${valor === 'transparent' ? ' is-tr' : ''}`} style={{ background: valor || defecto }} title="Elegir color">
          <input type="color" value={aHex(valor || defecto)} aria-label={`${etiqueta}: elegir`} onChange={(e) => onCambiar(e.target.value)} />
        </label>
        <input className={`pz-color__t${mal ? ' is-mal' : ''}`} value={txt} placeholder={`${defecto} (paleta)`} spellCheck={false} aria-label={`${etiqueta}: código`}
          onChange={(e) => { setTxt(e.target.value); const v = e.target.value.trim(); if (!v) onCambiar(undefined); else if (colorValido(v)) onCambiar(v); }} />
        {valor && <button type="button" className="pz-color__x" title="Volver al de la paleta" aria-label={`${etiqueta}: volver al de la paleta`} onClick={() => onCambiar(undefined)}><Icono n="rotate-ccw" /></button>}
      </div>
    </div>
  );
}

export function CampoSelect({ etiqueta, valor, opciones, onCambiar }: { etiqueta: string; valor: string; opciones: readonly (readonly [string, string])[]; onCambiar: (v: string) => void }) {
  return <label className="pz-color"><span className="pz-color__l">{etiqueta}</span>
    <select className="pz-sel" value={valor} onChange={(e) => onCambiar(e.target.value)}>{opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
}

/** Sección desplegable con la barra en degradado del ejemplo. */
export function Seccion({ titulo, abierta, onAlternar, children, extra }: { titulo: string; abierta: boolean; onAlternar: () => void; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className={`pz-sec${abierta ? ' is-open' : ''}`}>
      <button type="button" className="pz-sec__h" aria-expanded={abierta} onClick={onAlternar}><b>{titulo}</b>{extra}<Icono n="chevron-down" /></button>
      <div className="pz-sec__b" hidden={!abierta}>{children}</div>
    </section>
  );
}
