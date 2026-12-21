import type { CategoriaPacs } from '@ecovita/shared';
import { Alternar, BotonIcono, Icono, nf } from '@/kit';
import { Seleccion } from '@/components/ecognia/Campos';
import { cn } from '@/lib/utils';
import { conVar } from '../comun/clases';
import type { Filtros as F } from './usePlantillas';

/**
 * Filtros del administrador de plantillas (decisión 6 de twm-pacs-b: fuera de la caja, como en los CRM actuales): la
 * barra de categorías con su conteo; el buscador; tipo de estudio agrupado por categoría; Todas / Normal / Patológica
 * con su conteo y estado. «Quitar filtros» siempre ocupa su lugar. «Clasificar estudios» va en el «⋯» de la cabecera.
 */
type Clas = F['clas'];
const TODOS = '__todos__', AMBAS = '__ambas__';
const CLAS: { v: Clas; t: string; ico?: string }[] = [{ v: 'todas', t: 'Todas' }, { v: 'normal', t: 'Normal', ico: 'circle-check' }, { v: 'patologica', t: 'Patológica', ico: 'triangle-alert' }];

/** Píldora de categoría: el punto con su color; la elegida toma su borde y su fondo suave. */
const CAT = 'chip-categoria inline-flex flex-none cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-bold whitespace-nowrap text-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-12';

export function BarraCategorias({ cats, n, base, valor, onCambiar }: { cats: CategoriaPacs[]; n: Record<string, number>; base: number; valor: string; onCambiar: (v: string) => void }) {
  const chip = (v: string, nom: string, cnt: number, color: string | null) => (
    <button key={v || 'todas'} type="button" role="radio" aria-checked={valor === v} className={cn(CAT, !cnt && 'opacity-55')} ref={color ? conVar('--cc', color) : undefined} onClick={() => onCambiar(v)}>
      {color ? <i className="size-2 rounded-full punto-categoria" aria-hidden="true" /> : <Icono n="layers" className="size-4" />}{nom}
      <b className="min-w-5 rounded-full bg-muted px-2 text-center text-2xs text-muted-foreground">{nf(cnt)}</b></button>);
  return (
    <div className="desliza-desvanece flex min-w-0 gap-2 overflow-x-auto py-1 pr-8" role="radiogroup" aria-label="Categoría">
      {chip('', 'Todas', base, null)}
      {cats.map((c) => chip(String(c.id), c.nombre, n[String(c.id)] ?? 0, c.color))}
      {cats.length > 0 && (n['0'] ?? 0) > 0 && chip('0', 'Sin categoría', n['0'] ?? 0, 'var(--ck-muted)')}
    </div>
  );
}

interface PF { f: F; q: string; setQ: (v: string) => void; poner: (o: Partial<F>) => void; limpiar: () => void; hay: boolean; n: Record<Clas, number>; tipos: { grupo: string; items: [string, number][] }[] }
export function Filtros({ f, q, setQ, poner, limpiar, hay, n, tipos }: PF) {
  const opTipos = [{ valor: TODOS, etiqueta: 'Todos los tipos' }, ...tipos.flatMap((g) => [
    ...(g.grupo ? [{ valor: `__g:${g.grupo}`, etiqueta: g.grupo, deshabilitada: true }] : []),
    ...g.items.map(([t, c]) => ({ valor: t, etiqueta: `${t} (${nf(c)})` }))])];
  return (
    <div className="grid gap-4" role="search">
      <div className="ck-search"><Icono n="search" /><input type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, tipo o texto de la plantilla…" aria-label="Buscar plantillas" autoComplete="off" /></div>
      <div className="flex flex-wrap items-center gap-2">
        <Seleccion aria-label="Tipo de estudio" className="min-w-0 flex-1 basis-52" valor={f.tipo || TODOS} onCambiar={(v) => poner({ tipo: v === TODOS ? '' : v })} opciones={opTipos} />
        <Alternar etiqueta="Clasificación" valor={f.clas} onCambiar={(v) => poner({ clas: v as Clas })} opciones={CLAS.map((c) => ({ valor: c.v, etiqueta: `${c.t} · ${nf(n[c.v])}`, icono: c.ico }))} />
        <Seleccion aria-label="Estado" className="min-w-0 flex-1 basis-44" valor={f.estado || AMBAS} onCambiar={(v) => poner({ estado: (v === AMBAS ? '' : v) as F['estado'] })}
          opciones={[{ valor: AMBAS, etiqueta: 'Activas e inactivas' }, { valor: '1', etiqueta: 'Solo activas' }, { valor: '0', etiqueta: 'Solo inactivas' }]} />
        <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!hay} onClick={() => { setQ(''); limpiar(); }} />
      </div>
    </div>
  );
}
