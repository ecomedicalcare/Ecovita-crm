import { useEffect, useRef, useState } from 'react';
import { ESTADOS_VISIBLES, type CitaAgenda, type EstadoVisible, type KpisAgenda, type OpcionesAgenda } from '@ecovita/shared';
import { Boton, Icono, nf } from '@/kit';
import type { FiltrosAgenda } from './api';
import { dinero, h12, vis } from './util';

/**
 * Franja de hoy (una sola línea, sin tarjetas): citas de hoy y la que sigue, y las cifras del mes (inasistencia, ingreso
 * promedio, estudio más pedido). Sustituye al «Pulso», al popover «Resumen del mes» y al panel lateral «Hoy» del CRM.
 */
export function Franja({ k, sigue }: { k: KpisAgenda | undefined; sigue: CitaAgenda | null }) {
  if (!k) return <div className="ag-franja" aria-busy="true" />;
  return (
    <div className="ag-franja">
      <span className="ag-franja__hoy"><b>{nf(k.citas_hoy)}</b> cita{k.citas_hoy === 1 ? '' : 's'} hoy</span>
      <span className="ag-franja__sep" />
      {sigue ? <span className={`ag-franja__sig${tarde(sigue) ? ' is-tarde' : ''}`}><Icono n={tarde(sigue) ? 'alarm-clock' : 'arrow-right'} /> {tarde(sigue) ? 'Con retraso' : 'Sigue'} <b>{sigue.nombre}</b> · {h12(sigue.hora)}</span>
        : <span className="ag-franja__sig is-vacio"><Icono n="calendar-check" /> No quedan citas por atender hoy</span>}
      <span className="ag-franja__mes">
        <span title="No se presentaron + canceladas, sobre las citas cerradas del mes"><small>Inasistencia del mes</small><b>{k.tasa_inasistencia == null ? '—' : `${k.tasa_inasistencia}%`}</b></span>
        <span title={`Promedio de ${k.ingreso_citas} cita(s) confirmadas o completadas`}><small>Promedio por cita</small><b>{k.ingreso_promedio == null ? '—' : dinero(k.ingreso_promedio)}</b></span>
        <span><small>Más pedido</small><b>{k.estudio_top ? k.estudio_top.nombre : '—'}</b></span>
      </span>
    </div>
  );
}

/** ¿La cita ya debía empezar hace más de 30 min? (hora de Santo Domingo) */
const tarde = (c: CitaAgenda) => c.fecha.replace(' ', 'T') < new Date(Date.now() - 4 * 3600_000 - 30 * 60_000).toISOString().slice(0, 19);

/** Buscador siempre visible; estado, médico y origen dentro de «Filtros» (con el número de filtros activos). */
export function Filtros({ f, poner, op }: { f: FiltrosAgenda; poner: (c: Partial<FiltrosAgenda>) => void; op: OpcionesAgenda | undefined }) {
  const [q, setQ] = useState(f.buscar);
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.buscar) poner({ buscar: q.trim() }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc); };
  }, [abierto]);
  const n = [f.estado, f.origen, f.medico].filter(Boolean).length;
  return (
    <div className="ag-busca">
      <div className="ck-search"><Icono n="search" /><input type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar paciente, teléfono, cédula o estudio…" aria-label="Buscar citas" /></div>
      <div className="ag-pop" ref={caja}>
        <Boton variante={n ? 'soft' : 'ghost'} icono="sliders-horizontal" aria-expanded={abierto} aria-haspopup="dialog" onClick={() => setAbierto(!abierto)}>
          Filtros{n ? <span className="ag-pop__n">{n}</span> : null}
        </Boton>
        {abierto && (
          <div className="ag-pop__panel" role="dialog" aria-label="Filtros de la agenda">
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
                <option value="">Web y recepción</option><option value="web">Desde la web</option><option value="admin">Desde recepción</option>
              </select></label>
            <Boton variante="ghost" tamano="sm" icono="filter-x" disabled={!n && !f.buscar} onClick={() => { setQ(''); poner({ estado: '', origen: '', medico: 0, buscar: '' }); }}>Quitar filtros</Boton>
          </div>
        )}
      </div>
    </div>
  );
}

/** Estados de la vista con su cantidad: clic para ver solo ese estado (otra vez para volver a todos). */
export function Leyenda({ citas, foco, setFoco }: { citas: CitaAgenda[]; foco: EstadoVisible | null; setFoco: (e: EstadoVisible | null) => void }) {
  const n = new Map<EstadoVisible, number>();
  for (const c of citas) n.set(vis(c), (n.get(vis(c)) ?? 0) + 1);
  return (
    <div className="ag-ley" role="group" aria-label="Estados de las citas en esta vista">
      {(Object.keys(ESTADOS_VISIBLES) as EstadoVisible[]).filter((e) => n.get(e)).map((e) => (
        <button key={e} type="button" className={`ag-ley__e${foco === e ? ' is-on' : ''}${foco && foco !== e ? ' is-off' : ''}`} style={{ ['--k' as string]: ESTADOS_VISIBLES[e][1] }}
          aria-pressed={foco === e} onClick={() => setFoco(foco === e ? null : e)}>{ESTADOS_VISIBLES[e][0]} <b>{n.get(e)}</b></button>
      ))}
    </div>
  );
}
