import { useState } from 'react';
import type { DatosHorarios } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, toast } from '@/kit';
import type { BorradorHor } from './useBorradorHor';

/**
 * Feriados y días no laborables (RONDA 33/44): agregar (fecha, descripción, medio día y tipo), el año en 12 meses con
 * su leyenda, los próximos 4, «Cargar feriados oficiales» (Ley 139-97) y la lista con el interruptor (apagado = se
 * conserva pero la Agenda no bloquea) y borrar. Todo queda pendiente hasta «Guardar configuración».
 */
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const dmy = (f: string) => f.split('-').reverse().join('/');

export function Feriados({ b, d }: { b: BorradorHor; d: DatosHorarios }) {
  const [anio, setAnio] = useState(Number(d.pulso.hoy.slice(0, 4)));
  const [nuevo, setNuevo] = useState({ fecha: '', nombre: '', cierre: '', tipo: 'nacional' as 'nacional' | 'interno' });
  const vivos = b.fer.filter((f) => !f.borrar), porFecha = new Map(vivos.map((f) => [f.fecha, f]));
  const hoy = d.pulso.hoy, of = d.oficiales[anio], faltan = of ? of.filter((o) => !porFecha.has(o.fecha)) : [];
  const agregar = () => {
    if (!nuevo.fecha || !nuevo.nombre.trim()) { toast('error', 'Escribe la fecha y la descripción del feriado.'); return; }
    b.agregarFer({ fecha: nuevo.fecha, nombre: nuevo.nombre.trim().slice(0, 120), tipo: nuevo.tipo, cierre: nuevo.cierre });
    setNuevo({ fecha: '', nombre: '', cierre: '', tipo: 'nacional' });
  };
  const oficiales = () => {
    faltan.forEach((o) => b.agregarFer({ fecha: o.fecha, nombre: o.nombre, tipo: 'nacional', cierre: '' }));
    toast(faltan.length ? 'ok' : 'info', faltan.length ? `Se agregaron ${faltan.length} feriado${faltan.length === 1 ? '' : 's'} oficial${faltan.length === 1 ? '' : 'es'} de ${anio}. Revísalos y pulsa «Guardar configuración».` : 'Ya estaban todos.');
  };
  const prox = vivos.filter((f) => f.fecha >= hoy && f.activo).slice(0, 4);
  return (
    <>
      <div className="cfg-fer-nuevo">
        <label className="ck-field"><span className="ck-lbl">Fecha</span><input type="date" className="ck-input" value={nuevo.fecha} onChange={(e) => setNuevo({ ...nuevo, fecha: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-lbl">Descripción</span><input className="ck-input" maxLength={120} placeholder="Ej: Año Nuevo" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-lbl">Medio día</span><input type="time" step={900} className="ck-input" title="Déjalo vacío si no se atiende en todo el día" value={nuevo.cierre} onChange={(e) => setNuevo({ ...nuevo, cierre: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-lbl">Tipo</span><select className="ck-select" value={nuevo.tipo} onChange={(e) => setNuevo({ ...nuevo, tipo: e.target.value as 'nacional' })}><option value="nacional">Nacional</option><option value="interno">Interno</option></select></label>
        <Boton variante="primary" icono="plus" onClick={agregar}>Agregar</Boton>
      </div>
      <div className="cfg-hp-anio">
        <div className="cfg-hp-anio__cab">
          <BotonIcono icono="chevron-left" etiqueta="Año anterior" onClick={() => setAnio(anio - 1)} /><b>{anio}</b><BotonIcono icono="chevron-right" etiqueta="Año siguiente" onClick={() => setAnio(anio + 1)} />
          <span className="cfg-hp-anio__ley"><i className="is-n" /> Nacional <i className="is-i" /> Interno <i className="is-m" /> Medio día <i className="is-h" /> Hoy</span>
          <Boton variante="ghost" tamano="sm" icono="download" disabled={!of || !faltan.length} onClick={oficiales}>
            {!of ? `Oficiales de ${anio}: no disponibles` : faltan.length ? `Cargar feriados oficiales ${anio} (${faltan.length})` : `Feriados oficiales ${anio} ✓`}</Boton>
        </div>
        <div className="cfg-hp-meses">{MESES.map((mes, m) => {
          const pref = `${anio}-${String(m + 1).padStart(2, '0')}`, n = new Date(anio, m + 1, 0).getDate(), hueco = (new Date(anio, m, 1).getDay() + 6) % 7;
          const cuenta = vivos.filter((f) => f.fecha.startsWith(pref) && f.activo).length;
          return (
            <div key={m} className="cfg-hp-mes"><b>{mes}{cuenta > 0 && <small> {cuenta}</small>}</b>
              <div>{Array.from({ length: hueco }, (_, i) => <i key={`v${i}`} className="is-vacio" />)}
                {Array.from({ length: n }, (_, i) => {
                  const k = `${pref}-${String(i + 1).padStart(2, '0')}`, f = porFecha.get(k);
                  const cls = [f ? (!f.activo ? 'is-apagado' : f.cierre ? 'is-m' : f.tipo === 'interno' ? 'is-i' : 'is-n') : '', k === hoy ? 'is-h' : ''].join(' ').trim();
                  return <i key={k} className={cls || undefined} title={f ? `${i + 1} ${mes} · ${f.nombre}${f.cierre ? ` · hasta ${f.cierre}` : ''}${!f.activo ? ' (apagado)' : ''}${f.id === 0 ? ' · sin guardar' : ''}` : undefined} />;
                })}</div></div>);
        })}</div>
        <div className="cfg-hp-prox">{prox.length ? prox.map((f) => {
          const dt = new Date(`${f.fecha}T00:00:00`), dias = Math.round((dt.getTime() - new Date(`${hoy}T00:00:00`).getTime()) / 864e5);
          return (
            <div key={f.uid} className={`cfg-hp-prox__i${f.cierre ? ' is-m' : f.tipo === 'interno' ? ' is-i' : ''}`}>
              <span><b>{dt.getDate()}</b><small>{MESES[dt.getMonth()]!.toUpperCase()}</small></span>
              <div><b>{f.nombre}</b><small>{f.tipo === 'interno' ? 'Interno' : 'Nacional'} · {dt.toLocaleDateString('es-DO', { weekday: 'long' })}{f.cierre && ` · hasta ${f.cierre}`}</small></div>
              <em>{dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`}</em></div>);
        }) : <p className="cfg-hint">No hay feriados próximos.</p>}</div>
        <p className="cfg-hint">Los oficiales siguen la Ley 139-97 (traslados al lunes). Revisa cada año el calendario que publica el Ministerio de Trabajo por si hay cambios.</p>
      </div>
      {b.fer.length === 0 ? <p className="cfg-hint cfg-fer-vacio">No hay feriados registrados.</p> : (
        <div className="cfg-fer-lista">{b.fer.map((f) => (
          <div key={f.uid} className={`cfg-fer${f.activo ? '' : ' is-inactivo'}${f.borrar ? ' is-borrar' : ''}${f.id === 0 ? ' is-nuevo' : ''}`}>
            <Interruptor checked={f.activo} disabled={f.borrar} onChange={(e) => b.ponerFer(f.uid, { activo: e.target.checked })} title="Encendido: se bloquea en la Agenda · Apagado: se conserva pero no bloquea" aria-label="Feriado activo" />
            <span className="cfg-fer__fecha">{dmy(f.fecha)}</span>
            <span className="cfg-fer__desc">{f.nombre}{f.cierre && <small> medio día · hasta {f.cierre}</small>}</span>
            {(f.id === 0 || f.borrar) && <span className="cfg-fer__pend">{f.borrar ? 'se borra al guardar' : 'nuevo · sin guardar'}</span>}
            <span className={`cfg-fer__tipo is-${f.tipo}`}>{f.tipo === 'interno' ? 'Interno' : 'Nacional'}</span>
            <BotonIcono icono={f.borrar ? 'undo-2' : 'trash-2'} etiqueta={f.borrar ? 'No borrar' : 'Borrar este feriado'} onClick={() => b.ponerFer(f.uid, { borrar: !f.borrar })} />
          </div>))}
        </div>)}
      <p className="cfg-hint"><Icono n="info" /> Apagado, el feriado se conserva pero la Agenda no bloquea ese día.</p>
    </>
  );
}
