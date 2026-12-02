import { ESTADO_RV, HUNDIDO, RV } from './clasesResumen';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Boton, Icono, nf, usePopCentro, FalloLinea } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveResumen, resumen } from './api';
import { dinero, etiquetaPeriodo } from './util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * «Resumen» de la vista (el «Resumen del mes» 3D del CRM, agenda-mes3d.js, ahora de lo que estás mirando: el día, la
 * semana, el mes, el año o la lista). Sale como tarjeta emergente con resorte y cuatro tarjetas que se inclinan con el
 * puntero y giran al tocarlas (el reverso explica el número): lo facturado con sus métodos de pago y lo pendiente por
 * cobrar; completadas, canceladas y las que no vinieron; el estudio más rentable; y el médico y el ticket promedio.
 */
interface Props { vista: string; fecha: string; desde?: string; hasta?: string; medico: number }

function Tarjeta({ i, ico, titulo, frente, reverso }: { i: number; ico: string; titulo: string; frente: React.ReactNode; reverso: React.ReactNode }) {
  const [vuelta, setVuelta] = useState(false);
  return (
    <article className={RV.tarjeta} style={{ ['--i' as string]: i }}>
      <button type="button" className={RV.giro(vuelta)} aria-pressed={vuelta} onClick={() => setVuelta(!vuelta)} aria-label={`${titulo}: ${vuelta ? 'ver el número' : 'qué significa'}`}>
        <div className={RV.cara()}><p className={RV.titulo}><Icono n={ico} /> {titulo}<Icono n="rotate-3d" /></p>{frente}</div>
        <div className={RV.cara(true)}><p className={RV.titulo}><Icono n="info" /> {titulo}</p>{reverso}</div>
      </button>
    </article>
  );
}

export function ResumenVista({ vista, fecha, desde, hasta, medico }: Props) {
  const [ab, setAb] = useState(false);
  const { ancla: caja, panel } = usePopCentro<HTMLDivElement, HTMLDivElement>(ab);
  const [d, h] = vista === 'year' ? [`${fecha.slice(0, 4)}-01-01`, `${fecha.slice(0, 4)}-12-31`] : [desde || fecha, hasta || fecha];
  const clave = claveResumen(d, h, medico);
  const { datos: r, cargando, error, recargar } = useConsulta(clave, () => resumen(clave), { activa: ab, mantener: true, cadaMs: 60_000 });
  useEffect(() => {
    if (!ab) return;
    const fuera = (e: PointerEvent) => { const t = e.target as Node; if (!caja.current?.contains(t) && !panel.current?.contains(t)) setAb(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAb(false); };
    document.addEventListener('pointerdown', fuera); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', esc); };
  }, [ab]);
  const pe = r?.por_estado, cerradas = pe ? pe.completada + pe.cancelada + pe.no_show : 0;
  const inas = pe && cerradas ? Math.round(((pe.cancelada + pe.no_show) / cerradas) * 1000) / 10 : null;
  const top = r?.estudios[0];
  return (
    <div className="relative" ref={caja}>
      <Boton variante="ghost" className={ab ? HUNDIDO : undefined} icono="sparkles" aria-expanded={ab} aria-haspopup="dialog" onClick={() => setAb(!ab)}>Resumen</Boton>
      {ab && createPortal(
        <div className={RV.panel} ref={panel} role="dialog" aria-label="Resumen de la vista">
          <header className={RV.cabeza}>
            <div><small>Resumen de la vista</small><b>{vista === 'sala' ? 'Hoy' : etiquetaPeriodo(vista === 'list' ? 'list' : vista === 'medicos' ? 'day' : vista, fecha, d, h)}</b></div>
            {cargando && <span className={RV.cargando} aria-label="Actualizando" />}
          </header>
          {!r && error ? <FalloLinea mensaje="No se pudo cargar el resumen" onReintentar={recargar} /> : !r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : (
            <div className={RV.mazo}>
              <Tarjeta i={0} ico="coins" titulo="Facturado"
                frente={<><strong className={RV.numero()}>{dinero(r.facturado)}</strong><small>{r.citas_con_costo} cita{r.citas_con_costo === 1 ? '' : 's'} confirmadas o completadas</small>
                  <ul className={RV.lista}>{r.por_metodo.map((m) => <li key={m.metodo}><span>{m.metodo} <em>({m.n})</em></span><b>{dinero(m.total)}</b></li>)}
                    {!r.por_metodo.length && <li><span>Sin cobros todavía</span></li>}
                    <li className={r.pendiente_cobro ? RV.pendiente : undefined}><span><Icono n="hourglass" /> Pendiente por cobrar ({r.por_cobrar})</span><b>{dinero(r.pendiente_cobro)}</b></li></ul></>}
                reverso={<p>Suma de las citas confirmadas o completadas. <b>{dinero(r.cobrado)}</b> ya se cobró ({r.cobradas}) y <b>{dinero(r.pendiente_cobro)}</b> queda por cobrar.
                  {r.perdido > 0 && <> Las canceladas y las que no vinieron sumaban <b>{dinero(r.perdido)}</b>.</>}</p>} />
              <Tarjeta i={1} ico="calendar-check" titulo="Citas"
                frente={<><div className={RV.estados}>
                  <span className={ESTADO_RV.ok}><b>{nf(pe!.completada)}</b>Completadas</span><span className={ESTADO_RV.can}><b>{nf(pe!.cancelada)}</b>Canceladas</span><span className={ESTADO_RV.ns}><b>{nf(pe!.no_show)}</b>No vinieron</span>
                </div><small>{nf(pe!.pendiente)} pendientes · {nf(pe!.confirmada)} confirmadas</small>
                  <small className={RV.origen}><Icono n="globe" /> Web <b>{nf(r.por_origen.web)}</b> · <Icono n="wrench" /> Admin <b>{nf(r.por_origen.admin)}</b></small></>}
                reverso={<p>{inas == null ? 'Todavía no hay citas cerradas en esta vista.' : <>De {cerradas} citas cerradas, <b>{inas}%</b> se cancelaron o no se presentaron (inasistencia).</>}</p>} />
              <Tarjeta i={2} ico="gem" titulo="Estudio más rentable"
                frente={top ? <><strong className={RV.numero(true)}>{top.nombre}</strong><small>{dinero(top.ingreso)} · {top.n} {top.n === 1 ? "vez" : "veces"}</small>
                  <ul className={RV.lista}>{r.estudios.slice(1, 4).map((e) => <li key={e.nombre}><span>{e.nombre}</span><b>{dinero(e.ingreso)}</b></li>)}</ul></> : <small>Aún no hay estudios confirmados o completados.</small>}
                reverso={<p>{r.estudio_frecuente ? <>El más pedido es <b>{r.estudio_frecuente.nombre}</b> ({r.estudio_frecuente.n}×).</> : 'Sin estudios en esta vista.'} Solo cuentan citas confirmadas o completadas.</p>} />
              <Tarjeta i={3} ico="stethoscope" titulo="Médico y ticket promedio"
                frente={<><strong className={RV.numero(true)}>{r.medico_top?.nombre ?? '—'}</strong><small>{r.medico_top ? `${dinero(r.medico_top.ingreso)} · ${r.medico_top.n} estudios` : 'Sin médico asignado'}</small>
                  <div className={RV.promedio}><span>Promedio por cita</span><b>{dinero(r.promedio)}</b></div></>}
                reverso={<p>El médico con más ingresos en esta vista y lo que deja, en promedio, cada cita con costo.</p>} />
            </div>
          )}
        </div>, document.body,
      )}
    </div>
  );
}
