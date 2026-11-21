import { Link } from 'react-router-dom';
import { SECCIONES_INFORME, type PlantillaAdminPacs } from '@ecovita/shared';
import { Icono, hace } from '@/kit';
import * as api from '../api';
import { CORTAS, menuPl, type AccionesPl } from './Grupo';
import { corto, textoPlano, vacio } from './util';

/**
 * Vista «Tabla» de un tipo de estudio: la lista del kit (.ck-lista + .ck-filas, la de Órdenes) con las mismas funciones
 * que la tarjeta —vista previa al tocar la fila, subir/bajar, Editar y el menú ⋯—, más compacta: una fila por plantilla.
 */
export function FilasPl({ filas, a, modalidad }: { filas: { p: PlantillaAdminPacs; primera: boolean; ultima: boolean }[]; a: AccionesPl; modalidad: string }) {
  return (
    <div className="ck-filas-cont"><div className="ck-filas is-sinchk pxp-filas" role="table" aria-label="Plantillas">
      <div className="ck-fila is-cab" role="row">
        <span role="columnheader">Plantilla</span><span role="columnheader">Clasificación</span><span role="columnheader">Secciones</span>
        <span role="columnheader">Actualizada</span><span role="columnheader">Orden</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
      </div>
      {filas.map(({ p, primera, ultima }, i) => {
        const pat = p.clasificacion === 'patologica', hall = textoPlano(p.hallazgos);
        return (
          <div key={p.id} role="row" className={`ck-fila is-click pxp-fila${p.activa ? '' : ' is-off'}`} style={{ ['--i' as string]: i, ['--k' as string]: pat ? 'var(--ck-warn, #d97706)' : 'var(--ck-ok, #059669)' }}
            onClick={(e) => { if (!(e.target as HTMLElement).closest('a, button, input, select')) a.ver(p); }}>
            <div className="ck-fila__main pxp-fila__main"><b className="pxp-fila__n">{p.nombre}</b>{!p.activa && <span className="ck-tag"><Icono n="pause" /> Inactiva</span>}
              <span className="pxp-fila__txt">{hall ? corto(hall, 120) : 'Sin hallazgos.'}</span></div>
            <span><span className={`ck-tag ck-tag--${pat ? 'warn' : 'ok'}`}><Icono n={pat ? 'triangle-alert' : 'circle-check'} /> {pat ? 'Patológica' : 'Normal'}</span></span>
            <span className="pxp-card__secs">{SECCIONES_INFORME.map((s) => <span key={s.k} className={`pxp-dot${vacio(p[s.k]) ? '' : ' is-on'}`}>{CORTAS[s.k]}</span>)}</span>
            <span className="pxp-fila__f">{p.actualizado ? hace(p.actualizado) : '—'}</span>
            <span className="pxp-fila__ord">
              <button type="button" className="ck-iconbtn" disabled={primera} aria-label={`Subir ${p.nombre}`} title="Subir" onClick={() => a.mover(p, -1)}><Icono n="arrow-up" /></button>
              <button type="button" className="ck-iconbtn" disabled={ultima} aria-label={`Bajar ${p.nombre}`} title="Bajar" onClick={() => a.mover(p, 1)}><Icono n="arrow-down" /></button></span>
            <span className="ck-fila__acts">
              <Link className="ck-btn ck-btn--soft ck-btn--sm" to={api.rutas.plantilla(p.id)}><Icono n="pencil" /> Editar</Link>
              <button type="button" className="ck-iconbtn" aria-label={`Más acciones de ${p.nombre}`} onClick={(e) => menuPl(e.currentTarget, p, a, modalidad, primera, ultima)}><Icono n="ellipsis-vertical" /></button>
            </span>
          </div>
        );
      })}
    </div></div>
  );
}
