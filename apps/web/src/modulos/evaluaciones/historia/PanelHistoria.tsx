import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { EvalLinea, OpcionesEval } from '@ecovita/shared';
import { Boton, Icono, Panel, fecha, hace, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { EVOL, ESTADO, colorEval, documento, drTxt, lapso, mesAnio, nombre, urlConsentimiento } from '../util';
import { Actual, Pie } from './Actual';
import './historia.css';
import { menuPdf } from '../pdf/acciones';

/**
 * Panel lateral «Historia de evaluaciones» (RONDA 43, como «Historia de imágenes» de PACS): la evaluación elegida arriba,
 * cifras del paciente, franja con el tiempo real entre evaluaciones y la línea de tiempo por año con sus notas y estudios.
 * Flechas ↑/↓ recorren la línea; Enter la elige.
 */
export interface PedidoHistoria { pid: number; evalId: number | null; nombre: string }

export function PanelHistoria({ pedido, op, onCerrar }: { pedido: PedidoHistoria | null; op: OpcionesEval; onCerrar: () => void }) {
  const k = pedido ? api.claveLinea(pedido.pid) : '';
  const { datos: d, error, recargar } = useConsulta(k, () => api.linea(k), { activa: !!pedido });
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => { setSel(pedido?.evalId ?? null); }, [pedido]);
  const L = d?.evaluaciones ?? [];
  const actual = L.find((e) => e.id === sel) ?? L[0] ?? null;
  const reciente = L.find((e) => e.estado !== 'anulado') ?? L[0] ?? null;
  const p = d?.paciente;
  const meta = p && <>
    {documento(p) && <span><Icono n="id-card" /> {documento(p)}</span>}
    <span><Icono n="user-round" /> {p.edad != null ? `${p.edad} años` : 'Edad —'} · {p.sexo === 'F' || p.sexo === 'M' ? p.sexo : '—'}</span>
    {p.telefono && <span><Icono n="phone" /> {p.telefono}</span>}
  </>;
  const elegir = (id: number) => { setSel(id); document.querySelector('.em-drawer .ck-drawer__body')?.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (
    <Panel abierto={!!pedido} onCerrar={onCerrar} antetitulo="Historia de evaluaciones" iconoAntetitulo="history" nombre={p ? nombre(p) : pedido?.nombre ?? 'Paciente'}
      meta={meta} ancho className="em-drawer" acento={actual ? colorEval(actual) : undefined}
      pie={actual && <Pie e={actual} crear={op.perm.crear} cons={actual.estado === 'finalizado' ? urlConsentimiento(actual, p?.id ?? 0, op) : null} />}>
      {error ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo cargar la historia</div>
        <div className="ck-empty__s">{String(error)}</div><Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={recargar}>Reintentar</Boton></div>
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !L.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="stethoscope" /></div><div className="ck-empty__t">Sin evaluaciones activas</div>
          <div className="ck-empty__s">Las de este paciente están en la papelera.</div></div>
        : <div className="em-hi">
          <Cifras L={L} />
          {L.length > 1 && <Mapa L={L} sel={actual?.id ?? 0} elegir={elegir} />}
          {actual && <Actual e={actual} reciente={reciente} volver={() => reciente && elegir(reciente.id)} op={op} />}
          {L.length === 1 ? <p className="em-hi__solo"><Icono n="sparkles" /> Esta es su primera evaluación en este centro.</p> : <Linea L={L} sel={actual?.id ?? 0} elegir={elegir} />}
        </div>}
    </Panel>
  );
}

function Cifras({ L }: { L: EvalLinea[] }) {
  const vig = L.filter((e) => e.estado === 'finalizado' && e.dias_restantes !== null && e.dias_restantes >= 0).length;
  const nN = L.reduce((t, e) => t + e.notas.length, 0), nA = L.reduce((t, e) => t + e.archivos.length, 0);
  return (
    <div className="em-hi__pulse">
      <div><b>{nf(L.length)}</b><small>{L.length === 1 ? 'evaluación' : 'evaluaciones'}{L.length > 1 ? ` en ${lapso(L[L.length - 1]!.creado, L[0]!.creado)}` : ''}</small></div>
      <div className={vig ? 'is-ok' : ''}><b>{nf(vig)}</b><small>vigente{vig === 1 ? '' : 's'}</small></div>
      <div><b>{nf(nN)}</b><small>nota{nN === 1 ? '' : 's'} de evolución</small></div>
      <div><b>{nf(nA)}</b><small>estudio{nA === 1 ? '' : 's'} cargado{nA === 1 ? '' : 's'}</small></div>
    </div>
  );
}

/** Franja con el tiempo real entre evaluaciones (un punto por evaluación). */
function Mapa({ L, sel, elegir }: { L: EvalLinea[]; sel: number; elegir: (id: number) => void }) {
  const t = (e: EvalLinea) => new Date(`${e.creado.slice(0, 10)}T12:00:00`).getTime();
  const min = t(L[L.length - 1]!), rango = Math.max(1, t(L[0]!) - min);
  return (
    <div className="em-mapa" aria-label="Evaluaciones en el tiempo"><span className="em-mapa__eje" />
      {[...L].reverse().map((e) => <button type="button" key={e.id} className={`em-mapa__d${e.id === sel ? ' is-sel' : ''}${e.estado === 'anulado' ? ' is-can' : ''}`}
        style={{ left: `${(3 + ((t(e) - min) / rango) * 94).toFixed(2)}%`, ['--k' as string]: colorEval(e) }} title={`${e.codigo} · ${fecha(e.creado)}`}
        aria-label={`Evaluación del ${fecha(e.creado)}`} onClick={() => elegir(e.id)} />)}
      <small className="em-mapa__l">{mesAnio(L[L.length - 1]!.creado)}</small><small className="em-mapa__r">{mesAnio(L[0]!.creado)}</small>
    </div>
  );
}

function Linea({ L, sel, elegir }: { L: EvalLinea[]; sel: number; elegir: (id: number) => void }) {
  const anios = [...new Set(L.map((e) => e.creado.slice(0, 4)))];
  const tecla = (ev: React.KeyboardEvent<HTMLLIElement>, id: number) => {
    if (ev.key === 'Enter' && ev.target === ev.currentTarget) { ev.preventDefault(); elegir(id); return; }
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    const todos = [...document.querySelectorAll<HTMLElement>('.em-tl__node')], i = todos.indexOf(ev.currentTarget);
    const s = todos[i + (ev.key === 'ArrowDown' ? 1 : -1)];
    if (s) { ev.preventDefault(); s.focus(); }
  };
  return (
    <div><h4 className="em-hi__h"><Icono n="git-commit-vertical" /> Línea de tiempo</h4>
      {anios.map((a) => { const de = L.filter((e) => e.creado.startsWith(a)); return (
        <div key={a}><div className="em-tl__year">{a}</div>
          <ol className="em-tl" aria-label={`Evaluaciones de ${a}`}>
            {de.map((e, i) => { const on = e.id === sel, est = ESTADO[e.estado], sig = de[i + 1]; return [
              <li key={e.id} className={`em-tl__node${on ? ' is-on' : ''}${e.estado === 'anulado' ? ' is-anulado' : ''}`} style={{ ['--k' as string]: colorEval(e) }}
                tabIndex={on ? 0 : -1} aria-current={on} onKeyDown={(ev) => tecla(ev, e.id)} onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button')) elegir(e.id); }}>
                <span className={`em-tl__pt ${e.estado === 'anulado' ? 'is-can' : e.estado === 'finalizado' ? 'is-full' : 'is-half'}`} aria-hidden="true" />
                <div className="em-tl__card">
                  <div className="em-tl__h"><span>{fecha(e.creado)} · {hace(e.creado)}</span><span className={`ck-tag ck-tag--${est[1]}`}>{est[0]}</span></div>
                  <div className="em-tl__t"><span className="ck-code">{e.codigo || `#${e.id}`}</span> <b>{e.empresa ?? 'Particular'}</b></div>
                  <div className="em-tl__d">{e.medico ? <><Icono n="stethoscope" /> {drTxt(e.medico, e.medico_sexo)}</> : <span className="ck-muted"><Icono n="user-round" /> Médico del sistema</span>}
                    {e.dias_restantes !== null && e.estado === 'finalizado' && <> · <Icono n="timer" /> {e.dias_restantes < 0 ? 'vencida' : `${nf(e.dias_restantes)} días`}</>}</div>
                  {e.conclusion && <p className="em-tl__q">«{e.conclusion}»</p>}
                  {(e.notas.length > 0 || e.archivos.length > 0) && <ul className="em-tl__subs">
                    {e.notas.slice(0, 3).map((n) => { const ev = EVOL[n.evolucion]; return <li key={n.id} className="em-tl__sub"><Icono n="notebook-pen" /> <b>{n.codigo || 'Nota'}</b> · {fecha(n.fecha)}{ev && <> <span className={`ck-tag ck-tag--${ev[1]}`}>{ev[0]}</span></>}</li>; })}
                    {e.notas.length > 3 && <li className="em-tl__sub ck-muted">+{nf(e.notas.length - 3)} nota(s) más</li>}
                    {e.archivos.length > 0 && <li className="em-tl__sub"><Icono n="folder-heart" /> {nf(e.archivos.length)} estudio{e.archivos.length === 1 ? '' : 's'} · último {fecha(e.archivos[0]!.fecha)}</li>}
                  </ul>}
                  <div className="em-tl__acts">
                    {!on && <button type="button" className="ck-btn ck-btn--soft ck-btn--xs" onClick={() => elegir(e.id)}><Icono n="eye" /> Ver aquí</button>}
                    <Link className="ck-btn ck-btn--ghost ck-btn--xs" to={api.crm.ver(e.id)}><Icono n="arrow-right" /> Abrir</Link>
                    {e.estado === 'finalizado' && <button type="button" className="ck-btn ck-btn--ghost ck-btn--xs" onClick={(ev) => menuPdf(ev.currentTarget, e.id)}><Icono n="file-text" /> PDF</button>}
                  </div>
                </div>
              </li>,
              sig && <li key={`g${e.id}`} className="em-tl__gap" aria-hidden="true"><Icono n="arrow-up" /> {lapso(sig.creado, e.creado)} después</li>,
            ]; })}
          </ol>
        </div>); })}
    </div>
  );
}
