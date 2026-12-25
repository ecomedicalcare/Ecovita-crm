import { Suspense, lazy, useState } from 'react';
import type { FiscalCtb, PeriodoCtb } from '@ecovita/shared';
import { BarraHerramientas, Boton, BotonIcono, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Fila, Icono, Lista, MiniMedidor, Tabla, Tarjeta, confirmar, toast } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { ACCIONES, MAL, SUB, TITULO } from '../tesoreria/clases';
import { useAuth } from '@/auth/AuthContext';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import * as ap from './apiPeriodos';

/**
 * Contabilidad › Períodos (fin-8b1): el período de hoy, cada año fiscal con su avance, sus meses
 * (asientos, borradores, monto) y sus acciones: generar meses, revisar y cerrar, reabrir con motivo, cierre anual, abrir el
 * año siguiente, editar, borrar (si no se usó) e historial. Cerrar pide «Cerrar períodos»; reabrir «Reabrir períodos».
 */
export type ModalPer = { t: 'fiscal'; x: Partial<FiscalCtb> } | { t: 'periodo'; x: Partial<PeriodoCtb> } | { t: 'generar' | 'anual'; f: FiscalCtb }
  | { t: 'cierre'; id: number } | { t: 'hist'; tipo: 'fiscal' | 'contable'; id: number; nombre: string };
