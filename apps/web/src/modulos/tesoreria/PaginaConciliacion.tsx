import { Link, useParams, useSearchParams } from 'react-router-dom';
import type { Conciliacion, DetalleConciliacion } from '@ecovita/shared';
import { Icono } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { TrabajoConc } from './TrabajoConc';
import './tesoreria.css';
import './conciliacion.css';

/**
 * Conciliación bancaria (fin-7d1): /tesoreria/conciliacion/:id es la pantalla de trabajo de una; /tesoreria/conciliacion
 * ?banco=N es el historial de las de un banco (cerradas y la abierta).
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

export default function PaginaConciliacion() {
  const id = Number(useParams().id) || 0, banco = Number(useSearchParams()[0].get('banco')) || 0;
  const k = useConsulta<DetalleConciliacion | { items: Conciliacion[] }>(id ? `/api/tesoreria/conciliacion?id=${id}` : `/api/tesoreria/conciliaciones?banco=${banco}`, (): Promise<DetalleConciliacion | { items: Conciliacion[] }> => (id ? api.conciliacion(id) : api.conciliaciones(banco)), { mantener: true }).datos;
  const titulo = id && k && 'conciliacion' in k ? k.conciliacion : null, lista = !id && k && 'items' in k ? k.items : null;
  return (
    <div className="ck-page ck-apilado ts-page">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="scale" /></span> Conciliación bancaria</h1>
          <p className="ck-sub">{titulo ? <>{titulo.banco} · al {fd(titulo.hasta)} · <span className={`ck-tag ck-tag--${titulo.estado === 'cerrada' ? 'ok' : 'warn'}`}>{titulo.estado === 'cerrada' ? `Cerrada ${titulo.cerrada ?? ''}` : 'Abierta'}</span>{titulo.archivo ? ` · ${titulo.archivo}` : ''}</>
            : lista?.[0]?.banco ?? 'Historial del banco'}</p></div>
        <div className="ck-actions"><Link className="ck-btn ck-btn--ghost" to="/tesoreria?tab=conciliacion"><Icono n="arrow-left" /> Conciliación</Link></div>
      </header>
      {id ? <TrabajoConc id={id} /> : <section className="ck-card ck-lista" aria-busy={!lista}>
        {!lista ? <div className="eco-esqueleto"><i /><i /></div> : !lista.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="scale" /></div><div className="ck-empty__t">Este banco no tiene conciliaciones</div>
          <div className="ck-empty__s">Importa su extracto desde Tesorería › Conciliación.</div></div>
          : <div className="ck-filas-cont"><div className="ck-filas is-sinchk cc-hist" role="table" aria-label="Conciliaciones">
            <div className="ck-fila is-cab" role="row"><span>Corte</span><span>Saldo del banco</span><span>Líneas</span><span>Estado</span><span className="ck-fila__acts">Acciones</span></div>
            {lista.map((c) => <div key={c.id} role="row" className="ck-fila">
              <div className="ck-fila__t"><b>{fd(c.hasta)}</b><small>{c.desde ? `desde ${fd(c.desde)}` : ''}{c.archivo ? ` · ${c.archivo}` : ''}</small></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Saldo</span><b className="vt-num">{api.dinero(c.saldo_extracto)}</b></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Líneas</span><b>{c.lineas_n}</b>{c.pendientes > 0 && <small>{c.pendientes} pendientes</small>}</div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag ck-tag--${c.estado === 'cerrada' ? 'ok' : 'warn'}`}>{c.estado === 'cerrada' ? `Cerrada ${c.cerrada ?? ''}` : 'Abierta'}</span></div>
              <div className="ck-fila__acts"><Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/tesoreria/conciliacion/${c.id}`}><Icono n="eye" /> Abrir</Link></div>
            </div>)}
          </div></div>}
      </section>}
    </div>
  );
}
