import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CLASIF_RS, ORDEN_CLASIF, type DatosRs, type FilaRs, type FiltrosRs } from '@ecovita/shared';
import { Icono, Paginacion, fecha, iniciales, nf, EstadoCarga } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveLista, lista, rutas } from './api';

/**
 * «Listado de pacientes evaluados» (tabla de reporte-salud.php) con la lista del kit (.ck-lista + .ck-filas): búsqueda y
 * filtro por clasificación o estudios pendientes en el servidor, 25 por página (O2). Cada fila abre la evaluación.
 */
const HAB: Record<string, [string, string]> = { tabaco: ['cigarette', 'Tabaquismo'], alcohol: ['wine', 'Alcohol'], drogas: ['pill', 'Sustancias'] };
const APT: Record<string, [string, string]> = { apto: ['Apto', 'ok'], apto_restricciones: ['Apto con restricciones', 'warn'], pendiente: ['Pendiente', 'info'], no_apto: ['No apto', 'danger'] };

export function ListadoRs({ f, d, clas, setClas, verEval }: { f: FiltrosRs; d: DatosRs; clas: string; setClas: (c: string) => void; verEval: boolean }) {
  const [q, setQ] = useState(''), [qq, setQq] = useState(''), [page, setPage] = useState(1);
  const nav = useNavigate();
  useEffect(() => { const t = window.setTimeout(() => { setQq(q.trim()); setPage(1); }, 300); return () => window.clearTimeout(t); }, [q]);
  useEffect(() => setPage(1), [clas, f]);
  const k = claveLista(f, page, qq, clas);
  const { datos: p, actualizando, error, recargar } = useConsulta(k, () => lista(k), { mantener: true });
  const chip = (v: string, t: string, n: number, color: string, ico?: string) => (
    <button key={v || 'todos'} type="button" className={`rs-chip${clas === v ? ' is-on' : ''}`} style={{ ['--k' as string]: color }} aria-pressed={clas === v} onClick={() => setClas(v)}>
      {ico && <Icono n={ico} />} {t} <b>{nf(n)}</b></button>);
  return (
    <div className="ck-card ck-lista rs-lista">
      <div className="ck-lista__tools rs-lista__tools">
        <div className="ck-search rs-lista__q"><Icono n="search" /><input type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Paciente, empresa, código o diagnóstico…" aria-label="Buscar en el listado" /></div>
        <div className="rs-chips" role="group" aria-label="Filtrar por clasificación">
          {chip('', 'Todos', d.total, 'var(--ck-acc)')}
          {ORDEN_CLASIF.filter((c) => d.kpi[c] > 0).map((c) => chip(c, CLASIF_RS[c].t, d.kpi[c], CLASIF_RS[c].color, CLASIF_RS[c].ico))}
          {d.kpi.pendientes > 0 && chip('pendientes', 'Estudios pendientes', d.kpi.pendientes, '#7c3aed', 'hourglass')}
        </div>
        <span className="ck-count">{actualizando && <span className="em-vivo" aria-label="Actualizando" />}<b>{nf(p?.total ?? 0)}</b> paciente(s)</span>
      </div>
      {!p && error ? <EstadoCarga q={{ cargando: false, error, recargar }} titulo="No se pudo cargar la lista" /> : !p ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : !p.items.length ? (
        <div className="ck-empty"><div className="ck-empty__ico"><Icono n="search-x" /></div><div className="ck-empty__t">Ningún paciente coincide</div>
          <div className="ck-empty__s">Cambia la búsqueda o la clasificación.</div></div>
      ) : (
        <div className="ck-filas-cont"><div className="ck-filas rs-filas" role="table" aria-label="Pacientes evaluados">
          <div className="ck-fila is-cab" role="row">
            <span role="columnheader">Paciente</span><span role="columnheader">Empresa</span><span role="columnheader">Diagnóstico principal</span>
            <span role="columnheader">Hábitos</span><span role="columnheader">Estudios</span><span role="columnheader">Clasificación</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
          </div>
          {p.items.map((x, i) => <Fila key={x.id} x={x} i={i} verEval={verEval && (d.modo !== 'empresa' || x.identificable)} abrir={() => (d.modo !== 'empresa' || x.identificable) && nav(rutas.evaluacion(x.id))} />)}
        </div></div>
      )}
      {p && p.total > 0 && <Paginacion pagina={p.page} paginas={p.pages} total={p.total} desde={p.desde_n} hasta={p.hasta_n} onIr={setPage} />}
    </div>
  );
}

function Fila({ x, i, verEval, abrir }: { x: FilaRs; i: number; verEval: boolean; abrir: () => void }) {
  const c = CLASIF_RS[x.clasificacion], apt = x.aptitud ? APT[x.aptitud] : null, nom = `${x.nombre} ${x.apellido}`.trim();
  return (
    <div role="row" className={`ck-fila${verEval ? ' is-click' : ''}`} style={{ ['--i' as string]: Math.min(i, 14), ['--k' as string]: c.color }}
      onClick={(ev) => { if (verEval && !(ev.target as HTMLElement).closest('a, button')) abrir(); }}>
      <div className="ck-fila__main ck-rec">
        <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: c.color }}>{iniciales(nom)}</span>
        <div className="ck-rec__t">{verEval ? <Link className="ck-rec__name" to={rutas.evaluacion(x.id)}>{nom}</Link> : <b className="ck-rec__name">{nom}</b>}
          <span className="ck-rec__sub">{[x.edad != null ? `${x.edad} años` : '', x.sexo || '', fecha(x.fecha)].filter(Boolean).join(' · ')} · <span className="ck-code">{x.codigo}</span></span></div>
      </div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Empresa</span>{x.empresa ?? <span className="ck-muted">Particular</span>}</div>
      <div className="ck-fila__t rs-diag"><span className="ck-fila__lbl">Diagnóstico principal</span>{x.diagnostico}</div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Hábitos</span>{x.habitos.length ? <span className="rs-habs">{x.habitos.map((h) =>
        <span key={h.tipo} className="rs-hab" title={`${HAB[h.tipo]![1]}${h.detalle ? `: ${h.detalle}` : ''}`}><Icono n={HAB[h.tipo]![0]} /><span className="sr-only">{HAB[h.tipo]![1]}</span></span>)}</span> : <span className="ck-muted">—</span>}</div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Estudios</span>{x.pendientes.length
        ? <span className="ck-tag ck-tag--viol" title={x.pendientes.join(', ')}><Icono n="hourglass" /> {x.pendientes.length} pend.</span>
        : <span className="rs-ok" title="Sin estudios pendientes"><Icono n="circle-check" /><span className="sr-only">Sin pendientes</span></span>}</div>
      <div className="rs-tags"><span className={`ck-tag ck-tag--${c.tono}`}><Icono n={c.ico} /> {c.t}</span>
        {apt && <span className={`ck-tag ck-tag--${apt[1]}`} title="Aptitud de la evaluación"><Icono n="badge-check" /> {apt[0]}</span>}</div>
      <div className="ck-fila__acts">{verEval && <Link className="ck-iconbtn" to={rutas.evaluacion(x.id)} title="Ver evaluación" aria-label={`Ver la evaluación de ${nom}`}><Icono n="eye" /></Link>}</div>
    </div>
  );
}
