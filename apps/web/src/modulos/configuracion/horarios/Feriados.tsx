import { useState } from 'react';
import type { DatosHorarios } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Icono, Interruptor, Seleccion, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import type { BorradorHor } from './useBorradorHor';
import { AYUDA } from '../clases';

/**
 * Feriados y días no laborables (RONDA 33/44): agregar (fecha, descripción, medio día y tipo), el año en 12 meses con
 * su leyenda, los próximos 4, «Cargar feriados oficiales» (Ley 139-97) y la lista con el interruptor (apagado = se
 * conserva pero la Agenda no bloquea) y borrar. Todo queda pendiente hasta «Guardar configuración».
 */
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
/** Color del tipo de feriado (el mismo token del año y la leyenda). */
const COLOR_NACIONAL = 'var(--color-feriado-nacional)', COLOR_INTERNO = 'var(--color-feriado-interno)';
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
      <div className="grid grid-cols-2 items-end gap-4 lg:grid-cols-cfg-feriado">
        <Campo etiqueta="Fecha" type="date" value={nuevo.fecha} onChange={(e) => setNuevo({ ...nuevo, fecha: e.target.value })} />
        <Campo etiqueta="Descripción" className="max-lg:col-span-2" maxLength={120} placeholder="Ej.: Año Nuevo" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
        <Campo etiqueta="Medio día" type="time" step={900} title="Déjalo vacío si no se atiende en todo el día" value={nuevo.cierre} onChange={(e) => setNuevo({ ...nuevo, cierre: e.target.value })} />
        <Seleccion etiqueta="Tipo" valor={nuevo.tipo} onCambiar={(v) => setNuevo({ ...nuevo, tipo: v as 'nacional' })} opciones={[{ valor: 'nacional', etiqueta: 'Nacional' }, { valor: 'interno', etiqueta: 'Interno' }]} />
        <Boton variante="soft" icono="plus" onClick={agregar}>Agregar feriado</Boton>
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <BotonIcono icono="chevron-left" etiqueta="Año anterior" onClick={() => setAnio(anio - 1)} /><b className="min-w-12 text-center text-base">{anio}</b><BotonIcono icono="chevron-right" etiqueta="Año siguiente" onClick={() => setAnio(anio + 1)} />
          <span className="mr-auto inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground [&_i]:inline-block [&_i]:size-3 [&_i]:rounded-xs">
            <i className="bg-feriado-nacional" /> Nacional <i className="bg-feriado-interno" /> Interno <i className="bg-feriado-medio" /> Medio día <i className="bg-muted ring-2 ring-primary" /> Hoy</span>
          <Boton variante="ghost" tamano="sm" icono="download" disabled={!of || !faltan.length} onClick={oficiales}>
            {!of ? `Oficiales de ${anio}: no disponibles` : faltan.length ? `Cargar feriados oficiales ${anio} (${faltan.length})` : `Feriados oficiales ${anio} ✓`}</Boton>
        </div>
        <div className="grid grid-cols-cfg-meses gap-4">{MESES.map((mes, m) => {
          const pref = `${anio}-${String(m + 1).padStart(2, '0')}`, n = new Date(anio, m + 1, 0).getDate(), hueco = (new Date(anio, m, 1).getDay() + 6) % 7;
          const cuenta = vivos.filter((f) => f.fecha.startsWith(pref) && f.activo).length;
          return (
            <div key={m}><b className="mb-1 block text-xs">{mes}{cuenta > 0 && <small className="text-primary dark:text-primary-claro"> {cuenta}</small>}</b>
              <div className="grid grid-cols-7 gap-0.5">{Array.from({ length: hueco }, (_, i) => <i key={`v${i}`} />)}
                {Array.from({ length: n }, (_, i) => {
                  const k = `${pref}-${String(i + 1).padStart(2, '0')}`, f = porFecha.get(k);
                  const cls = f ? (!f.activo ? 'feriado-apagado' : f.cierre ? 'bg-feriado-medio' : f.tipo === 'interno' ? 'bg-feriado-interno' : 'bg-feriado-nacional') : 'bg-muted';
                  return <i key={k} className={cn('aspect-square rounded-xs', cls, k === hoy && 'ring-2 ring-primary')} title={f ? `${i + 1} ${mes} · ${f.nombre}${f.cierre ? ` · hasta ${f.cierre}` : ''}${!f.activo ? ' (apagado)' : ''}${f.id === 0 ? ' · sin guardar' : ''}` : undefined} />;
                })}</div></div>);
        })}</div>
        <div className="grid grid-cols-cfg-prox gap-2">{prox.length ? prox.map((f) => {
          const dt = new Date(`${f.fecha}T00:00:00`), dias = Math.round((dt.getTime() - new Date(`${hoy}T00:00:00`).getTime()) / 864e5);
          return (
            <div key={f.uid} className={cn('flex items-center gap-2.5 rounded-xl border-l-3 bg-muted/60 px-3 py-2.5', f.cierre ? 'border-l-feriado-medio' : f.tipo === 'interno' ? 'border-l-feriado-interno' : 'border-l-feriado-nacional')}>
              <span className="flex flex-col items-center leading-none"><b className="text-lg">{dt.getDate()}</b><small className="text-2xs text-muted-foreground">{MESES[dt.getMonth()]!.toUpperCase()}</small></span>
              <div className="flex min-w-0 flex-1 flex-col text-sm"><b>{f.nombre}</b><small className="text-2xs text-muted-foreground">{f.tipo === 'interno' ? 'Interno' : 'Nacional'} · {dt.toLocaleDateString('es-DO', { weekday: 'long' })}{f.cierre && ` · hasta ${f.cierre}`}</small></div>
              <em className="text-xs whitespace-nowrap text-muted-foreground not-italic">{dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`}</em></div>);
        }) : <p className={AYUDA}>No hay feriados próximos.</p>}</div>
        <p className={AYUDA}>Los oficiales siguen la Ley 139-97 (traslados al lunes). Revisa cada año el calendario que publica el Ministerio de Trabajo por si hay cambios.</p>
      </div>
      {b.fer.length === 0 ? <p className={AYUDA}>No hay feriados registrados.</p> : (
        <div className="flex flex-col gap-1.5">{b.fer.map((f) => (
          <div key={f.uid} className={cn('flex flex-wrap items-center gap-3 rounded-xl bg-muted/60 px-3 py-2 text-sm md:flex-nowrap', !f.activo && 'opacity-60', f.borrar && 'line-through opacity-50', f.id === 0 && 'border-l-3 border-l-ok')}>
            <Interruptor checked={f.activo} disabled={f.borrar} onChange={(e) => b.ponerFer(f.uid, { activo: e.target.checked })} title="Activo: se bloquea en la Agenda · Inactivo: se conserva pero no bloquea" aria-label="Feriado activo" />
            <span className="font-bold tabular-nums">{dmy(f.fecha)}</span>
            <span className="min-w-0 flex-1">{f.nombre}{f.cierre && <small className="text-aviso-texto"> medio día · hasta {f.cierre}</small>}</span>
            {(f.id === 0 || f.borrar) && <span className="text-2xs font-bold text-aviso-texto">{f.borrar ? 'se elimina al guardar' : 'nuevo · sin guardar'}</span>}
            <Insignia color={f.tipo === 'interno' ? COLOR_INTERNO : COLOR_NACIONAL}>{f.tipo === 'interno' ? 'Interno' : 'Nacional'}</Insignia>
            <BotonIcono icono={f.borrar ? 'undo-2' : 'trash-2'} etiqueta={f.borrar ? 'No eliminar' : 'Eliminar feriado'} onClick={() => b.ponerFer(f.uid, { borrar: !f.borrar })} />
          </div>))}
        </div>)}
      <p className={AYUDA}><Icono n="info" /> Apagado, el feriado se conserva pero la Agenda no bloquea ese día.</p>
    </>
  );
}