// M4: los modales bajan al abrirlos
const ModalCierre = lazy(() => import('./ModalesCierre').then((x) => ({ default: x.ModalCierre })));
const ModalCierreAnual = lazy(() => import('./ModalesCierre').then((x) => ({ default: x.ModalCierreAnual })));
const ModalHistorial = lazy(() => import('./ModalesCierre').then((x) => ({ default: x.ModalHistorial })));
const ModalFiscal = lazy(() => import('./ModalesPeriodo').then((x) => ({ default: x.ModalFiscal })));
const ModalGenerar = lazy(() => import('./ModalesPeriodo').then((x) => ({ default: x.ModalGenerar })));
const ModalPeriodo = lazy(() => import('./ModalesPeriodo').then((x) => ({ default: x.ModalPeriodo })));
const COLS = 'minmax(14rem, 1.6fr) 8rem 10rem 9rem';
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
  const filas = (cs: PeriodoCtb[], abierto: boolean) => !cs.length ? <Vacio icono="calendar-days" titulo="Sin meses todavía" detalle="Genera los 12 meses (o 4 trimestres) del año con un clic." />
    : <Tabla etiqueta="Períodos" cols={COLS} cabeceras={['Período', { texto: 'Asientos', num: true }, { texto: 'Movido', num: true }, 'Estado']}>
      {cs.map((c) => <Fila key={c.id} clase={c.es_hoy ? 'bg-primary/6' : undefined}>
        <CeldaPrincipal inicio={<CajaIcono icono={c.estado === 'abierto' ? 'calendar-days' : 'lock'} tamano="sm" />} nombre={c.nombre} junto={c.es_hoy && <Insignia tono="info">hoy</Insignia>} detalle={rango(c.fecha_inicio, c.fecha_fin)} />
        <Celda etiqueta="Asientos" num><b>{c.asientos}</b>{c.borradores > 0 && <small className={MAL}>{c.borradores} borrador(es)</small>}</Celda>
        <Celda etiqueta="Movido" num><span>{c.monto ? api.dinero(c.monto) : '—'}</span></Celda>
        <Celda etiqueta="Estado"><Insignia tono={c.estado === 'abierto' ? 'ok' : 'neutro'} icono={c.estado === 'abierto' ? undefined : 'lock'}>{c.estado === 'abierto' ? 'Abierto' : 'Cerrado'}</Insignia>
          {c.cerrado_por && <small className={SUB}>{c.cerrado_por}</small>}</Celda>
        <CeldaAcciones>
          {c.estado === 'abierto' ? cerrar && abierto && <BotonIcono icono="lock" etiqueta={`Revisar y cerrar ${c.nombre}`} onClick={() => setM({ t: 'cierre', id: c.id })} />
            : reabrir && abierto && <BotonIcono icono="lock-open" etiqueta={`Reabrir ${c.nombre}`} tono="warn" onClick={() => void reabrirP('contable', c)} />}
          {editar && c.estado === 'abierto' && <BotonIcono icono="pencil" etiqueta={`Editar ${c.nombre}`} onClick={() => setM({ t: 'periodo', x: c })} />}
          <BotonIcono icono="history" etiqueta={`Historial de ${c.nombre}`} onClick={() => setM({ t: 'hist', tipo: 'contable', id: c.id, nombre: c.nombre })} />
          {editar && c.estado === 'abierto' && !c.asientos && <BotonIcono icono="trash-2" tono="danger" etiqueta={`Borrar ${c.nombre}`} onClick={() => void borrar('contable', c)} />}
        </CeldaAcciones>
      </Fila>)}
    </Tabla>;
  if (error && !d) return <Vacio caso="error" titulo="No se pudieron cargar los períodos" detalle={String(error)} />;
  if (!d) return <Cargando />;
  const hoyOk = d.hoy.estado === 'abierto';
  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <Tarjeta clase={cn('flex min-w-0 flex-1 basis-72 items-center gap-4 p-4', !hoyOk && 'border-aviso/60')} libre>
          <CajaIcono icono={hoyOk ? 'calendar-check' : d.hoy.estado === 'cerrado' ? 'lock' : 'calendar-x'} tono={hoyOk ? 'neutro' : 'aviso'} />
          <span className="grid min-w-0 gap-1"><b>{d.hoy.estado === 'sin_definir' ? 'Todavía no hay períodos' : d.hoy.nombre ? `Hoy: ${d.hoy.nombre}` : 'Hoy no tiene período'}</b>
            <small className={SUB}>{d.hoy.estado === 'abierto' ? 'Abierto: se registra con normalidad.' : d.hoy.estado === 'cerrado' ? 'Cerrado: no se puede registrar con la fecha de hoy.'
              : d.exigir ? '«Exigir período» está activo: no se registra nada sin período.' : 'Se puede registrar igual, pero conviene crear los meses del año.'}</small></span></Tarjeta>
        {editar && <Boton variante="primary" icono="calendar-plus" onClick={() => setM({ t: 'fiscal', x: {} })}>Nuevo año fiscal</Boton>}
      </div>
      {!d.fiscales.length && <Vacio icono="calendar-range" titulo="Crea el año fiscal" detalle="Con el año y sus meses, cada mes se revisa y se cierra: después nadie puede cambiar lo que ya se declaró." />}
      {d.fiscales.map((f) => { const ab = f.estado === 'abierto'; return (
        <Lista key={f.id} etiqueta={f.nombre}>
          <BarraHerramientas>
            <CajaIcono icono={ab ? 'calendar-range' : 'lock'} />
            <div className="grid min-w-0 flex-1 basis-64 gap-1">
              <h2 className={cn(TITULO, 'flex-wrap')}>{f.nombre} {f.es_hoy && <Insignia tono="info">en curso</Insignia>} <Insignia tono={ab ? 'ok' : 'neutro'}>{ab ? 'Abierto' : 'Cerrado'}</Insignia></h2>
              <small className={SUB}>{rango(f.fecha_inicio, f.fecha_fin)} · {f.n_cerrados} de {f.n} período(s) cerrados{f.cierre ? ` · cierre ${f.cierre.numero}${f.cierre.estado !== 'confirmado' ? ' (cancelado)' : ''}` : ''}</small>
              <span className="block max-w-88" aria-label={`Avance del año ${f.avance} %`}><MiniMedidor valor={f.avance} total={100} /></span></div>
            <div className={ACCIONES}>
              {editar && ab && <BotonIcono icono="sparkles" etiqueta="Generar meses" onClick={() => setM({ t: 'generar', f })} />}
              {cerrar && <BotonIcono icono="book-check" etiqueta="Cierre anual" onClick={() => setM({ t: 'anual', f })} />}
              {ab ? cerrar && <BotonIcono icono="lock" etiqueta="Cerrar el año" onClick={() => setM({ t: 'anual', f })} />
                : reabrir && <BotonIcono icono="lock-open" etiqueta="Reabrir el año" tono="warn" onClick={() => void reabrirP('fiscal', f)} />}
              {editar && <BotonIcono icono="calendar-plus" etiqueta="Abrir el año siguiente" onClick={() => void siguiente(f)} />}
              {editar && ab && <BotonIcono icono="pencil" etiqueta={`Editar ${f.nombre}`} onClick={() => setM({ t: 'fiscal', x: f })} />}
              <BotonIcono icono="history" etiqueta={`Historial de ${f.nombre}`} onClick={() => setM({ t: 'hist', tipo: 'fiscal', id: f.id, nombre: f.nombre })} />
              {editar && ab && !f.n && <BotonIcono icono="trash-2" tono="danger" etiqueta={`Borrar ${f.nombre}`} onClick={() => void borrar('fiscal', f)} />}
            </div>
          </BarraHerramientas>
          {filas(f.contables, ab)}
        </Lista>); })}
      {d.sueltos.length > 0 && <Lista etiqueta="Períodos sin año fiscal"><BarraHerramientas><CajaIcono icono="calendar-clock" />
        <div className="grid min-w-0 flex-1 gap-1"><h2 className={TITULO}>Períodos sin año fiscal</h2><small className={SUB}>Sin año o de un año borrado: edítalos para asignarles su año.</small></div></BarraHerramientas>{filas(d.sueltos, true)}</Lista>}
      <Suspense fallback={null}>
      {m?.t === 'fiscal' && <ModalFiscal x={m.x} onCerrar={() => setM(null)} />}
      {m?.t === 'periodo' && <ModalPeriodo x={m.x} fiscales={d.fiscales} onCerrar={() => setM(null)} />}
      {m?.t === 'generar' && <ModalGenerar f={m.f} onCerrar={() => setM(null)} />}
      {m?.t === 'cierre' && <ModalCierre id={m.id} onCerrar={() => setM(null)} />}
      {m?.t === 'anual' && <ModalCierreAnual f={m.f} onCerrar={() => setM(null)} />}
      {m?.t === 'hist' && <ModalHistorial tipo={m.tipo} id={m.id} nombre={m.nombre} onCerrar={() => setM(null)} />}
      </Suspense>
    </>
  );
}
