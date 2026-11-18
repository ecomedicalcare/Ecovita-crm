import type { EvalLinea, NotaLinea, OpcionesEval } from '@ecovita/shared';
import { Link } from 'react-router-dom';
import { Icono, fecha, hace, nf } from '@/kit';
import { crm } from '../api';
import { Vigencia } from '../Tabla';
import { CLASIF, ESTADO, EVOL, NOTA_EST, drTxt } from '../util';

/**
 * La evaluación elegida, arriba y grande (Historia.pintarActual): estado y clasificación, vigencia, médico, empresa,
 * conclusión, estudios cargados y sus notas de evolución. Los estudios se abren en el visor del CRM hasta evaluacion-3.
 */
const COLOR_EVOL = { ok: '#059669', info: '#0284c7', danger: '#dc2626' } as const;

export function Nota({ n }: { n: NotaLinea }) {
  const ev = EVOL[n.evolucion], st = NOTA_EST[n.estado] ?? [n.estado, 'warn'];
  return (
    <a className="em-nota" href={crm.notas(n.evaluacion_id, n.id)} target="_blank" rel="noopener">
      <span className="em-nota__pt" style={{ ['--k' as string]: ev ? COLOR_EVOL[ev[1]] : '#94a3b8' }} />
      <span className="em-nota__t"><b>{n.codigo || 'Nota'}</b> <small>{fecha(n.fecha)}{n.medico ? ` · ${drTxt(n.medico, n.medico_sexo)}` : ''}</small>
        {n.analisis && <em>{n.analisis}</em>}</span>
      <span className="em-nota__tags">{ev && <span className={`ck-tag ck-tag--${ev[1]}`}><Icono n={ev[2]} /> {ev[0]}</span>}{st[0] && <span className={`ck-tag ck-tag--${st[1]}`}>{st[0]}</span>}</span>
    </a>
  );
}

const ICO_EXT: Record<string, string> = { pdf: 'file-text', jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', gif: 'image', dcm: 'scan' };

export function Actual({ e, reciente, volver }: { e: EvalLinea; reciente: EvalLinea | null; volver: () => void; op: OpcionesEval }) {
  const esRec = !reciente || reciente.id === e.id, est = ESTADO[e.estado] ?? [e.estado, 'warn', 'circle'], cl = e.clasificacion ? CLASIF[e.clasificacion] : null;
  return (
    <div className="em-hi__cur">
      <div className="em-hi__fila">
        <span className={`em-hi__badge${esRec ? '' : ' is-sel'}`}>{esRec ? 'Más reciente' : 'Seleccionada'}</span>
        {!esRec && <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={volver}><Icono n="undo-2" /> Volver a la más reciente</button>}
      </div>
      <h3 className="em-hi__t"><span className="ck-code">{e.codigo || `#${e.id}`}</span> <span className={`ck-tag ck-tag--${est[1]}`}><Icono n={est[2]} /> {est[0]}</span>
        {cl && <span className={`ck-tag ck-tag--${cl[1]}`}><Icono n={cl[2]} /> {cl[0]}</span>}</h3>
      <div className="em-hi__meta"><span><Icono n="calendar" /> {fecha(e.creado)} · {hace(e.creado)}</span>
        {e.doc_id && <span className="em-hi__ok"><Icono n="file-signature" /> Consentimiento firmado</span>}</div>
      <div className="em-hi__grid">
        <div className="em-hi__vig"><Vigencia e={e} /></div>
        <div className="em-hi__doc"><span className="ck-lbl">Médico que firma</span><b>{e.medico ? drTxt(e.medico, e.medico_sexo) : <span className="ck-muted">Médico del sistema</span>}</b></div>
        <div className="em-hi__doc"><span className="ck-lbl">Empresa</span><b>{e.empresa ? <><Icono n="building-2" /> {e.empresa}</> : <span className="ck-muted">Particular</span>}</b></div>
      </div>
      {e.aptitud && <p className="em-hi__apt"><Icono n="badge-check" /> Aptitud: <b>{e.aptitud.replace(/_/g, ' ')}</b></p>}
      {e.conclusion && <p className="em-hi__concl">{e.conclusion}</p>}
      <div className="em-hi__est">
        <div className="em-hi__esth"><span><Icono n="folder-heart" /> Estudios <b>{nf(e.archivos.length)}</b></span>
          <a className="ck-btn ck-btn--soft ck-btn--sm" href={crm.estudios(e.id)} target="_blank" rel="noopener"><Icono n="monitor" /> {e.archivos.length ? 'Abrir visor' : 'Visor y subir'}</a></div>
        {e.archivos.length ? <ul className="em-hi__arch">{e.archivos.slice(0, 6).map((a) => (
          <li key={a.id}><Icono n={ICO_EXT[a.ext] ?? 'file'} /><span>{a.nombre}</span><small>{a.ext.toUpperCase()}{a.fecha ? ` · ${fecha(a.fecha)}` : ''}</small></li>))}
          {e.archivos.length > 6 && <li className="ck-muted">+{nf(e.archivos.length - 6)} más</li>}</ul>
          : <p className="ck-muted em-hi__vacio"><Icono n="inbox" /> Sin análisis ni imágenes cargados.</p>}
      </div>
      {e.notas.length > 0 && <div className="em-hi__notas">
        <h4 className="em-hi__h"><Icono n="notebook-pen" /> Notas de evolución · {nf(e.notas.length)}</h4>
        {e.notas.slice(0, 4).map((n) => <Nota key={n.id} n={n} />)}
        {e.notas.length > 4 && <a className="em-hi__mas" href={crm.notas(e.id)} target="_blank" rel="noopener">Ver las {nf(e.notas.length)} notas <Icono n="arrow-right" /></a>}
      </div>}
    </div>
  );
}

/** Botones del pie del panel: abrir, editar, PDF, notas y consentimiento. */
export function Pie({ e, cons, crear }: { e: EvalLinea; cons: string | null; crear: boolean }) {
  const fin = e.estado === 'finalizado';
  return <>
    <a className="ck-btn ck-btn--primary" href={crm.ver(e.id)} target="_blank" rel="noopener"><Icono n="eye" /> Abrir</a>
    {crear && e.estado !== 'anulado' && <a className="ck-btn ck-btn--ghost" href={crm.editar(e.id)} target="_blank" rel="noopener"><Icono n="pencil" /> Editar</a>}
    {fin && <a className="ck-btn ck-btn--ghost" href={crm.pdf(e.id)} target="_blank" rel="noopener"><Icono n="file-text" /> PDF</a>}
    {fin && <a className="ck-btn ck-btn--ghost" href={crm.notas(e.id)} target="_blank" rel="noopener"><Icono n="notebook-pen" /> {e.notas.length ? 'Notas' : 'Nota de evolución'}</a>}
    {fin && cons && <Link className="ck-btn ck-btn--ghost" to={cons}><Icono n="clipboard-list" /> Consentimiento</Link>}
  </>;
}
