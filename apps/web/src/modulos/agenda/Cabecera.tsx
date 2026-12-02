import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CitaAgenda, KpisAgenda, OpcionesAgenda } from '@ecovita/shared';
import { Boton, Icono, nf, useMedia, usePopCentro } from '@/kit';
import type { FiltrosAgenda } from './api';
import { dinero, h12 } from './util';
import { cn } from '@/lib/utils';
import { KPI, PANEL_FLOTA } from './clases';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Franja de hoy (una sola línea, sin tarjetas): citas de hoy y la que sigue, y las cifras del mes (inasistencia, ingreso
 * promedio, estudio más pedido). Sustituye al «Pulso», al popover «Resumen del mes» y al panel lateral «Hoy» del CRM.
 */
export function Franja({ k, sigue }: { k: KpisAgenda | undefined; sigue: CitaAgenda | null }) {
  const franja = 'ag-franja mt-2 flex min-h-6 flex-wrap items-center gap-2 max-md:items-stretch text-sm text-muted-foreground print:hidden';
  if (!k) return <div className={franja} aria-busy="true" />;
  const retraso = !!sigue && tarde(sigue);
  return (
    <div className={franja}>
      <span className={cn(KPI, 'is-hoy [&>span]:flex-row [&>span]:items-baseline [&>span]:gap-1.5 [&_b]:text-lg [&_small]:text-xs [&_small]:tracking-normal [&_small]:normal-case')}>
        <i><Icono n="calendar-days" /></i><span><b>{nf(k.citas_hoy)}</b><small>cita{k.citas_hoy === 1 ? '' : 's'} hoy</small></span>
      </span>
      {sigue ? (
        <span className={cn(KPI, 'is-sig', retraso && 'is-tarde [&>i]:bg-aviso/15 [&>i]:text-aviso')}>
          <i><Icono n={retraso ? 'alarm-clock' : 'arrow-right'} /></i>
          <span><small>{retraso ? 'Con retraso' : 'Sigue'}</small><b>{sigue.nombre} · {h12(sigue.hora)}</b></span>
        </span>
      ) : (
        <span className={cn(KPI, 'is-sig is-vacio [&_b]:font-semibold [&_b]:text-muted-foreground')}>
          <i><Icono n="calendar-check" /></i><span><small>Hoy</small><b>No quedan citas por atender</b></span>
        </span>
      )}
      <span className={KPI} title="No se presentaron + canceladas, sobre las citas cerradas del mes"><i><Icono n="user-x" /></i>
        <span><small>Inasistencia del mes</small><b>{k.tasa_inasistencia == null ? '—' : `${k.tasa_inasistencia}%`}</b></span></span>
      <span className={KPI}><i><Icono n="star" /></i><span><small>Más pedido</small><b>{k.estudio_top ? k.estudio_top.nombre : '—'}</b></span></span>
    </div>
  );
}

/** ¿La cita ya debía empezar hace más de 30 min? (hora de Santo Domingo) */
const tarde = (c: CitaAgenda) => c.fecha.replace(' ', 'T') < new Date(Date.now() - 4 * 3600_000 - 30 * 60_000).toISOString().slice(0, 19);

/** Buscador siempre visible; estado, médico y origen dentro de «Filtros» (con el número de filtros activos). */
export function Filtros({ f, poner, op }: { f: FiltrosAgenda; poner: (c: Partial<FiltrosAgenda>) => void; op: OpcionesAgenda | undefined }) {
  const [q, setQ] = useState(f.buscar);
  const [abierto, setAbierto] = useState(false);
  const { ancla: caja, panel } = usePopCentro<HTMLDivElement, HTMLDivElement>(abierto);
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.buscar) poner({ buscar: q.trim() }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { const t = e.target as Node; if (!caja.current?.contains(t) && !panel.current?.contains(t)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc); };
  }, [abierto]);
  const n = [f.estado, f.origen, f.medico].filter(Boolean).length;
  // El texto de ayuda largo se cortaba (revisión impecable, 2-dic): va donde el buscador tiene su propia fila (tablet y
  // escritorio mediano) o en pantallas muy grandes; en el celular y con la barra en una fila, «Buscar paciente…»
  const medio = useMedia('(48rem <= width < 88rem)');
  const grande = useMedia('(width >= 96rem)');
  const largo = medio || grande;
  return (
    <div className="ag-busca flex min-w-0 flex-1 basis-80 items-center gap-2 [&>.ck-search]:min-w-0 [&>.ck-search]:flex-1 @7xl:[&>.ck-search]:min-w-56">
      <div className="ck-search"><Icono n="search" /><input type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={largo ? 'Buscar paciente, teléfono, cédula o estudio…' : 'Buscar paciente…'} aria-label="Buscar citas por paciente, teléfono, cédula o estudio" /></div>
      <div className="ag-pop relative" ref={caja}>
        <Boton variante={n ? 'soft' : 'ghost'} icono="sliders-horizontal" aria-expanded={abierto} aria-haspopup="dialog" onClick={() => setAbierto(!abierto)}>
          Filtros{n ? <span className="ml-1.5 inline-grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary bg-degradado px-1 text-2xs font-bold text-primary-foreground">{n}</span> : null}
        </Boton>
        {abierto && createPortal(
          <div className={cn('ag-pop__panel is-flota', PANEL_FLOTA)} ref={panel} role="dialog" aria-label="Filtros de la agenda">
            <label className="ck-label">Estado
              <select className="ck-select" value={f.estado} onChange={(e) => poner({ estado: e.target.value })}>
                <option value="">Todos</option><option value="pendiente">Pendientes</option><option value="confirmada">Confirmadas</option>
                <option value="completada">Completadas</option><option value="cancelada">Canceladas</option><option value="no_show">No se presentaron</option>
              </select></label>
            <label className="ck-label">Médico
              <select className="ck-select" value={f.medico || ''} onChange={(e) => poner({ medico: Number(e.target.value) || 0 })}>
                <option value="">Todos</option>{(op?.medicos ?? []).map((m) => <option key={m.id} value={m.id}>{m.titulo} {m.nombre} {m.apellido}</option>)}
              </select></label>
            <label className="ck-label">Origen
              <select className="ck-select" value={f.origen} onChange={(e) => poner({ origen: e.target.value })}>
                <option value="">Web y Admin</option><option value="web">Web (página)</option><option value="admin">Admin (CRM)</option>
              </select></label>
            <Boton variante="ghost" tamano="sm" icono="filter-x" disabled={!n && !f.buscar} onClick={() => { setQ(''); poner({ estado: '', origen: '', medico: 0, buscar: '' }); }}>Quitar filtros</Boton>
          </div>, document.body,
        )}
      </div>
    </div>
  );
}
