import type { CitaAgenda } from '@ecovita/shared';
import { Origen } from '../Origen';
import { Boton, BotonIcono, Icono, Vacio, hace } from '@/kit';
import { colorDe, diaLargo, dinero, estudiosTxt, h12, nombreEstado, porDia, vis } from '../util';

/** Lista: las citas del rango agrupadas por día, con hora, paciente, estudios, médico, estado y monto. */
export function Lista({ citas, hoy, abrir, desde, hasta, rango }: {
  citas: CitaAgenda[]; hoy: string; abrir: (c: CitaAgenda) => void; desde: string; hasta: string; rango: (d: string, h: string) => void;
}) {
  const por = [...porDia(citas)];
  return (
    <div className="ag-lista">
      <div className="ag-lista__rango">
        <label>Desde <input type="date" className="ck-input" value={desde} onChange={(e) => e.target.value && rango(e.target.value, hasta < e.target.value ? e.target.value : hasta)} /></label>
        <label>Hasta <input type="date" className="ck-input" value={hasta} min={desde} onChange={(e) => e.target.value && rango(desde, e.target.value)} /></label>
        <span className="ck-hint">{citas.length} cita{citas.length === 1 ? '' : 's'}</span>
      </div>
      {!por.length ? <Vacio icono="search" titulo="No hay citas en estas fechas" detalle="Cambia el rango o los filtros." /> : por.map(([d, ls]) => (
        <section key={d} className={`ag-lista__dia${d === hoy ? ' is-hoy' : ''}`}>
          <h4>{diaLargo(d)} <small>{ls.length} cita{ls.length === 1 ? '' : 's'}{d === hoy ? ' · hoy' : ` · ${hace(d)}`}</small></h4>
          <ul>
            {ls.map((c, i) => (
              <li key={c.id} style={{ ['--k' as string]: colorDe(c), ['--i' as string]: Math.min(i, 12) }}>
                <button type="button" className="ag-fila" data-vis={vis(c)} onClick={() => abrir(c)}>
                  <span className="ag-fila__h">{c.hora ? h12(c.hora) : 'Sin hora'}</span>
                  <span className="ag-fila__t"><b>{c.nombre} <Origen c={c} /></b><small>{estudiosTxt(c)}{c.medico_nombre ? ` · ${c.medico_nombre}` : ''}</small></span>
                  <span className="ag-fila__m">{dinero(c.costo_final)}{c.pagado && <small><Icono n="badge-check" /> Cobrada</small>}</span>
                  <span className="ag-estado" style={{ ['--k' as string]: colorDe(c) }}>{nombreEstado(c)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Sala de espera de hoy: por llegar → en sala → en atención → atendidas, con su acción y el tiempo de espera. */
export function Sala({ citas, abrir, accion, puede, imprimir }: {
  citas: CitaAgenda[]; abrir: (c: CitaAgenda) => void; accion: (c: CitaAgenda, paso: 'llegada' | 'atencion' | 'llamar') => void; puede: boolean;
  /** Impresora de «Atendidas»: el cierre de caja de hoy. */
  imprimir?: () => void;
}) {
  const activas = citas.filter((c) => ['pendiente', 'confirmada'].includes(c.estado));
  const cols: [string, string, string, CitaAgenda[]][] = [
    ['por', 'Por llegar', 'clock', activas.filter((c) => !c.hora_llegada)],
    ['sala', 'En sala', 'armchair', activas.filter((c) => c.hora_llegada && !c.hora_inicio_atencion).sort((a, b) => String(a.hora_llegada).localeCompare(String(b.hora_llegada)))],
    ['aten', 'En atención', 'stethoscope', activas.filter((c) => c.hora_inicio_atencion)],
    ['fin', 'Atendidas', 'flag', citas.filter((c) => c.estado === 'completada')],
  ];
  return (
    <div className="ag-sala">
      {cols.map(([k, t, ico, ls]) => (
        <section key={k} className={`ag-sala__col is-${k}`}>
          <h4><Icono n={ico} /> {t} <span className="ag-sala__n">{ls.length}</span>
            {k === 'fin' && imprimir && <BotonIcono className="ag-sala__impr" icono="printer" etiqueta="Imprimir el cierre de caja de hoy" onClick={imprimir} />}</h4>
          {!ls.length && <p className="ag-sala__vacio">Nadie aquí.</p>}
          {ls.map((c, i) => (
            <article key={c.id} className="ag-sala__c" style={{ ['--k' as string]: colorDe(c), ['--i' as string]: i }}>
              <button type="button" className="ag-sala__t" onClick={() => abrir(c)}>
                {c.turno && <span className="ag-turno">{c.turno}</span>}
                <b>{c.nombre} <Origen c={c} corto /></b>
                <small>{c.hora ? h12(c.hora) : 'Sin hora'} · {estudiosTxt(c)}</small>
                {k === 'sala' && c.hora_llegada && <small className="ag-sala__esp"><Icono n="hourglass" /> Esperando {hace(c.hora_llegada).replace('hace ', '')}</small>}
                {k === 'aten' && c.hora_inicio_atencion && <small className="ag-sala__esp"><Icono n="timer" /> Desde {hace(c.hora_inicio_atencion)}</small>}
              </button>
              {puede && k === 'por' && <Boton variante="soft" tamano="sm" icono="log-in" onClick={() => accion(c, 'llegada')}>Llegó</Boton>}
              {puede && k === 'sala' && <Boton variante="primary" tamano="sm" icono="megaphone" onClick={() => accion(c, 'atencion')}>Pasar a atención</Boton>}
              {puede && k === 'aten' && <Boton variante="ghost" tamano="sm" icono="bell-ring" onClick={() => accion(c, 'llamar')}>Volver a llamar{c.llamados > 1 ? ` (${c.llamados})` : ''}</Boton>}
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}
