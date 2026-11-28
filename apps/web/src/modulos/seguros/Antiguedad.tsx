import { BotonIcono, Icono, Panel, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * fin-9e · Antigüedad de lo que deben las ARS: por ARS, en tramos de 0–30, 31–60, 61–90 y más de 90 días. Suma los reclamos que
 * aún no se le reclamaron (por la fecha del servicio) y los lotes emitidos o enviados que no ha pagado (por la fecha del lote).
 */
const TRAMOS = [['t0', '0–30 días'], ['t30', '31–60 días'], ['t60', '61–90 días'], ['t90', 'Más de 90']] as const;
const rd = (n: number) => (n ? `RD$ ${nf(n, 2)}` : '—');

export function Antiguedad({ abierto, onCerrar, onLotes }: { abierto: boolean; onCerrar: () => void; onLotes: () => void }) {
  const { datos: d, error, recargar } = useConsulta(api.claveAntiguedad, api.antiguedad, { activa: abierto });
  const suma = (k: keyof api.TramoArs) => (d ?? []).reduce((s, x) => s + Number(x[k]), 0);
  return (
    <Panel abierto={abierto} onCerrar={onCerrar} antetitulo="Seguros (ARS)" iconoAntetitulo="shield-plus" nombre="Antigüedad por ARS" ancho
      meta={<small>Lo que debe cada ARS según los días que lleva pendiente.</small>}>
      {error && !d ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo cargar</div>
        <div className="ck-empty__s">{String(error)}</div><BotonIcono icono="rotate-ccw" etiqueta="Reintentar" onClick={recargar} /></div>
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
          : !d.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="circle-check" /></div><div className="ck-empty__t">Ninguna ARS debe nada</div>
            <div className="ck-empty__s">Aquí aparece lo cubierto en las citas completadas hasta que la ARS lo pague.</div></div>
            : <div className="ck-apilado">
              <div className="sg-ant__tot">{TRAMOS.map(([k, t]) => <div key={k} className={`ck-card sg-ant__k${k === 't90' && suma(k) ? ' is-alerta' : ''}`}><small>{t}</small><b className="sg-monto">{rd(suma(k))}</b></div>)}</div>
              <ul className="sg-ant" aria-label="Antigüedad por ARS">{d.map((x) => (
                <li key={x.ars_id} className="ck-card">
                  <div className="sg-ant__cab"><span className="ck-rec__ico"><Icono n="shield-plus" /></span>
                    <span className="sg-ant__n"><b>{x.ars}</b><small>{x.por_reclamar ? `Sin reclamar RD$ ${nf(x.por_reclamar, 2)}` : 'Todo reclamado'}{x.reclamado ? ` · en lotes RD$ ${nf(x.reclamado, 2)}` : ''}</small></span>
                    <b className="sg-monto sg-ant__tot1">RD$ {nf(x.total, 2)}</b>
                    <BotonIcono icono="files" etiqueta="Ver las reclamaciones" onClick={onLotes} /></div>
                  <dl className="sg-ant__tramos">{TRAMOS.map(([k, t]) => <div key={k} className={k === 't90' && x[k] ? 'sg-ant__alerta' : ''}><dt>{t}</dt><dd className="sg-monto">{rd(x[k])}</dd></div>)}</dl>
                </li>))}</ul>
            </div>}
    </Panel>
  );
}
