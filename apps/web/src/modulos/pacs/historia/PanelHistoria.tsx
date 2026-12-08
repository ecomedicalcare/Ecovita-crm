import { useEffect, useState } from 'react';
import { MODALIDAD_PACS, lapsoPacs, type EstudioLineaPacs, type ModalidadPacs, type OpcionesPacs } from '@ecovita/shared';
import { Boton, Icono, Panel, fecha, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { cedula, mesAnio, nombrePac } from '../comun/piezas';
import { Actual, PieActual } from './Actual';
import { Linea } from './Linea';
import './historia.css';

/**
 * Panel «Historia de imágenes» (Historia de pacs.js · RONDA 34): el estudio elegido arriba (al abrir, el más reciente),
 * cifras del paciente, franja con el tiempo real entre estudios, fichas por modalidad y la línea de tiempo por año
 * (12 y «ver más»; los cancelados aparte). Flechas ↑/↓ recorren la línea; Enter elige; las casillas suman a la selección.
 */
export interface PedidoHistoria { pid: number; estudioId: number | null; nombre: string }
interface Props { pedido: PedidoHistoria | null; op: OpcionesPacs; onCerrar: () => void; sel: number[]; setSel: (v: number[]) => void }

export function PanelHistoria({ pedido, op, onCerrar, sel, setSel }: Props) {
  const k = pedido ? api.claveHistoria(pedido.pid) : '';
  const { datos: d, error, recargar } = useConsulta(k, () => api.historia(k), { activa: !!pedido });
  const [elegido, setElegido] = useState<number | null>(null), [filtro, setFiltro] = useState<ModalidadPacs | ''>('');
  useEffect(() => { setElegido(pedido?.estudioId ?? null); setFiltro(''); }, [pedido]);
  const L = d?.estudios ?? [];
  const actual = L.find((e) => e.id === elegido) ?? L.find((e) => e.estado !== 'cancelado') ?? L[0] ?? null;
  const reciente = L.find((e) => e.estado !== 'cancelado') ?? L[0] ?? null;
  const p = d?.paciente;
  const elegir = (id: number) => { setElegido(id); document.querySelector('.px-hdrawer .ck-drawer__body')?.scrollTo({ top: 0, behavior: 'smooth' }); };
  const meta = p && <>{p.cedula && <span><Icono n="id-card" /> {cedula(p.cedula)}</span>}
    <span><Icono n="user-round" /> {p.edad != null ? `${p.edad} años` : 'Edad —'} · {p.sexo === 'F' || p.sexo === 'M' ? p.sexo : '—'}</span></>;
  return (
    <Panel abierto={!!pedido} onCerrar={onCerrar} antetitulo="Historia de imágenes" iconoAntetitulo="history" ancho className="px-hdrawer"
      nombre={p ? nombrePac(p) : pedido?.nombre ?? 'Paciente'} meta={meta} acento={actual ? MODALIDAD_PACS[actual.modalidad]?.color : '#0891b2'}
      pie={actual && <PieActual e={actual} reciente={reciente} L={L} op={op} />}>
      {error ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo cargar el historial</div>
        <div className="ck-empty__s">{String(error)}</div><Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={recargar}>Reintentar</Boton></div>
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !L.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="image-off" /></div><div className="ck-empty__t">Sin estudios activos</div>
          <div className="ck-empty__s">Los estudios de este paciente están en la papelera.</div></div>
        : <div className="px-hi">
          <Cifras L={L} />
          {L.length > 1 && <Mapa L={L} sel={actual?.id ?? 0} elegir={(id) => { setFiltro(''); elegir(id); }} />}
          <Fichas L={L} filtro={filtro} setFiltro={setFiltro} />
          {actual && <Actual e={actual} reciente={reciente} volver={() => reciente && elegir(reciente.id)} meses={d.vigenciaMeses} />}
          {L.length === 1 ? <p className="px-hi__solo"><Icono n="sparkles" /> Este es su primer estudio en este centro.{op.perm.crear && <> <a href={api.rutas.nuevo(p?.id)}>Nuevo estudio</a></>}</p>
            : <Linea L={filtro ? L.filter((e) => e.modalidad === filtro) : L} sel={actual?.id ?? 0} elegir={elegir} meses={d.vigenciaMeses} marcadas={sel}
              marcar={(id, on) => setSel(on ? [...new Set([...sel, id])] : sel.filter((x) => x !== id))} />}
        </div>}
    </Panel>
  );
}

function Cifras({ L }: { L: EstudioLineaPacs[] }) {
  const act = L.filter((e) => e.estado !== 'cancelado');
  const porMod = Object.entries(act.reduce<Record<string, number>>((a, e) => ({ ...a, [e.modalidad]: (a[e.modalidad] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const vig = act.filter((e) => e.informe?.estado === 'final' && (e.informe.dias ?? -1) >= 0).length;
  const pend = act.filter((e) => e.informe?.estado !== 'final' && e.estado !== 'entregado').length;
  return (
    <div className="px-hi__pulse">
      <div><b>{nf(L.length)}</b><small>estudio{L.length === 1 ? '' : 's'}{L.length > 1 ? ` en ${lapsoPacs(L[L.length - 1]!.solicitado, L[0]!.solicitado)}` : ''}</small></div>
      <div><b className="px-hi__mods">{porMod.map(([m, n]) => `${nf(n)} ${m}`).join(' · ') || '—'}</b><small>por modalidad</small></div>
      <div><b>{nf(vig)}</b><small>informe{vig === 1 ? '' : 's'} vigente{vig === 1 ? '' : 's'}</small></div>
      <div className={pend ? 'is-warn' : ''}><b>{nf(pend)}</b><small>por informar</small></div>
    </div>
  );
}

/** Franja con el tiempo real entre estudios (un punto por estudio). */
function Mapa({ L, sel, elegir }: { L: EstudioLineaPacs[]; sel: number; elegir: (id: number) => void }) {
  const t = (e: EstudioLineaPacs) => new Date(`${e.solicitado.slice(0, 10)}T12:00:00`).getTime();
  const min = t(L[L.length - 1]!), rango = Math.max(1, t(L[0]!) - min);
  return (
    <div className="px-mapa" aria-label="Estudios en el tiempo"><span className="px-mapa__eje" />
      {[...L].reverse().map((e) => <button type="button" key={e.id} className={`px-mapa__d${e.id === sel ? ' is-sel' : ''}${e.estado === 'cancelado' ? ' is-can' : ''}`}
        style={{ left: `${(3 + ((t(e) - min) / rango) * 94).toFixed(2)}%`, ['--k' as string]: MODALIDAD_PACS[e.modalidad]?.color }}
        title={`${e.modalidad} · ${e.tipo} · ${fecha(e.solicitado)}`} aria-label={`${e.tipo} del ${fecha(e.solicitado)}`} onClick={() => elegir(e.id)} />)}
      <small className="px-mapa__l">{mesAnio(L[L.length - 1]!.solicitado)}</small><small className="px-mapa__r">{mesAnio(L[0]!.solicitado)}</small>
    </div>
  );
}

function Fichas({ L, filtro, setFiltro }: { L: EstudioLineaPacs[]; filtro: string; setFiltro: (m: ModalidadPacs | '') => void }) {
  const mods = [...new Set(L.map((e) => e.modalidad))];
  if (mods.length < 2) return null;
  return (
    <div className="px-hi__chips" role="toolbar" aria-label="Filtrar por modalidad">
      <button type="button" className={`ck-chip${!filtro ? ' is-on' : ''}`} onClick={() => setFiltro('')}>Todos <b>{nf(L.length)}</b></button>
      {mods.map((m) => <button key={m} type="button" className={`ck-chip${filtro === m ? ' is-on' : ''}`} style={{ ['--k' as string]: MODALIDAD_PACS[m]?.color }}
        onClick={() => setFiltro(filtro === m ? '' : m)}>{m} <b>{nf(L.filter((e) => e.modalidad === m).length)}</b></button>)}
    </div>
  );
}
