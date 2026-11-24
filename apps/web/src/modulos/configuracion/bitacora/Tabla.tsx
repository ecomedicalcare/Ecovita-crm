import type { DatosBitacora, FilaBitacora } from '@ecovita/shared';
import { CAT_INFO } from '@ecovita/shared';
import { BotonIcono, Icono, Paginacion } from '@/kit';

/** Lista de la bitácora con la tabla del kit (.ck-filas, título «Acciones») y la paginación del kit dentro de la lista. */
const fh = (iso: string) => new Date(iso).toLocaleString('es-DO', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' });

function Fila({ x, i, ver, persona }: { x: FilaBitacora; i: number; ver: (id: number) => void; persona: (uid: number) => void }) {
  const [l, c, ic] = CAT_INFO[x.cat];
  return (
    <div role="row" className="ck-fila is-click cfg-bt-fila" style={{ ['--i' as string]: Math.min(i, 12), ['--k' as string]: c }} onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) ver(x.id); }}>
      <div className="ck-fila__main ck-rec"><span className="ck-rec__ico cfg-bt-cat" title={l}><Icono n={ic} /></span>
        <div className="ck-rec__t"><b className="ck-rec__name">{x.descripcion || x.accion}</b><span className="ck-rec__sub"><span className="ck-code">{x.accion}</span>{x.cambios && <span className="cfg-bt-diff"><Icono n="git-compare" /> antes / después</span>}</span></div></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Persona</span>{x.uid ? <button type="button" className="cfg-bt-per" onClick={() => persona(x.uid!)} title="Filtrar por esta persona">{x.usuario}</button> : <b>{x.usuario}</b>}<small>{x.rol}</small></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Módulo</span><span className="ck-tag">{x.modulo || '—'}</span></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Cuándo</span><b>{fh(x.fecha)}</b><small>{x.ip || 'sin IP'}</small></div>
      <div className="ck-fila__acts"><BotonIcono icono="eye" etiqueta="Ver el detalle" onClick={() => ver(x.id)} /></div>
    </div>
  );
}

export function TablaBitacora({ d, ver, persona, ir }: { d: DatosBitacora; ver: (id: number) => void; persona: (uid: number) => void; ir: (p: number) => void }) {
  if (!d.items.length) return <div className="ck-empty"><div className="ck-empty__ico"><Icono n="search-x" /></div><div className="ck-empty__t">Nada en este rango</div><div className="ck-empty__s">Cambia las fechas o quita algún filtro.</div></div>;
  const desde = (d.page - 1) * 25 + 1;
  return <>
    <div className="ck-filas-cont"><div className="ck-filas is-sinchk cfg-bt-filas" role="table" aria-label="Bitácora">
      <div className="ck-fila is-cab" role="row"><span role="columnheader">Qué pasó</span><span role="columnheader">Persona</span><span role="columnheader">Módulo</span><span role="columnheader">Cuándo</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
      {d.items.map((x, i) => <Fila key={x.id} x={x} i={i} ver={ver} persona={persona} />)}
    </div></div>
    <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={desde} hasta={desde + d.items.length - 1} onIr={ir} />
  </>;
}
