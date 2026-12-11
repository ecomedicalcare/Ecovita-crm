import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { FichaEmp } from '@ecovita/shared';
import { BotonIcono, Celda, Tabla, Vacio, fecha } from '@/kit';

/** Estados de la evaluación con su etiqueta y el tono de su insignia. */
const ESTADOS: Record<string, [string, string]> = { finalizado: ['Finalizada', 'ok'], borrador: ['Borrador', 'warn'], anulado: ['Anulada', 'danger'], solicitada: ['Solicitada', 'info'] };

/** Pestaña Evaluaciones: las últimas 30 evaluaciones de la empresa, con filtro por estado. */
export function Evaluaciones({ d, id }: { d: FichaEmp; id: number }) {
  const nav = useNavigate();
  const [estado, setEstado] = useState('');
  const filas = d.evals.filter((v) => !estado || v.estado === estado);
  if (!d.evals.length) return <Vacio icono="stethoscope" titulo="Sin evaluaciones todavía" detalle="Las evaluaciones médicas de sus empleados aparecen aquí." />;
  return (
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools">
        <select className="ck-select" aria-label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>{Object.entries(ESTADOS).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
        <span className="ck-mini-note flex-1">{filas.length} de las últimas {d.evals.length}</span>
        {d.stats.evaluaciones > d.evals.length && <Link className="ck-btn ck-btn--ghost" to={`/evaluacion_medica?empresa=${id}`}>Ver las {d.stats.evaluaciones}</Link>}
      </div>
      {!filas.length ? <Vacio icono="search-x" titulo="Ninguna con ese estado" detalle="Elige otro estado." /> : (
        <Tabla etiqueta="Evaluaciones de la empresa" cols="minmax(14rem, 2fr) minmax(7rem, .8fr) minmax(7rem, .8fr) 3.5rem" cabeceras={['Empleado', 'Estado', 'Fecha']}>
          {filas.map((v) => { const [t, tono] = ESTADOS[v.estado] ?? [v.estado, ''];
            return (
              <div key={v.id} role="row" className="ck-fila">
                <div className="ck-fila__main ck-rec" role="cell"><div className="ck-rec__t"><b className="ck-rec__name">{v.paciente}</b>
                  <span className="ck-rec__sub"><span className="ck-code">{v.codigo}</span></span></div></div>
                <Celda etiqueta="Estado"><span className={`ck-tag ck-tag--${tono}`}>{t}</span></Celda>
                <Celda etiqueta="Fecha"><span className="tabular-nums">{v.fecha ? fecha(v.fecha) : '—'}</span></Celda>
                <div className="ck-fila__acts" role="cell"><BotonIcono icono="eye" etiqueta="Abrir la evaluación" onClick={() => nav(`/evaluacion_medica/${v.id}`)} /></div>
              </div>
            ); })}
        </Tabla>
      )}
    </section>
  );
}
