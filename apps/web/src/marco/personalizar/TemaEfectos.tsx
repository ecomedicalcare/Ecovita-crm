import type { ReactNode } from 'react';
import type { Preferencias } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import { CorrienteCfg } from './CorrienteCfg';

/** Pestaña «Tema y paleta»: lo que ya tenía Personalizar (claro/oscuro, paleta base, Clásico marino, barra, densidad, contenedor y efectos). */
const PALS: [Preferencias['paleta'], string, string[]][] = [
  ['aurora', 'Aurora', ['#7c3aed', '#4f46e5', '#14b8a6']],
  ['cielo', 'Cielo y aguamarina', ['#1a66d6', '#0a7f89', '#7fb4ff']], ['marca', 'Marca Ecomedicc', ['#093b60', '#009ca6', '#e0705a']],
  ['clinica', 'Clínica', ['#0d9488', '#14b8a6', '#6366f1']], ['salvia', 'Salvia', ['#2f6b52', '#8fcfae', '#e6a23c']],
  ['sereno', 'Sereno', ['#1e5b7a', '#7fb8d8', '#e08a5c']], ['crepusculo', 'Crepúsculo', ['#1c2541', '#5bc0de', '#d97706']],
];
const EFECTOS: [keyof Preferencias, string, string][] = [['corriente', 'Corriente de fondo', 'Luz suave que fluye detrás del vidrio'], ['movimiento', 'Movimiento', 'Animaciones y rebotes'],
  ['vidrio', 'Transparencia', 'Vidrio esmerilado; apágalo en equipos lentos']];
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K], extra?: Partial<Preferencias>) => void }

export function TemaEfectos({ prefs, cambiar }: Props) {
  const marino = prefs.paleta === 'marino';
  const op = (on: boolean, fn: () => void, hijo: ReactNode, l: string, badge?: string) => (
    <button type="button" className={`pz-op${on ? ' is-on' : ''}`} aria-pressed={on} onClick={fn}>{badge && <em>{badge}</em>}{hijo}<span>{l}</span></button>);
  const sw = (c: string[]) => <span className="pz-op__sw">{c.map((x) => <i key={x} style={{ background: x }} />)}</span>;
  return (
    <div className="pz-tema">
      <h6>Modo</h6>
      <div className="pz-ops">{([['light', 'Claro', 'sun'], ['dark', 'Oscuro', 'moon'], ['auto', 'Automático', 'sun-moon']] as const).map(([v, l, ic]) => op(prefs.tema === v, () => cambiar('tema', v), <Icono n={ic} />, l))}</div>
      <h6>Paleta base</h6>
      <div className="pz-ops is-3">{PALS.map(([v, l, c]) => <span key={v}>{op(prefs.paleta === v, () => cambiar('paleta', v, marino && prefs.sidebar === 'marino' ? { sidebar: 'vidrio' } : {}), sw(c), l, v === prefs.paleta_defecto ? 'Predeterminada' : undefined)}</span>)}</div>
      {!marino && prefs.paleta !== prefs.paleta_defecto && <button type="button" className="pz-link" onClick={() => { cambiar('paleta_defecto', prefs.paleta as Preferencias['paleta_defecto']); toast('ok', 'Paleta predeterminada guardada'); }}>
        <Icono n="star" /> Usar «{PALS.find(([v]) => v === prefs.paleta)?.[1]}» como predeterminada</button>}
      <button type="button" className={`pz-especial${marino ? ' is-on' : ''}`} aria-pressed={marino} onClick={() => cambiar('paleta', 'marino', { sidebar: 'marino' })}>
        <span className="pz-especial__mk" /><span><b>Clásico marino</b><small>La barra lateral azul marino del CRM; en oscuro, todo en la familia marina.</small></span></button>
      <h6>Barra lateral</h6>
      <div className="pz-ops">{op(!marino && prefs.sidebar === 'vidrio', () => cambiar('sidebar', 'vidrio'), sw(['#ffffff', '#eef4fb']), 'Vidrio claro')}{op(marino || prefs.sidebar === 'marino', () => cambiar('sidebar', 'marino'), sw(['#1a2f4d', '#0f1f33']), 'Azul marino')}</div>
      <h6>Densidad y contenedor</h6>
      <div className="pz-ops">{([['compacta', 'Compacta'], ['comoda', 'Cómoda'], ['amplia', 'Amplia']] as const).map(([v, l]) => op(prefs.densidad === v, () => cambiar('densidad', v), <Icono n="rows-3" />, l))}
        {op(prefs.contenedor === 'fluido', () => cambiar('contenedor', 'fluido'), <Icono n="maximize-2" />, 'Fluido')}{op(prefs.contenedor === 'encajado', () => cambiar('contenedor', 'encajado'), <Icono n="minimize-2" />, 'Encajado')}</div>
      <h6>Efectos</h6>
      {EFECTOS.map(([k, t, d]) => <label key={k} className="pz-sw"><span><b>{t}</b><small>{d}</small></span><input type="checkbox" checked={!!prefs[k]} onChange={(e) => cambiar(k, e.target.checked as never)} /><span className="pz-sw__t" aria-hidden="true" /></label>)}
      {prefs.corriente && <CorrienteCfg prefs={prefs} cambiar={cambiar} />}
    </div>
  );
}
