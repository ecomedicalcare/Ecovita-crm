import type { CSSProperties, KeyboardEvent } from 'react';
import type { EvalLinea } from '@ecovita/shared';
import { Boton, BotonEnlace, Codigo, Icono, fecha, hace, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { crm } from '../api';
import { menuPdf } from '../pdf/acciones';
import { ESTADO, EVOL, colorEval, drTxt, lapso, mesAnio } from '../util';
import { Bloque } from './Bloque';
import { ANIO, FILA_SUAVE, LINEA, LISTA, MAPA, MAPA_EJE, MAPA_FECHA, NODO, SEPARACION, mapaPunto, punto, tarjeta } from './clases';

const color = (e: EvalLinea, mas?: CSSProperties) => ({ '--k': colorEval(e), ...mas }) as CSSProperties;

/** Cuántos días distintos tienen evaluación (con uno solo, la franja no dice nada). */
export const diasDistintos = (L: EvalLinea[]) => new Set(L.map((e) => e.creado.slice(0, 10))).size;

/** Franja con el tiempo real entre evaluaciones: un punto por día; toca la elegida o la más reciente de ese día. */
export function Mapa({ L, sel, elegir }: { L: EvalLinea[]; sel: number; elegir: (id: number) => void }) {
  const t = (e: EvalLinea) => new Date(`${e.creado.slice(0, 10)}T12:00:00`).getTime();
  const dias = [...new Set(L.map((e) => e.creado.slice(0, 10)))].reverse().map((dia) => { const de = L.filter((e) => e.creado.startsWith(dia)); return { n: de.length, e: de.find((e) => e.id === sel) ?? de[0]! }; });
  const min = t(L[L.length - 1]!), rango = Math.max(1, t(L[0]!) - min);
  return (
    <div className={MAPA} role="group" aria-label="Evaluaciones en el tiempo"><span className={MAPA_EJE} />
      {dias.map(({ e, n }) => <button type="button" key={e.id} className={mapaPunto(e.id === sel, e.estado === 'anulado')} aria-pressed={e.id === sel}
        style={color(e, { left: `${(3 + ((t(e) - min) / rango) * 94).toFixed(2)}%` })} title={n > 1 ? `${n} evaluaciones · ${fecha(e.creado)}` : `${e.codigo} · ${fecha(e.creado)}`}
        aria-label={`Evaluación ${e.codigo} del ${fecha(e.creado)}${n > 1 ? ` (${n} ese día)` : ''}`} onClick={() => elegir(e.id)} />)}
      <small className={`${MAPA_FECHA} left-0`}>{mesAnio(L[L.length - 1]!.creado)}</small><small className={`${MAPA_FECHA} right-0`}>{mesAnio(L[0]!.creado)}</small>
    </div>
  );
}

/** Línea de tiempo por año con sus notas y estudios. ↑ y ↓ la recorren; Enter elige la evaluación. */
export function Linea({ L, sel, elegir }: { L: EvalLinea[]; sel: number; elegir: (id: number) => void }) {
  const anios = [...new Set(L.map((e) => e.creado.slice(0, 4)))];
  const tecla = (ev: KeyboardEvent<HTMLLIElement>, id: number) => {
    if (ev.key === 'Enter' && ev.target === ev.currentTarget) { ev.preventDefault(); elegir(id); return; }
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    const todos = [...(ev.currentTarget.closest('[data-linea]')?.querySelectorAll<HTMLElement>('[data-nodo]') ?? [])];
    const s = todos[todos.indexOf(ev.currentTarget) + (ev.key === 'ArrowDown' ? 1 : -1)];
    if (s) { ev.preventDefault(); s.focus(); }
  };
  return (
    <Bloque titulo="Línea de tiempo" icono="git-commit-vertical"><div data-linea="" className="grid grid-cols-1 gap-6">
      {anios.map((a) => { const de = L.filter((e) => e.creado.startsWith(a)); return (
        <div key={a}><h4 className={ANIO}>{a}</h4>
          <ol className={LINEA} aria-label={`Evaluaciones de ${a}`}>
            {de.map((e, i) => <Nodo key={e.id} e={e} on={e.id === sel} antes={de[i + 1]} tecla={tecla} elegir={elegir} />)}
          </ol>
        </div>); })}
    </div></Bloque>
  );
}

function Nodo({ e, on, antes, tecla, elegir }: { e: EvalLinea; on: boolean; antes?: EvalLinea; tecla: (ev: KeyboardEvent<HTMLLIElement>, id: number) => void; elegir: (id: number) => void }) {
  const est = ESTADO[e.estado], dias = e.estado === 'finalizado' ? e.dias_restantes : null;
  return <>
    <li data-nodo="" className={NODO} style={color(e)} tabIndex={on ? 0 : -1} aria-current={on || undefined} onKeyDown={(ev) => tecla(ev, e.id)}
      onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button')) elegir(e.id); }}>
      <span className={punto(e.estado)} aria-hidden="true" />
      <div className={tarjeta(on, e.estado === 'anulado')}>
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{fecha(e.creado)} · {hace(e.creado)}</span><Insignia tono={est[1]} icono={est[2]}>{est[0]}</Insignia></div>
        <div className="flex flex-wrap items-center gap-2 text-sm"><Codigo>{e.codigo || `#${e.id}`}</Codigo><b className="font-semibold">{e.empresa ?? 'Particular'}</b></div>
        <p className="m-0 text-xs text-muted-foreground">{[e.medico ? drTxt(e.medico, e.medico_sexo) : 'Médico del sistema', dias === null ? '' : dias < 0 ? 'vencida' : `${nf(dias)} días de vigencia`].filter(Boolean).join(' · ')}</p>
        {e.conclusion && <p className="m-0 line-clamp-2 text-sm">{e.conclusion}</p>}
        {(e.notas.length > 0 || e.archivos.length > 0) && <ul className={LISTA}>
          {e.notas.slice(0, 3).map((n) => { const ev = EVOL[n.evolucion]; return <li key={n.id} className={FILA_SUAVE}><Icono n="notebook-pen" /><span className="min-w-0 flex-1">{n.codigo || 'Nota'} · {fecha(n.fecha)}</span>{ev && <Insignia tono={ev[1]}>{ev[0]}</Insignia>}</li>; })}
          {e.notas.length > 3 && <li className="text-xs text-muted-foreground">+{nf(e.notas.length - 3)} nota(s) más</li>}
          {e.archivos.length > 0 && <li className={FILA_SUAVE}><Icono n="folder-heart" /><span className="min-w-0">{nf(e.archivos.length)} estudio{e.archivos.length === 1 ? '' : 's'} · último {fecha(e.archivos[0]!.fecha)}</span></li>}
        </ul>}
        <div className="flex flex-wrap gap-2">
          {!on && <Boton variante="soft" tamano="sm" icono="eye" onClick={() => elegir(e.id)}>Ver aquí</Boton>}
          <BotonEnlace variante="ghost" tamano="sm" icono="arrow-right" href={crm.ver(e.id)}>Abrir</BotonEnlace>
          {e.estado === 'finalizado' && <Boton variante="ghost" tamano="sm" icono="file-text" onClick={(ev) => menuPdf(ev.currentTarget, e.id)}>PDF</Boton>}
        </div>
      </div>
    </li>
    {antes && <li className={SEPARACION}><Icono n="arrow-up" /> {lapso(antes.creado, e.creado)} después</li>}
  </>;
}
