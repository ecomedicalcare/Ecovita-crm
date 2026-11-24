import { ESTADO_SEC, formatoNcf, type NcfSecuencia } from '@ecovita/shared';
import { BotonIcono, Icono, confirmar, nf, toast } from '@/kit';
import * as api from '../api';

/** Lista de secuencias (tab «NCF» del CRM): rango, emitidos, disponibles con barra, próximo número, vence, estado y acciones. */
const fd = (f: string | null) => (f ? new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Sin vencimiento');

export function Secuencias({ lista, editar, anular, recargar }: { lista: NcfSecuencia[]; editar: (x: NcfSecuencia) => void; anular: (x: NcfSecuencia) => void; recargar: () => void }) {
  const accion = async (x: NcfSecuencia, a: 'alternar' | 'eliminar') => {
    if (a === 'eliminar' && !(await confirmar({ title: `¿Eliminar la secuencia ${x.serie}?`, text: 'Solo se puede porque nunca se usó.', icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) return;
    try { toast('ok', (await api.accionNcf(x.id, a)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  if (!lista.length) return <div className="ck-empty"><div className="ck-empty__ico"><Icono n="receipt-text" /></div><div className="ck-empty__t">Sin secuencias</div>
    <div className="ck-empty__s">Agrega la primera con el rango que te autorizó la DGII (Oficina Virtual › Solicitud de comprobantes).</div></div>;
  return (
    <div className="ck-filas-cont"><div className="ck-filas is-sinchk cfg-ncf-filas" role="table" aria-label="Secuencias de comprobantes">
      <div className="ck-fila is-cab" role="row"><span role="columnheader">Secuencia</span><span role="columnheader">Uso</span><span role="columnheader">Próximo</span><span role="columnheader">Vence</span><span role="columnheader">Estado</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
      {lista.map((x, i) => {
        const total = x.hasta - x.desde + 1, pct = Math.min(100, (x.emitidos / total) * 100), [et, tono] = ESTADO_SEC[x.estado];
        return (
          <div key={x.id} role="row" className={`ck-fila${x.activo ? '' : ' is-off'}`} style={{ ['--i' as string]: Math.min(i, 12) }}>
            <div className="ck-fila__main ck-rec"><span className="ck-rec__ico cfg-ncf-serie">{x.serie}</span>
              <div className="ck-rec__t"><b className="ck-rec__name">{x.tipo_nombre}</b>
                <span className="ck-rec__sub"><span className="ck-code">{formatoNcf(x.serie, x.desde)}</span> → <span className="ck-code">{formatoNcf(x.serie, x.hasta)}</span>
                  {x.autorizacion && <small>Aut. {x.autorizacion}</small>}</span></div></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Uso</span><b>{nf(x.emitidos)} de {nf(total)}</b>
              <span className={`cfg-ncf-barra${pct >= 90 ? ' is-mal' : pct >= 75 ? ' is-medio' : ''}`}><i style={{ width: `${pct}%` }} /></span><small>{nf(x.disponibles)} disponibles</small></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Próximo</span>{x.proximo ? <span className="ck-code">{x.proximo}</span> : <small>—</small>}</div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Vence</span><b className={x.estado === 'vencida' ? 'is-mal' : ''}>{fd(x.vence_el)}</b></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag${tono ? ` ck-tag--${tono}` : ''}`}>{et}</span></div>
            <div className="ck-fila__acts">
              <BotonIcono icono={x.activo ? 'pause' : 'play'} etiqueta={x.activo ? 'Pausar' : 'Activar'} onClick={() => void accion(x, 'alternar')} />
              <BotonIcono icono="ban" etiqueta="Anular comprobantes" onClick={() => anular(x)} />
              <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => editar(x)} />
              <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" disabled={x.emitidos > 0} onClick={() => void accion(x, 'eliminar')} />
            </div>
          </div>);
      })}
    </div></div>
  );
}
