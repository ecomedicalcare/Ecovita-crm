import { ESTADOS_CITA, type ResumenAgenda } from '@ecovita/shared';
import { Icono, nf } from '@/kit';
import { dinero } from '../util';
import { inclinar } from './inclinar';
import '@/kit/estilos/modulos/agenda.css';

/** «Resumen de 2026» al pie de la vista Año: dona de estados, ingresos con sus métodos de pago y los estudios del año. */
const ESTADOS = ['pendiente', 'confirmada', 'completada', 'cancelada', 'no_show'] as const;

export function Dona({ valores, centro, sub }: { valores: { v: number; c: string }[]; centro: string; sub: string }) {
  const tot = valores.reduce((a, x) => a + x.v, 0) || 1, R = 42, L = 2 * Math.PI * R;
  let ac = 0;
  return (
    <div className="ag-dona">
      <svg viewBox="0 0 100 100" role="img" aria-label={`${centro} ${sub}`}>
        <circle cx="50" cy="50" r={R} className="ag-dona__base" />
        {valores.filter((x) => x.v > 0).map((x, i) => {
          const largo = (x.v / tot) * L, el = <circle key={i} cx="50" cy="50" r={R} stroke={x.c} strokeDasharray={`${Math.max(0, largo - 1.5)} ${L}`} strokeDashoffset={-ac} style={{ ['--i' as string]: i }} />;
          ac += largo;
          return el;
        })}
      </svg>
      <div className="ag-dona__c"><b>{centro}</b><span>{sub}</span></div>
    </div>
  );
}

export function ResumenAnio({ y, r }: { y: string; r: ResumenAgenda | undefined }) {
  if (!r) return <section className="ag-anio-res" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></section>;
  const tot = ESTADOS.reduce((a, k) => a + r.por_estado[k], 0);
  const top = r.estudios[0];
  return (
    <section className="ag-anio-res" aria-label={`Resumen de ${y}`}>
      <h3 className="ag-anio-res__tit"><Icono n="chart-column" /> Resumen de {y}</h3>
      <div className="ag-anio-res__grid">
        <article className="ag-anio-res__card" {...inclinar}>
          <p className="ag-anio-res__h"><Icono n="chart-pie" /> Estado de las citas</p>
          {tot ? <Dona valores={ESTADOS.map((k) => ({ v: r.por_estado[k], c: ESTADOS_CITA[k]![2] }))} centro={nf(tot)} sub={tot === 1 ? 'cita' : 'citas'} /> : <p className="ag-anio-res__vacio">Sin citas en {y}</p>}
          <ul className="ag-anio-res__ley">
            {ESTADOS.map((k) => <li key={k}><i style={{ background: ESTADOS_CITA[k]![2] }} /><span>{ESTADOS_CITA[k]![0]}</span><b>{r.por_estado[k]}</b><em>{tot ? Math.round((r.por_estado[k] * 100) / tot) : 0}%</em></li>)}
          </ul>
        </article>
        <article className="ag-anio-res__card" {...inclinar}>
          <p className="ag-anio-res__h"><Icono n="coins" /> Ingresos de {y}</p>
          <strong className="ag-anio-res__monto">{dinero(r.facturado)}</strong>
          <span className="ag-anio-res__sub">{r.citas_con_costo} cita{r.citas_con_costo === 1 ? '' : 's'} confirmadas o completadas · promedio {dinero(r.promedio)}</span>
          <ul className="ag-anio-res__met">
            {r.por_metodo.map((m) => <li key={m.metodo}><span><Icono n="credit-card" /> {m.metodo}</span><b>{dinero(m.total)}</b></li>)}
            {r.pendiente_cobro > 0 && <li className="is-pend"><span><Icono n="hourglass" /> Pendiente por cobrar ({r.por_cobrar})</span><b>{dinero(r.pendiente_cobro)}</b></li>}
          </ul>
        </article>
        <article className="ag-anio-res__card" {...inclinar}>
          <p className="ag-anio-res__h"><Icono n="gem" /> Estudios del año</p>
          {top || r.estudio_frecuente ? (
            <div className="ag-anio-res__top">
              {top && <div><span className="ag-anio-res__ico"><Icono n="gem" /></span><p><b>{top.nombre}</b><small>Más facturado del año</small></p><em>{dinero(top.ingreso)}</em></div>}
              {r.estudio_frecuente && <div><span className="ag-anio-res__ico"><Icono n="repeat" /></span><p><b>{r.estudio_frecuente.nombre}</b><small>Más frecuente del año</small></p><em>{r.estudio_frecuente.n}×</em></div>}
              {r.medico_top && <div><span className="ag-anio-res__ico"><Icono n="stethoscope" /></span><p><b>{r.medico_top.nombre}</b><small>Médico con más ingresos</small></p><em>{dinero(r.medico_top.ingreso)}</em></div>}
              <small className="ag-anio-res__nota">Solo cuenta citas confirmadas o completadas</small>
            </div>
          ) : <p className="ag-anio-res__vacio">Aún no hay estudios confirmados o completados en {y}</p>}
        </article>
      </div>
    </section>
  );
}
