import { useState } from 'react';
import { lapsoPacs, type EstudioLineaPacs, type ModalidadPacs } from '@ecovita/shared';
import { Boton, BotonEnlace, Icono, fecha, hace, nf } from '@/kit';
import { cn } from '@/lib/utils';
import { BORDE_MOD, BOTON_XS, MEDIO_MOD, PUNTO_MOD } from '../comun/clases';
import * as api from '../api';
import { InformeVig, TagModal, nombreMed } from '../comun/piezas';
import * as pdf from '../pdf';

/** Línea de tiempo por año (12 a la vista y «ver más»; cancelados aparte), con casilla para la selección de la lista. */
interface Props { L: EstudioLineaPacs[]; sel: number; elegir: (id: number) => void; meses: number; marcadas: number[]; marcar: (id: number, on: boolean) => void }
const TOPE = 12;
/** Lista de la línea de tiempo: el eje gris a la izquierda y los puntos sobre él. */
const LINEA = 'relative m-0 list-none p-0 pl-6 before:absolute before:top-2.5 before:bottom-2.5 before:left-2 before:w-0.5 before:rounded-full before:bg-border';

export function Linea({ L, sel, elegir, meses, marcadas, marcar }: Props) {
  const [todos, setTodos] = useState(false);
  const vivos = L.filter((e) => e.estado !== 'cancelado'), canc = L.filter((e) => e.estado === 'cancelado');
  const vis = todos ? vivos : vivos.slice(0, TOPE);
  const anios = [...new Set(vis.map((e) => e.solicitado.slice(0, 4)))];
  const tecla = (ev: React.KeyboardEvent<HTMLLIElement>, id: number) => {
    if (ev.key === 'Enter' && ev.target === ev.currentTarget) { ev.preventDefault(); elegir(id); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) return;
    const n = [...document.querySelectorAll<HTMLElement>('[data-nodo]')].filter((x) => x.offsetParent), i = n.indexOf(ev.currentTarget);
    const s = n[ev.key === 'Home' ? 0 : ev.key === 'End' ? n.length - 1 : i + (ev.key === 'ArrowDown' ? 1 : -1)];
    if (s) { ev.preventDefault(); s.focus(); }
  };
  const nodo = (e: EstudioLineaPacs) => {
    const on = e.id === sel, m = (e.modalidad in BORDE_MOD ? e.modalidad : 'OTR') as ModalidadPacs, can = e.estado === 'cancelado';
    const pt = can ? 'border-muted-foreground bg-muted' : cn(BORDE_MOD[m], e.informe?.estado === 'final' ? PUNTO_MOD[m] : e.informe ? MEDIO_MOD[m] : 'bg-card');
    return (
      <li key={e.id} data-nodo="" className="group relative mb-2 cursor-pointer rounded-lg outline-none" tabIndex={on ? 0 : -1} aria-current={on} onKeyDown={(ev) => tecla(ev, e.id)} onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) elegir(e.id); }}>
        <span className={cn('absolute top-4 -left-6 size-4 rounded-full border-3', pt)} aria-hidden="true" />
        <div className={cn('grid gap-2 rounded-lg border border-border bg-muted p-2 px-4 transition-colors group-focus-visible:ring-3 group-focus-visible:ring-ring/50 hover:border-primary/40', on && 'border-primary/50 bg-card', can && 'opacity-65')}>
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>{fecha(e.solicitado)} · {hace(e.solicitado)}</span><InformeVig e={e} meses={meses} largo={false} /></div>
          <div className="flex flex-wrap items-center gap-2 text-sm"><TagModal m={e.modalidad} /> <b>{e.tipo}</b></div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground [&_svg]:size-3.5">{e.interpreta ? <><Icono n="stethoscope" /> {nombreMed(e.interpreta, e.interpreta_sexo)}</> : <span className="inline-flex items-center gap-2"><Icono n="user-round-x" /> Sin médico asignado</span>}
            {e.imagenes > 0 && <> · <Icono n="image" /> {nf(e.imagenes)}</>}</div>
          {e.conclusion && <p className="m-0 line-clamp-2 text-xs text-muted-foreground italic">«{e.conclusion}»</p>}
          <div className="flex flex-wrap items-center gap-1">
            <label className="inline-grid size-8 cursor-pointer place-items-center rounded-md border border-border bg-card pointer-coarse:size-12" title="Seleccionar para descargar, enviar o exportar"><input type="checkbox" checked={marcadas.includes(e.id)}
              onChange={(ev) => marcar(e.id, ev.target.checked)} aria-label={`Seleccionar ${e.numero}`} /></label>
            {!on && <Boton variante="soft" tamano="sm" icono="eye" className={BOTON_XS} onClick={() => elegir(e.id)}>Ver</Boton>}
            <BotonEnlace variante="ghost" tamano="sm" icono="monitor" className={BOTON_XS} href={api.rutas.ver(e.id)}>Abrir visor</BotonEnlace>
            {e.informe && <Boton variante="ghost" tamano="sm" icono="file-text" className={BOTON_XS} onClick={() => pdf.verPdf(e.id)}>Ver PDF</Boton>}
          </div>
        </div>
      </li>);
  };
  if (!vis.length && !canc.length) return <p className="m-0 text-sm text-muted-foreground">Sin estudios de esta modalidad.</p>;
  return (
    <div><h4 className="m-0 mb-2 flex items-center gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase [&>svg]:size-3.5"><Icono n="git-commit-vertical" /> Línea de tiempo</h4>
      {anios.map((a) => { const de = vis.filter((e) => e.solicitado.startsWith(a)); return (
        <div key={a}><div className="mt-4 mb-2 text-xs font-bold tracking-widest text-muted-foreground">{a}</div>
          <ol className={LINEA} aria-label={`Estudios de ${a}`}>
            {de.flatMap((e, i) => { const sig = de[i + 1]; return [nodo(e),
              sig && <li key={`g${e.id}`} className="-mt-1 mb-2 -ml-1 flex items-center gap-2 text-2xs text-muted-foreground [&>svg]:size-3" aria-hidden="true"><Icono n="arrow-up" /> {lapsoPacs(sig.solicitado, e.solicitado)} después</li>]; })}
          </ol></div>); })}
      {!todos && vivos.length > TOPE && <Boton variante="ghost" tamano="sm" icono="chevrons-down" className="ml-6" onClick={() => setTodos(true)}>Ver {nf(vivos.length - TOPE)} más</Boton>}
      {canc.length > 0 && <details className="mt-4"><summary className="mb-2 inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-muted-foreground pointer-coarse:min-h-12 [&>svg]:size-3.5"><Icono n="ban" /> Cancelados ({nf(canc.length)})</summary><ol className={LINEA}>{canc.map(nodo)}</ol></details>}
    </div>
  );
}
