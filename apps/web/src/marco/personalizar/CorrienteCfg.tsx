import { CORRIENTE_DEF, CORRIENTE_NEUTRA_CLARO, ESTILOS_CORRIENTE, type CorrientePz, type Preferencias } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { MuestraColor, Opcion, Opciones, Titulo } from './piezas';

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
      <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5">
        <span className="flex min-w-0 flex-1 basis-44 flex-col"><b className="text-sm">{titulo}</b><small className="text-xs text-muted-foreground">{c[modo] ? 'Color propio' : nota}</small></span>
        <span className="h-6.5 min-w-16 flex-1 basis-24 rounded-full border border-border" style={{ background: `linear-gradient(90deg, ${v[0]}, ${v[1]})` }} aria-hidden="true" />
        {[0, 1].map((i) => <MuestraColor key={i} color={v[i]!} valor={v[i]!} title={i ? 'Color final' : 'Color inicial'} etiqueta={`${titulo}: color ${i ? 'final' : 'inicial'}`}
          onCambiar={(c) => { const n: [string, string] = [...v]; n[i] = c; poner({ [modo]: n }); }} />)}
        <Boton variante="soft" disabled={!c[modo]} onClick={() => poner({ [modo]: null })}><Icono n="undo-2" /> Predeterminado</Boton>
      </div>);
  };
  return (
    <div className="mt-1.5 flex flex-col gap-2">
      <Titulo>Estilo de la corriente</Titulo>
      <Opciones>{ESTILOS_CORRIENTE.map(([k, t, d]) => (
        <Opcion key={k} on={c.estilo === k} title={d} onClick={() => poner({ estilo: k })}>
          <Icono n={ICO[k]} /><span>{t}</span><small className="text-center text-2xs leading-snug font-medium text-muted-foreground">{d}</small></Opcion>))}</Opciones>
      <Titulo>Color de la corriente</Titulo>
      {fila('claro', 'Modo claro', CORRIENTE_NEUTRA_CLARO, 'Neutro gris azulado (la red neuronal toma la paleta)')}
      {fila('oscuro', 'Modo oscuro', pal, 'El de la paleta (predeterminado)')}
      <Boton variante="ghost" tamano="sm" className="self-start" disabled={c.estilo === 'neuronal' && !c.claro && !c.oscuro} onClick={() => cambiar('corriente_fx', CORRIENTE_DEF)}><Icono n="rotate-ccw" /> Restablecer corriente</Boton>
    </div>
  );
}
