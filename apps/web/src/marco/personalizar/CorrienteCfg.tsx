import { CORRIENTE_DEF, CORRIENTE_NEUTRA_CLARO, ESTILOS_CORRIENTE, type CorrientePz, type Preferencias } from '@ecovita/shared';
import { Icono } from '@/kit';

/**
 * Corriente de fondo (Carlos, 25-nov-2026): el estilo (suave, líneas de datos, aurora, partículas, red neuronal) y su color en degradado
 * para claro y para oscuro. Predeterminado: neutro gris azulado en claro y la paleta en oscuro; cada modo tiene su
 * «Predeterminado» y «Restablecer corriente» vuelve todo a como venía.
 */
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K]) => void }
const ICO: Record<CorrientePz['estilo'], string> = { flujo: 'wind', lineas: 'activity', aurora: 'cloud', particulas: 'sparkles', neuronal: 'brain' };
const hex = (v: string, d: string) => (/^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : d);

export function CorrienteCfg({ prefs, cambiar }: Props) {
  const c = prefs.corriente_fx ?? CORRIENTE_DEF, poner = (x: Partial<CorrientePz>) => cambiar('corriente_fx', { ...c, ...x });
  const css = getComputedStyle(document.documentElement), pal: [string, string] = [hex(css.getPropertyValue('--eco-acc'), '#7fb4ff'), hex(css.getPropertyValue('--eco-acc2'), '#5fd3d9')];
  const fila = (modo: 'claro' | 'oscuro', titulo: string, def: [string, string], nota: string) => {
    const v = c[modo] ?? def;
    return (
      <div className="pz-cur__fila">
        <span className="pz-cur__t"><b>{titulo}</b><small>{c[modo] ? 'Color propio' : nota}</small></span>
        <span className="pz-cur__prev" style={{ background: `linear-gradient(90deg, ${v[0]}, ${v[1]})` }} aria-hidden="true" />
        {[0, 1].map((i) => <label key={i} className="pz-color__m" style={{ background: v[i] }} title={i ? 'Color final' : 'Color inicial'}>
          <input type="color" value={v[i]} aria-label={`${titulo}: color ${i ? 'final' : 'inicial'}`} onChange={(e) => { const n: [string, string] = [...v]; n[i] = e.target.value; poner({ [modo]: n }); }} /></label>)}
        <button type="button" className="pz-btn" disabled={!c[modo]} onClick={() => poner({ [modo]: null })}><Icono n="undo-2" /> Predeterminado</button>
      </div>);
  };
  return (
    <div className="pz-cur">
      <h6>Estilo de la corriente</h6>
      <div className="pz-ops">{ESTILOS_CORRIENTE.map(([k, t, d]) => (
        <button key={k} type="button" className={`pz-op${c.estilo === k ? ' is-on' : ''}`} aria-pressed={c.estilo === k} title={d} onClick={() => poner({ estilo: k })}>
          <Icono n={ICO[k]} /><span>{t}</span><small className="pz-op__d">{d}</small></button>))}</div>
      <h6>Color de la corriente</h6>
      {fila('claro', 'Modo claro', CORRIENTE_NEUTRA_CLARO, 'Neutro gris azulado (predeterminado)')}
      {fila('oscuro', 'Modo oscuro', pal, 'El de la paleta (predeterminado)')}
      <button type="button" className="pz-link" disabled={c.estilo === 'flujo' && !c.claro && !c.oscuro} onClick={() => cambiar('corriente_fx', CORRIENTE_DEF)}><Icono n="rotate-ccw" /> Restablecer corriente</button>
    </div>
  );
}
