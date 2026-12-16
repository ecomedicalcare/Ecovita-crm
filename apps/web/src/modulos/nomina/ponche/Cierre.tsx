import { useState } from 'react';
import { quincenaDe, sumarDias, type CierreAsistencia, type CierreFila } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Boton, Celda, Icono, Tabla, Vacio, confirmar, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { Campo } from '../ficha/FormDatos';
import { APOYO, TITULO } from '../clases';
import { hoyRD, opcionesQuincena } from '../novedades/comun';
import { cerrarAsistencia, cierre, claveCierre, exportarAsistencia, reabrirAsistencia } from './api';

/**
 * Ponche › Cierre (pon-4a, A9): la asistencia de la quincena por persona. Al cerrarla se crean las novedades y ausencias
 * PENDIENTES en Nómina; calcular la quincena espera este cierre. Solo horas y días: sin salarios ni montos.
 */
const dm = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'short' });
const fechaHora = (t: string) => new Date(t.replace(' ', 'T')).toLocaleString('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const h = (n: number) => (n ? nf(n) : '—');
const COLS = 'minmax(12rem, 1.8fr) repeat(7, minmax(6rem, 1fr))';
const CABECERAS = ['Persona', 'Días trabajados', 'Tardanzas', 'Faltas', 'Extra 35 %', 'Extra 100 %', 'Nocturnas', 'Feriado o descanso'];

function Fila({ f, tope }: { f: CierreFila; tope: number }) {
  const pendiente = f.incompletas.length > 0 || f.ajustes > 0 || f.sin_revisar > 0;
  return (
    <div role="row" className="ck-fila">
      <div className="ck-fila__main ck-fila__t" role="cell"><b>{f.nombre}</b>
        {pendiente && <small className="block text-destructive-texto">Falta revisar: {[f.incompletas.length && 'jornada sin terminar', f.ajustes && 'corrección', f.sin_revisar && 'marca sin internet'].filter(Boolean).join(', ')}</small>}
        {f.sin_salario && <small className="block text-aviso-texto">Sin salario registrado</small>}
        {f.tope && <small className={cn('block', f.tope === 'pasado' ? 'text-destructive-texto' : 'text-aviso-texto')}>{nf(f.trimestre_h)} de {nf(tope)} h extra del trimestre</small>}
      </div>
      <Celda etiqueta="Días trabajados"><span className="tabular-nums">{nf(f.trabajados)}</span></Celda>
      <Celda etiqueta="Tardanzas"><span className={cn('tabular-nums', f.tardanzas > 0 && 'text-aviso-texto')}>{f.tardanzas ? `${nf(f.tardanzas)} (${nf(f.tarde_min)} min)` : '—'}</span></Celda>
      <Celda etiqueta="Faltas"><span className={cn('tabular-nums', f.faltas > 0 && 'text-destructive-texto')}>{h(f.faltas)}</span></Celda>
      <Celda etiqueta="Extra 35 %"><span className="tabular-nums">{h(f.extra1_h)}</span></Celda>
      <Celda etiqueta="Extra 100 %"><span className="tabular-nums">{h(f.extra2_h)}</span></Celda>
      <Celda etiqueta="Nocturnas"><span className="tabular-nums">{h(f.nocturno_h)}</span></Celda>
      <Celda etiqueta="Feriado o descanso"><span className="tabular-nums">{h(f.especial_h)}</span></Celda>
    </div>
  );
}

function Estado({ d }: { d: CierreAsistencia }) {
  const [ocupado, setOcupado] = useState(false);
  const hacer = async (p: () => Promise<{ mensaje: string }>) => {
    setOcupado(true);
    try { toast('ok', (await p()).mensaje); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const cerrar = async () => {
    const r = await confirmar({ title: `¿Cerrar la asistencia del ${dm(d.desde)} al ${dm(d.hasta)}?`, icon: 'question', confirmButtonText: 'Cerrar asistencia',
      text: 'Se crean las horas extra, los recargos y las faltas como novedades y ausencias pendientes. Se aprueban en Nómina.' });
    if (r.isConfirmed) await hacer(() => cerrarAsistencia(d.quincena, d.hasta));
  };
  const reabrir = async (id: number) => {
    const r = await confirmar({ title: '¿Reabrir la asistencia?', icon: 'warning', input: 'textarea', inputLabel: 'Por qué se reabre *', confirmButtonText: 'Reabrir',
      text: 'Se quitan solo las propuestas que aún no se aprobaron.', inputValidator: (v) => (v.trim().length < 5 ? 'Explica por qué se reabre.' : null) });
    if (r.isConfirmed) await hacer(() => reabrirAsistencia(id, String(r.value ?? '').trim()));
  };
  if (d.cierre) return (
    <Aviso tono="ok" titulo={`Cerrada el ${fechaHora(d.cierre.cerrado_en)}${d.cierre.cerrado_por ? ` por ${d.cierre.cerrado_por}` : ''}`}
      accion={d.reabrir ? <Boton variante="ghost" icono="undo-2" ocupado={ocupado} onClick={() => void reabrir(d.cierre!.id)}>Reabrir</Boton> : undefined}>
      {nf(d.cierre.novedades)} {d.cierre.novedades === 1 ? 'novedad' : 'novedades'} y {nf(d.cierre.ausencias)} {d.cierre.ausencias === 1 ? 'ausencia' : 'ausencias'} salieron de este cierre; se aprueban en Nómina.
    </Aviso>
  );
  if (d.frenos.length) return (
    <Aviso tono="aviso" titulo="Antes de cerrar hay que revisar">
      <ul className="m-0 flex list-disc flex-col gap-2 pl-4">{d.frenos.map((x) => <li key={x}>{x}</li>)}</ul>
    </Aviso>
  );
  return (
    <Aviso tono="info" titulo="Lista para cerrar"
      accion={d.editar && d.filas.length > 0 ? <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void cerrar()}>Cerrar asistencia</Boton> : undefined}>
      {d.filas.length ? 'Revise las cifras. Al cerrar, todo queda pendiente de aprobación en Nómina.' : 'Nadie tiene turno en estas fechas.'}
      {!d.descontar_tardanzas && ' Las tardanzas solo se registran (no se descuentan).'}
    </Aviso>
  );
}

export function Cierre() {
  const [quincena, setQuincena] = useState(() => quincenaDe(sumarDias(hoyRD(), -1)));
  const [hasta, setHasta] = useState('');
  const clave = claveCierre(quincena, hasta);
  const { datos: d, error } = useConsulta(clave, () => cierre(clave));
  const quincenas = opcionesQuincena(6, 0);
  return (
    <div className="ck-apilado">
      <div className="flex flex-wrap items-end gap-2">
        <Campo etiqueta="Quincena"><select className="ck-select" value={quincena} onChange={(e) => { setQuincena(e.target.value); setHasta(''); }}>
          {quincenas.map((q) => <option key={q.valor} value={q.valor}>{q.etiqueta}</option>)}</select></Campo>
        {d && !d.cierre && d.editar && d.filas.length > 0 && <Campo etiqueta="Cerrar hasta el">
          <input className="ck-input tabular-nums" type="date" value={hasta || d.hasta} min={d.desde} max={d.hasta} onChange={(e) => setHasta(e.target.value)} /></Campo>}
      </div>
      {error && !d && <Aviso tono="peligro">{error}</Aviso>}
      {d && <Estado d={d} />}
      <section className="ck-card ck-lista" aria-label="Asistencia de la quincena">
        <div className="ck-lista__tools flex-wrap"><h2 className={TITULO}><Icono n="calendar-check" /> Asistencia {d ? `del ${dm(d.desde)} al ${dm(d.hasta)}` : ''}</h2>
          <p className={APOYO}>Las horas extra se cuentan por semana (lunes a domingo) y van al cierre que tiene el domingo.</p>
          {d && d.filas.length > 0 && <Boton variante="ghost" icono="file-spreadsheet" className="ml-auto max-sm:ml-0"
            onClick={() => void exportarAsistencia(d.desde, d.hasta).catch((e: Error) => toast('error', e.message))}>Exportar a Excel</Boton>}</div>
        {!d ? <Vacio icono="clock" titulo="Cargando…" /> : d.filas.length
          ? <Tabla etiqueta="Asistencia de la quincena" cols={COLS} cabeceras={CABECERAS} acciones={false}>{d.filas.map((f) => <Fila key={f.empleado_id} f={f} tope={d.tope_trimestre} />)}</Tabla>
          : <Vacio icono="users-round" titulo="Nadie con turno en estas fechas" />}
      </section>
    </div>
  );
}
