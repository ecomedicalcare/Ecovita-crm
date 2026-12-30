import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CANALES_CITA, type CitaAgenda, type KpisAgenda, type OpcionesAgenda } from '@ecovita/shared';
import { Boton, Buscador, Icono, Seleccion, nf, useMedia, usePopCentro } from '@/kit';
import type { FiltrosAgenda } from './api';
import { dinero, h12 } from './util';
import { cn } from '@/lib/utils';
import { FRANJA_CIFRAS, KPI, KPI_CIFRA, PANEL_FLOTA } from './clases';

/**
 * Franja de hoy (una sola línea, sin tarjetas): citas de hoy y la que sigue, y las cifras del mes (inasistencia, ingreso
 * promedio, estudio más pedido). Sustituye al «Pulso», al popover «Resumen del mes» y al panel lateral «Hoy» del CRM.
 */
export function Franja({ k, sigue }: { k: KpisAgenda | undefined; sigue: CitaAgenda | null }) {
  const franja = cn('ag-franja mt-2', FRANJA_CIFRAS);
  // mov-4 (MOV-10): mientras llegan las cifras, la misma franja con «—»; antes medía 21 px y al llegar 39 (salto de 0,18)
  if (!k) return (
    <div className={franja} aria-busy="true">
      {([['calendar-days', 'Citas de hoy'], ['arrow-right', 'Sigue'], ['user-x', 'Inasistencia del mes'], ['star', 'Más pedido']] as const).map(([ico, l]) => (
        <span key={l} className={cn(KPI, 'text-muted-foreground')}><i><Icono n={ico} /></i><span><small>{l}</small><b>—</b></span></span>
      ))}
    </div>
  );
  const retraso = !!sigue && tarde(sigue);
  return (
    <div className={franja}>
      <span className={cn(KPI, KPI_CIFRA, 'is-hoy')}>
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

const ESTADOS_FILTRO = [
  { valor: '', etiqueta: 'Todos' }, { valor: 'pendiente', etiqueta: 'Pendientes' }, { valor: 'confirmada', etiqueta: 'Confirmadas' },
  { valor: 'completada', etiqueta: 'Completadas' }, { valor: 'cancelada', etiqueta: 'Canceladas' }, { valor: 'no_show', etiqueta: 'No se presentaron' },
];
// Quién agenda: además de web / personal, cada canal por separado
const ORIGENES_FILTRO = [{ valor: '', etiqueta: 'Web y personal' }, { valor: 'web', etiqueta: 'Web (página)' }, { valor: 'admin', etiqueta: 'Personal' },
  ...(['recepcionista', 'eco', 'conversaciones', 'pos', 'jornada', 'serie'] as const).map((k) => ({ valor: k, etiqueta: CANALES_CITA[k] }))];

/** Buscador siempre visible; estado, médico y origen dentro de «Filtros» (con el número de filtros activos). */
export function Filtros({ f, poner, op }: { f: FiltrosAgenda; poner: (c: Partial<FiltrosAgenda>) => void; op: OpcionesAgenda | undefined }) {
  const [q, setQ] = useState(f.buscar);
  const [abierto, setAbierto] = useState(false);
  const { ancla: caja, panel } = usePopCentro<HTMLDivElement, HTMLDivElement>(abierto);
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.buscar) poner({ buscar: q.trim() }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!abierto) return;
    // La lista de cada Seleccion se abre fuera del panel (Radix la lleva al body): tocarla no cierra los filtros
    const lista = (t: Node) => t instanceof Element && !!t.closest('[data-radix-popper-content-wrapper], [data-slot=select-content], [role=listbox]');
    const fuera = (e: MouseEvent) => { const t = e.target as Node; if (!caja.current?.contains(t) && !panel.current?.contains(t) && !lista(t)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[data-slot=select-content]')) setAbierto(false); };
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
    <div className="ag-busca flex min-w-0 flex-1 basis-80 items-center gap-2">
      <Buscador clase="@7xl:min-w-56" valor={q} onCambiar={setQ} placeholder={largo ? 'Buscar paciente, teléfono, cédula o estudio…' : 'Buscar paciente…'} etiqueta="Buscar citas por paciente, teléfono, cédula o estudio" />
      <div className="ag-pop relative" ref={caja}>
        <Boton variante={n ? 'soft' : 'ghost'} icono="sliders-horizontal" aria-expanded={abierto} aria-haspopup="dialog" onClick={() => setAbierto(!abierto)}>
          Filtros{n ? <span className="ml-2 inline-grid h-4 min-w-4 place-items-center rounded-full bg-primary bg-degradado px-1 text-2xs font-bold text-primary-foreground">{n}</span> : null}
        </Boton>
        {abierto && createPortal(
          <div className={cn('ag-pop__panel is-flota', PANEL_FLOTA)} ref={panel} role="dialog" aria-label="Filtros de la agenda">
            <Seleccion etiqueta="Estado" valor={f.estado} onCambiar={(v) => poner({ estado: v })} opciones={ESTADOS_FILTRO} />
            <Seleccion etiqueta="Médico" valor={f.medico ? String(f.medico) : ''} onCambiar={(v) => poner({ medico: Number(v) || 0 })}
              opciones={[{ valor: '', etiqueta: 'Todos' }, ...(op?.medicos ?? []).map((m) => ({ valor: String(m.id), etiqueta: `${m.titulo} ${m.nombre} ${m.apellido}` }))]} />
            <Seleccion etiqueta="Origen" valor={f.origen} onCambiar={(v) => poner({ origen: v })} opciones={ORIGENES_FILTRO} />
            <Boton variante="ghost" tamano="sm" icono="filter-x" disabled={!n && !f.buscar} onClick={() => { setQ(''); poner({ estado: '', origen: '', medico: 0, buscar: '' }); }}>Quitar filtros</Boton>
          </div>, document.body,
        )}
      </div>
    </div>
  );
}
