import { useState } from 'react';
import type { FiscalCtb, PeriodoCtb } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import * as ap from './apiPeriodos';
import { ModalCierre, ModalCierreAnual, ModalHistorial } from './ModalesCierre';
import { ModalFiscal, ModalGenerar, ModalPeriodo } from './ModalesPeriodo';

/**
 * Contabilidad › Períodos (fin-8b1; pestaña Períodos del CRM): el período de hoy, cada año fiscal con su avance, sus meses
 * (asientos, borradores, monto) y sus acciones: generar meses, revisar y cerrar, reabrir con motivo, cierre anual, abrir el
 * año siguiente, editar, borrar (si no se usó) e historial. Cerrar pide «Cerrar períodos»; reabrir «Reabrir períodos».
 */
export type ModalPer = { t: 'fiscal'; x: Partial<FiscalCtb> } | { t: 'periodo'; x: Partial<PeriodoCtb> } | { t: 'generar' | 'anual'; f: FiscalCtb }
  | { t: 'cierre'; id: number } | { t: 'hist'; tipo: 'fiscal' | 'contable'; id: number; nombre: string };
const rango = (a: string, b: string) => `${api.fd(a)} – ${api.fd(b)}`;

export function Periodos() {
  const { puede } = useAuth(), editar = puede('puede_editar_contabilidad'), cerrar = puede('puede_cerrar_periodos'), reabrir = puede('puede_reabrir_periodos');
  const { datos: d, error } = useConsulta(ap.CLAVE_PER, ap.periodos, { mantener: true });
  const [m, setM] = useState<ModalPer | null>(null);
  const hacer = async (fn: () => Promise<{ mensaje: string }>) => { try { toast('ok', (await fn()).mensaje); } catch (e) { toast('error', (e as Error).message); } };
  const reabrirP = async (tipo: 'contable' | 'fiscal', x: { id: number; nombre: string }) => {
    const r = await confirmar({ title: `¿Reabrir «${x.nombre}»?`, text: 'Se podrán registrar y cambiar asientos con esas fechas. Queda en el historial.', icon: 'question', input: 'text',
      inputPlaceholder: 'Motivo (ej.: corregir un gasto de octubre)', inputValidator: (v: string) => (v.trim().length < 5 ? 'Escribe el motivo (mínimo 5 letras).' : undefined), confirmButtonText: 'Reabrir' });
    if (!r.isConfirmed) return;
    const motivo = String(r.value), a = tipo === 'fiscal' ? 'reabrir_fiscal' : 'reabrir';
    try { toast('ok', (await ap.accion({ id: x.id, accion: a, motivo })).mensaje); }
    catch (e) {
      if (!(e instanceof ErrorApi) || e.codigo !== 'posteriores') { toast('error', (e as Error).message); return; }
      if ((await confirmar({ title: 'Hay períodos posteriores cerrados', text: `${e.message} ¿Reabrir de todos modos?`, confirmButtonText: 'Reabrir igual' })).isConfirmed)
        await hacer(() => ap.accion({ id: x.id, accion: a, motivo, forzar: true }));
    }
  };
  const borrar = async (tipo: 'fiscal' | 'contable', x: { id: number; nombre: string }) => {
    if ((await confirmar({ title: `¿Borrar «${x.nombre}»?`, text: 'Solo se puede si no tiene movimientos.', confirmButtonText: 'Borrar' })).isConfirmed) await hacer(() => ap.eliminar(tipo, x.id));
  };
  const siguiente = async (f: FiscalCtb) => {
    if ((await confirmar({ title: 'Abrir el año siguiente', text: `Se crea el año que sigue a «${f.nombre}» (misma duración) con sus 12 meses.`, icon: 'question', confirmButtonText: 'Abrir' })).isConfirmed)
      await hacer(() => ap.siguiente(f.id, 'mensual'));
  };
  const filas = (cs: PeriodoCtb[], abierto: boolean) => !cs.length ? <div className="ck-empty"><div className="ck-empty__t">Sin meses todavía</div>
    <div className="ck-empty__s">Genera los 12 meses (o 4 trimestres) del año con un clic.</div></div>
    : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ctb-per" role="table" aria-label="Períodos">
      <div className="ck-fila is-cab" role="row"><span>Período</span><span>Asientos</span><span>Movido</span><span>Estado</span><span className="ck-fila__acts">Acciones</span></div>
      {cs.map((c) => <div key={c.id} role="row" className={`ck-fila${c.es_hoy ? ' is-hoy' : ''}`}>
        <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={c.estado === 'abierto' ? 'calendar-days' : 'lock'} /></span><div className="ck-rec__t">
          <b className="ck-rec__name">{c.nombre}{c.es_hoy && <span className="ck-tag ck-tag--info">hoy</span>}</b><span className="ck-rec__sub">{rango(c.fecha_inicio, c.fecha_fin)}</span></div></div>
        <div className="ck-fila__t"><span className="ck-fila__lbl">Asientos</span><b>{c.asientos}</b>{c.borradores > 0 && <small className="ctb-mal">{c.borradores} borrador(es)</small>}</div>
        <div className="ck-fila__t"><span className="ck-fila__lbl">Movido</span><span className="vt-num">{c.monto ? api.dinero(c.monto) : '—'}</span></div>
        <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag ck-tag--${c.estado === 'abierto' ? 'ok' : 'viol'}`}>{c.estado === 'abierto' ? 'Abierto' : 'Cerrado'}</span>
          {c.cerrado_por && <small>{c.cerrado_por}</small>}</div>
        <div className="ck-fila__acts">
          {c.estado === 'abierto' ? cerrar && abierto && <BotonIcono icono="lock" etiqueta="Revisar y cerrar" onClick={() => setM({ t: 'cierre', id: c.id })} />
            : reabrir && abierto && <BotonIcono icono="lock-open" etiqueta="Reabrir" tono="warn" onClick={() => void reabrirP('contable', c)} />}
          {editar && c.estado === 'abierto' && <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setM({ t: 'periodo', x: c })} />}
          <BotonIcono icono="history" etiqueta="Historial" onClick={() => setM({ t: 'hist', tipo: 'contable', id: c.id, nombre: c.nombre })} />
          {editar && c.estado === 'abierto' && !c.asientos && <BotonIcono icono="trash-2" tono="danger" etiqueta="Borrar" onClick={() => void borrar('contable', c)} />}
        </div>
      </div>)}
    </div></div>;
  if (error && !d) return <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const hoyOk = d.hoy.estado === 'abierto';
  return (
    <div className="ck-apilado">
      <section className="ck-sec ts-gbarra">
        <div className={`ck-card ctb-per-hoy${hoyOk ? '' : ' is-mal'}`}><Icono n={hoyOk ? 'calendar-check' : d.hoy.estado === 'cerrado' ? 'lock' : 'calendar-x'} />
          <span><b>{d.hoy.estado === 'sin_definir' ? 'Todavía no hay períodos' : d.hoy.nombre ? `Hoy: ${d.hoy.nombre}` : 'Hoy no tiene período'}</b>
            <small>{d.hoy.estado === 'abierto' ? 'Abierto: se registra con normalidad.' : d.hoy.estado === 'cerrado' ? 'Cerrado: no se puede registrar con la fecha de hoy.'
              : d.exigir ? '«Exigir período» está activo: no se registra nada sin período.' : 'Se puede registrar igual, pero conviene crear los meses del año.'}</small></span></div>
        {editar && <Boton variante="primary" icono="calendar-plus" onClick={() => setM({ t: 'fiscal', x: {} })}>Nuevo año fiscal</Boton>}
      </section>
      {!d.fiscales.length && <section className="ck-card ck-empty"><div className="ck-empty__ico"><Icono n="calendar-range" /></div><div className="ck-empty__t">Crea el año fiscal</div>
        <div className="ck-empty__s">Con el año y sus meses, cada mes se revisa y se cierra: después nadie puede cambiar lo que ya se declaró.</div></section>}
      {d.fiscales.map((f) => { const ab = f.estado === 'abierto'; return (
        <section key={f.id} className="ck-card ck-lista ctb-anio" aria-label={f.nombre}>
          <header className="ctb-anio__cab">
            <span className="ck-rec__ico"><Icono n={ab ? 'calendar-range' : 'lock'} /></span>
            <div className="ctb-anio__t"><h2>{f.nombre} {f.es_hoy && <span className="ck-tag ck-tag--info">en curso</span>} <span className={`ck-tag ck-tag--${ab ? 'ok' : 'viol'}`}>{ab ? 'Abierto' : 'Cerrado'}</span></h2>
              <small>{rango(f.fecha_inicio, f.fecha_fin)} · {f.n_cerrados} de {f.n} período(s) cerrados{f.cierre ? ` · cierre ${f.cierre.numero}${f.cierre.estado !== 'confirmado' ? ' (cancelado)' : ''}` : ''}</small>
              <span className="ctb-anio__barra" aria-label={`Avance del año ${f.avance} %`}><i style={{ width: `${f.avance}%` }} /></span></div>
            <div className="ck-fila__acts">
              {editar && ab && <BotonIcono icono="sparkles" etiqueta="Generar meses" onClick={() => setM({ t: 'generar', f })} />}
              {cerrar && <BotonIcono icono="book-check" etiqueta="Cierre anual" onClick={() => setM({ t: 'anual', f })} />}
              {ab ? cerrar && <BotonIcono icono="lock" etiqueta="Cerrar el año" onClick={() => setM({ t: 'anual', f })} />
                : reabrir && <BotonIcono icono="lock-open" etiqueta="Reabrir el año" tono="warn" onClick={() => void reabrirP('fiscal', f)} />}
              {editar && <BotonIcono icono="calendar-plus" etiqueta="Abrir el año siguiente" onClick={() => void siguiente(f)} />}
              {editar && ab && <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setM({ t: 'fiscal', x: f })} />}
              <BotonIcono icono="history" etiqueta="Historial" onClick={() => setM({ t: 'hist', tipo: 'fiscal', id: f.id, nombre: f.nombre })} />
              {editar && ab && !f.n && <BotonIcono icono="trash-2" tono="danger" etiqueta="Borrar" onClick={() => void borrar('fiscal', f)} />}
            </div>
          </header>
          {filas(f.contables, ab)}
        </section>); })}
      {d.sueltos.length > 0 && <section className="ck-card ck-lista ctb-anio"><header className="ctb-anio__cab"><span className="ck-rec__ico"><Icono n="calendar-clock" /></span>
        <div className="ctb-anio__t"><h2>Períodos sin año fiscal</h2><small>Del CRM anterior o de un año borrado: edítalos para asignarles su año.</small></div></header>{filas(d.sueltos, true)}</section>}
      {m?.t === 'fiscal' && <ModalFiscal x={m.x} onCerrar={() => setM(null)} />}
      {m?.t === 'periodo' && <ModalPeriodo x={m.x} fiscales={d.fiscales} onCerrar={() => setM(null)} />}
      {m?.t === 'generar' && <ModalGenerar f={m.f} onCerrar={() => setM(null)} />}
      {m?.t === 'cierre' && <ModalCierre id={m.id} onCerrar={() => setM(null)} />}
      {m?.t === 'anual' && <ModalCierreAnual f={m.f} onCerrar={() => setM(null)} />}
      {m?.t === 'hist' && <ModalHistorial tipo={m.tipo} id={m.id} nombre={m.nombre} onCerrar={() => setM(null)} />}
    </div>
  );
}
