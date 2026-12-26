import { useState } from 'react';
import { Boton, BotonIcono, Icono } from '@/kit';
import type { Borrador, PlantillaB } from '../useBorrador';
import { cn } from '@/lib/utils';
import { conK } from '../clases';

/** Cada plantilla de la lista: franja de su color a la izquierda, marcada al elegirla. */
const ITEM = 'relative flex items-center gap-1 rounded-lg border border-transparent bg-card transition animable:duration-200 before:absolute before:inset-y-1/4 before:left-0 before:w-1 before:rounded-full before:bg-k';
const ITEM_BTN = 'flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent py-2 pr-1 pl-2 text-left text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary pointer-coarse:min-h-12';
const ITEMS = 'm-0 flex list-none flex-col gap-1 p-0';
/** Símbolo (Lx, Rx…) en letra de imprenta sobre el color del tipo, suave. */
export const SIMBOLO = 'grid h-8 min-w-8 flex-none place-items-center rounded-md bg-k/13 px-1 font-receta text-base leading-none font-extrabold text-k italic';

/**
 * Lista de plantillas (cfgImplLista / cfgImplSis del CRM): las editables se ordenan arrastrando (mouse) o con las
 * flechas ↑ ↓ (táctil y teclado); Receta y General quedan abajo, «Del sistema». Cada una dice su uso del mes.
 */
export function ListaTipos({ b, uso }: { b: Borrador; uso: Record<string, number> }) {
  const [arr, setArr] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const editables = b.pls.filter((p) => !p.borrar && p.tipo !== 'sistema'), sistema = b.pls.filter((p) => !p.borrar && p.tipo === 'sistema');
  const fila = (p: PlantillaB, i: number, n: number) => {
    const sis = p.tipo === 'sistema', u = uso[p.clave] ?? 0;
    return (
      <li key={p.uid} className={cn(ITEM, p.uid === b.actual?.uid && 'border-k/45 bg-k/8 shadow-md', !p.activo && 'opacity-60', sobre === p.uid && 'border-dashed border-primary', arr === p.uid && 'opacity-45')}
        style={conK(p.color)} draggable={!sis}
        onDragStart={(e) => { setArr(p.uid); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.uid); }}
        onDragEnd={() => { setArr(null); setSobre(null); }}
        onDragOver={(e) => { if (!arr || sis) return; e.preventDefault(); setSobre(p.uid === arr ? null : p.uid); }}
        onDrop={(e) => { e.preventDefault(); if (arr && !sis) b.soltar(arr, p.uid); setArr(null); setSobre(null); }}>
        <button type="button" className={ITEM_BTN} aria-pressed={p.uid === b.actual?.uid} onClick={() => b.setSel(p.uid)}>
          {!sis && <span className="grid cursor-grab text-muted-foreground [&>svg]:size-4" aria-hidden="true"><Icono n="grip-vertical" /></span>}
          <span className={SIMBOLO}>{p.simbolo}</span>
          <span className="flex min-w-0 flex-col [&>b]:truncate [&>b]:text-sm [&>small]:truncate [&>small]:text-xs [&>small]:text-muted-foreground"><b>{p.tipo === 'propia' && p.icono ? `${p.icono} ` : ''}{p.nombre || 'Sin nombre'}</b>
            <small>{p.activo ? (u ? `${u} este mes` : 'sin uso este mes') : 'apagada'}{p.tipo === 'propia' ? ' · propia' : ''}{p.ambito === 'ordenes' ? ' · Órdenes' : ''}</small></span>
        </button>
        {!sis && <span className="flex flex-col pr-1 pointer-coarse:flex-row pointer-coarse:gap-1">
          <BotonIcono icono="chevron-up" etiqueta={`Subir ${p.nombre}`} disabled={i === 0} onClick={() => b.mover(p.uid, -1)} />
          <BotonIcono icono="chevron-down" etiqueta={`Bajar ${p.nombre}`} disabled={i === n - 1} onClick={() => b.mover(p.uid, 1)} />
        </span>}
      </li>);
  };
  return (
    <nav className="flex min-w-0 flex-col gap-2" aria-label="Plantillas">
      <div className="flex items-center justify-between gap-2 px-1"><b>Documentos</b><Boton variante="primary" tamano="sm" icono="plus" onClick={b.nueva}>Nueva</Boton></div>
      <ol className={ITEMS}>{editables.length ? editables.map((p, i) => fila(p, i, editables.length)) : <li className="p-4 text-center text-sm text-muted-foreground">Sin plantillas</li>}</ol>
      <div className="mt-2 flex items-center gap-2 px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase [&>svg]:size-3.5"><Icono n="lock" /> Del sistema</div>
      <ol className={ITEMS}>{sistema.map((p, i) => fila(p, i, sistema.length))}</ol>
      <p className="m-0 flex gap-2 px-1 text-xs text-muted-foreground [&>svg]:size-3.5 [&>svg]:flex-none"><Icono n="grip-vertical" /> Arrastra (o usa las flechas) para cambiar el orden de las pestañas al emitir.</p>
    </nav>
  );
}
