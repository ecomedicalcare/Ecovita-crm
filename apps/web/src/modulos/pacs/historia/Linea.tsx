import { Link } from 'react-router-dom';
import { useState } from 'react';
import type { EstudioLineaPacs } from '@ecovita/shared';
import { MODALIDAD_PACS, lapsoPacs } from '@ecovita/shared';
import { Icono, fecha, hace, nf } from '@/kit';
import * as api from '../api';
import { InformeVig, TagModal, nombreMed } from '../comun/piezas';
import * as pdf from '../pdf';

/** Línea de tiempo por año (12 a la vista y «ver más»; cancelados aparte), con casilla para la selección de la lista. */
interface Props { L: EstudioLineaPacs[]; sel: number; elegir: (id: number) => void; meses: number; marcadas: number[]; marcar: (id: number, on: boolean) => void }
const TOPE = 12;

export function Linea({ L, sel, elegir, meses, marcadas, marcar }: Props) {
  const [todos, setTodos] = useState(false);
  const vivos = L.filter((e) => e.estado !== 'cancelado'), canc = L.filter((e) => e.estado === 'cancelado');
  const vis = todos ? vivos : vivos.slice(0, TOPE);
  const anios = [...new Set(vis.map((e) => e.solicitado.slice(0, 4)))];
  const tecla = (ev: React.KeyboardEvent<HTMLLIElement>, id: number) => {
    if (ev.key === 'Enter' && ev.target === ev.currentTarget) { ev.preventDefault(); elegir(id); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) return;
    const n = [...document.querySelectorAll<HTMLElement>('.px-tl__node')].filter((x) => x.offsetParent), i = n.indexOf(ev.currentTarget);
    const s = n[ev.key === 'Home' ? 0 : ev.key === 'End' ? n.length - 1 : i + (ev.key === 'ArrowDown' ? 1 : -1)];
    if (s) { ev.preventDefault(); s.focus(); }
  };
  const nodo = (e: EstudioLineaPacs) => {
    const on = e.id === sel, pt = e.estado === 'cancelado' ? 'is-can' : e.informe?.estado === 'final' ? 'is-full' : e.informe ? 'is-half' : '';
    return (
      <li key={e.id} className={`px-tl__node${on ? ' is-on' : ''}${e.estado === 'cancelado' ? ' is-cancelado' : ''}`} style={{ ['--k' as string]: MODALIDAD_PACS[e.modalidad]?.color }}
        tabIndex={on ? 0 : -1} aria-current={on} onKeyDown={(ev) => tecla(ev, e.id)} onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) elegir(e.id); }}>
        <span className={`px-tl__pt ${pt}`} aria-hidden="true" />
        <div className="px-tl__card">
          <div className="px-tl__h"><span>{fecha(e.solicitado)} · {hace(e.solicitado)}</span><InformeVig e={e} meses={meses} largo={false} /></div>
          <div className="px-tl__t"><TagModal m={e.modalidad} /> <b>{e.tipo}</b></div>
          <div className="px-tl__d">{e.interpreta ? <><Icono n="stethoscope" /> {nombreMed(e.interpreta, e.interpreta_sexo)}</> : <span className="ck-muted"><Icono n="user-round-x" /> Sin médico asignado</span>}
            {e.imagenes > 0 && <> · <Icono n="image" /> {nf(e.imagenes)}</>}</div>
          {e.conclusion && <p className="px-tl__q">«{e.conclusion}»</p>}
          <div className="px-tl__acts">
            <label className="px-tl__chk" title="Seleccionar para descargar, enviar o exportar"><input type="checkbox" checked={marcadas.includes(e.id)}
              onChange={(ev) => marcar(e.id, ev.target.checked)} aria-label={`Seleccionar ${e.numero}`} /></label>
            {!on && <button type="button" className="ck-btn ck-btn--soft ck-btn--xs" onClick={() => elegir(e.id)}><Icono n="eye" /> Ver</button>}
            <Link className="ck-btn ck-btn--ghost ck-btn--xs" to={api.rutas.ver(e.id)}><Icono n="monitor" /> Visor</Link>
            {e.informe && <button type="button" className="ck-btn ck-btn--ghost ck-btn--xs" onClick={() => pdf.verPdf(e.id)}><Icono n="file-text" /> PDF</button>}
          </div>
        </div>
      </li>);
  };
  if (!vis.length && !canc.length) return <p className="ck-muted">Sin estudios de esta modalidad.</p>;
  return (
    <div><h4 className="px-hi__h"><Icono n="git-commit-vertical" /> Línea de tiempo</h4>
      {anios.map((a) => { const de = vis.filter((e) => e.solicitado.startsWith(a)); return (
        <div key={a}><div className="px-tl__year">{a}</div>
          <ol className="px-tl" aria-label={`Estudios de ${a}`}>
            {de.flatMap((e, i) => { const sig = de[i + 1]; return [nodo(e),
              sig && <li key={`g${e.id}`} className="px-tl__gap" aria-hidden="true"><Icono n="arrow-up" /> {lapsoPacs(sig.solicitado, e.solicitado)} después</li>]; })}
          </ol></div>); })}
      {!todos && vivos.length > TOPE && <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm px-tl__mas" onClick={() => setTodos(true)}><Icono n="chevrons-down" /> Ver {nf(vivos.length - TOPE)} más</button>}
      {canc.length > 0 && <details className="px-tl__canc"><summary><Icono n="ban" /> Cancelados ({nf(canc.length)})</summary><ol className="px-tl">{canc.map(nodo)}</ol></details>}
    </div>
  );
}
