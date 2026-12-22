import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alternar, Icono, clasesBoton } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';

/**
 * fin-13e · «Por facturar»: lo que se atendió sin factura (urgencias con permiso y motivo). «Pendientes» es lo que falta
 * facturar, del más viejo al más nuevo; «Del día» es el listado diario para el superadmin y quien revisa la caja (pendiente
 * o ya facturado). Se factura desde la cita: Agenda › Cobrar con «Emitir factura». El mapeo vascular agregado durante un
 * estudio (map-2b) se factura aparte: «Facturar el mapeo» abre la factura con el paciente y su ítem.
 */
const fh = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)} ${f.slice(11, 16)}`;

export function PorFacturar() {
  const [vista, setVista] = useState<'pendientes' | 'hoy'>('pendientes');
  const { datos: d } = useConsulta(api.clavePorFacturar(vista), () => api.porFacturar(api.clavePorFacturar(vista)), { mantener: true, cadaMs: 60_000 });
  if (!d || (!d.pendientes && vista === 'pendientes' && !d.items.length)) return null;
  return (
    <section className="ck-card ck-lista" aria-label="Por facturar">
      <div className="cj-hist__t"><Icono n="file-clock" /> Por facturar{d.pendientes ? <span className="ck-tag ck-tag--warn">{d.pendientes}</span> : null}</div>
      <div className="cj-hist__t"><Alternar etiqueta="Qué mostrar" valor={vista} onCambiar={(v) => setVista(v as 'pendientes' | 'hoy')}
        opciones={[{ valor: 'pendientes', etiqueta: 'Pendientes' }, { valor: 'hoy', etiqueta: 'Del día' }]} /></div>
      {!d.items.length ? <div className="ck-empty"><div className="ck-empty__t">{vista === 'hoy' ? 'Hoy no se atendió nada sin factura' : 'Nada por facturar'}</div></div>
        : <div className="ck-filas-cont"><div className="ck-filas is-sinchk cj-filas" role="table" aria-label="Atendido sin factura">
          <div className="ck-fila is-cab" role="row"><span role="columnheader">Paciente</span><span role="columnheader">Servicio</span><span role="columnheader">Motivo</span><span role="columnheader">Factura</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
          {d.items.map((x) => <div key={x.id} className="ck-fila" role="row">
            <div className="ck-fila__t"><b>{x.paciente.nombre}</b><small>{fh(x.fecha)}{x.dias > 0 ? ` · hace ${x.dias} día${x.dias === 1 ? '' : 's'}` : ' · hoy'}</small></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Servicio</span><b>{x.estudio || x.servicio}</b><small>{x.servicio}{x.registro ? ` · ${x.registro}` : ''}</small></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Motivo</span>{x.urgente && <span className="ck-tag ck-tag--danger">Urgente</span>}<span>{x.motivo}</span><small>Autorizó {x.autorizo || '—'}</small></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Factura</span>{x.factura ? <span className="ck-tag ck-tag--ok">{x.factura}</span> : <span className="ck-tag ck-tag--warn">Por facturar</span>}</div>
            <div className="ck-fila__acts">{x.mapeo && !x.factura
              ? <Link className={clasesBoton('ghost', 'sm')} to={`/ventas/nueva?paciente=${x.paciente.id}&item=${x.mapeo.item_id}&q=${encodeURIComponent(x.estudio)}`}><Icono n="receipt" /> Facturar el mapeo</Link>
              : x.cita_id && <Link className={clasesBoton('ghost', 'sm')} to={`/agenda?cita=${x.cita_id}`}><Icono n="calendar-days" /> {x.factura ? 'Ver cita' : 'Facturar en la cita'}</Link>}</div>
          </div>)}
        </div></div>}
    </section>
  );
}
