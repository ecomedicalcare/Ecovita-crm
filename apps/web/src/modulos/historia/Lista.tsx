import { useEffect, useRef, useState } from 'react';
import type { FilaHc, ListaHc, MedicoHc } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Paginacion, PestanasGoo, Vacio, abrirMenu, fecha, hace, nf, toast } from '@/kit';
import type { FiltrosHc } from './api';
import { pdf } from './api';
import { Avatar, errorDe, nombreDe, sevI, sexoTxt } from './util';
import '@/kit/estilos/modulos/historia.css';

/**
 * Expedientes: pestañas de filtro con su conteo, buscador («/» lo enfoca), médico, orden y la tabla (paciente, alertas,
 * última consulta, próximo control, consultas y acciones). Clic en la fila abre el expediente.
 */
const FILTROS: [string, string, string][] = [
  ['todos', 'Todos', 'folder-heart'], ['mios', 'Mis pacientes', 'user-round-check'], ['borradores', 'Borradores', 'file-pen-line'],
  ['control', 'Control pendiente', 'calendar-clock'], ['alergias', 'Con alergias', 'shield-alert'], ['sin_consulta', 'Sin consultas', 'circle-dashed'],
];
/** Secciones de la lista (app-7 P1): la página las pone justo bajo su encabezado, antes del pulso y de «Atención de hoy». */
export function SeccionesHc({ f, poner, d }: Pick<Props, 'f' | 'poner' | 'd'>) {
  const n = d?.conteos ?? {};
  return (
    <PestanasGoo
      pestanas={FILTROS.map(([v, l, ico]) => ({ valor: v, etiqueta: l, icono: ico, contador: n[v] ?? 0 }))}
      activa={f.filtro} onCambiar={(v) => poner({ filtro: v })} etiqueta="Expedientes" controla="hcLista"
    />
  );
}

interface Props {
  f: FiltrosHc;
  poner: (c: Partial<FiltrosHc>) => void;
  d: ListaHc | undefined;
  cargando: boolean;
  error: string | null;
  recargar: () => void;
  medicos: MedicoHc[];
  perm: { consultar: boolean; pacientes: boolean; agendar: boolean };
  abrir: (r: FilaHc, o?: { nueva?: boolean }) => void;
  irPaciente: (pid: number) => void;
  agendar: (pid: number) => void;
}

export function Lista({ f, poner, d, cargando, error, recargar, medicos, perm, abrir, irPaciente, agendar }: Props) {
  const [q, setQ] = useState(f.q);
  const busca = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 300);
    return () => window.clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === '/' && !/input|textarea|select/i.test((document.activeElement as HTMLElement | null)?.tagName ?? '')) { e.preventDefault(); busca.current?.focus(); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  const mas = (btn: HTMLElement, r: FilaHc) => abrirMenu(btn, [
    { ico: 'folder-open', txt: 'Abrir expediente', fn: () => abrir(r) },
    { ico: 'file-text', txt: 'PDF del expediente', fn: () => void pdf(r.pid).catch((e) => toast('error', errorDe(e))) },
    perm.pacientes && { ico: 'user-round', txt: 'Ver en Pacientes', fn: () => irPaciente(r.pid) },
    perm.agendar && { ico: 'calendar-plus', txt: 'Agendar cita', fn: () => agendar(r.pid) },
  ]);
  return (
    <>
      <section className="ck-apilado" id="hcLista">
        <div className="ck-card ck-filters">
          <div className="ck-search">
            <Icono n="search" />
            <input ref={busca} type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Paciente, cédula, expediente, teléfono o diagnóstico…" autoComplete="off" aria-label="Buscar" />
            <span className="ck-kbd">/</span>
          </div>
          <div className="ck-filters__more">
            <select className="ck-select" value={f.medico || ''} onChange={(e) => poner({ medico: Number(e.target.value) || 0 })} aria-label="Médico">
              <option value="">Todos los médicos</option>
              {medicos.map((m) => <option key={m.id} value={m.id}>{nombreDe(m)}</option>)}
            </select>
            <select className="ck-select" value={f.orden} onChange={(e) => poner({ orden: e.target.value })} aria-label="Ordenar">
              <option value="reciente">Atendidos recientemente</option><option value="nombre">Apellido A → Z</option>
              <option value="control">Próximo control primero</option><option value="nuevo">Expedientes nuevos</option>
            </select>
            <BotonIcono icono="filter-x" etiqueta="Quitar filtros" onClick={() => { setQ(''); poner({ q: '', medico: 0, orden: 'reciente' }); }} />
          </div>
        </div>
        <div className={`ck-card ck-lista${cargando ? ' is-loading' : ''}`} aria-busy={!d}>
          {error && !d ? <Vacio icono="triangle-alert" error titulo="No se pudieron cargar los expedientes" detalle={error} extra={<Boton variante="soft" tamano="sm" icono="refresh-cw" onClick={recargar}>Reintentar</Boton>} />
            : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : !d.rows.length ? (
              <Vacio icono="folder-search" titulo={f.q ? 'Sin resultados' : 'No hay expedientes en esta vista'}
                detalle={f.q ? 'Prueba con otro nombre, cédula o diagnóstico.' : f.filtro === 'mios' ? 'Aquí aparecen los pacientes que has atendido o que tienen citas contigo.' : 'Cambia de pestaña o crea una historia nueva.'} />
            ) : (
              <div className="ck-filas-cont"><div className="ck-filas is-sinchk hc-filas" role="table" aria-label="Expedientes">
                <div className="ck-fila is-cab" role="row">
                  <span role="columnheader">Paciente</span><span role="columnheader">Alertas</span><span role="columnheader">Última consulta</span>
                  <span role="columnheader">Próximo control</span><span role="columnheader" className="c-num">Consultas</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
                </div>
                {d.rows.map((r, i) => <Fila key={r.hc_id} r={r} i={i} consultar={perm.consultar} abrir={abrir} mas={mas} />)}
              </div></div>
            )}
          {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(p) => poner({ p })} />}
        </div>
      </section>
    </>
  );
}

function Fila({ r, i, consultar, abrir, mas }: { r: FilaHc; i: number; consultar: boolean; abrir: Props['abrir']; mas: (b: HTMLElement, r: FilaHc) => void }) {
  const u = r.ultima;
  const sev = r.alergia_max ? sevI(r.alergia_max) : null;
  const alertas = [
    sev && <span key="a" className="ck-tag hc-tag-alg" style={{ ['--k' as string]: sev.c }}><Icono n="shield-alert" /> Alergia {sev.l.toLowerCase()}{r.n_alergias > 1 ? ` · ${r.n_alergias}` : ''}</span>,
    ...r.cronicas.slice(0, 2).map((c) => <span key={c} className="ck-tag ck-tag--viol">{c}</span>),
    r.cronicas.length > 2 && <span key="m" className="ck-tag">+{r.cronicas.length - 2}</span>,
    r.n_meds > 0 && <span key="t" className="ck-tag ck-tag--info"><Icono n="pill" /> {r.n_meds}</span>,
  ].filter(Boolean);
  const sub = [r.edad, sexoTxt(r.sexo), r.documento].filter(Boolean).join(' · ');
  return (
    <div role="row" className="ck-fila is-click" style={{ ['--i' as string]: i, ['--k' as string]: sev ? sev.c : r.control_vencido ? '#ef4444' : 'var(--ck-acc)' }}
      onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) abrir(r); }}>
      <div className="ck-fila__main ck-rec"><Avatar p={r} />
        <div className="ck-rec__t">
          <span className="ck-rec__name">{nombreDe(r)}</span>
          <span className="ck-rec__sub"><span className="ck-code">{r.expediente}</span> {sub}{r.tipo_sangre && <> · <span className="hc-blood"><Icono n="droplet" />{r.tipo_sangre}</span></>}</span>
        </div>
      </div>
      <div><span className="ck-fila__lbl">Alertas</span><div className="hc-tagwrap">{alertas.length ? alertas : <span className="ck-muted">—</span>}</div></div>
      <div><span className="ck-fila__lbl">Última consulta</span>
        {u ? (
          <div className="ck-when">
            <b className="hc-dxline">{u.dx || (u.estado === 'borrador' ? 'Consulta en curso' : 'Sin diagnóstico')}{u.cie10 && <> <span className="ck-code">{u.cie10}</span></>}</b>
            <small>{fecha(u.fecha)} · {hace(u.fecha)}{u.medico ? ` · ${u.medico}` : ''}</small>
            {r.n_borradores > 0 && <small><span className="ck-tag ck-tag--warn"><Icono n="file-pen-line" /> Borrador</span></small>}
          </div>
        ) : <span className="ck-muted">Sin consultas</span>}
      </div>
      <div><span className="ck-fila__lbl">Próximo control</span>
        {r.proximo_control ? (
          <div className="ck-when"><b>{fecha(r.proximo_control)}</b><small><span className={`ck-tag ck-tag--${r.control_vencido ? 'danger' : 'info'}`}>{r.control_vencido ? 'Vencido' : hace(r.proximo_control)}</span></small></div>
        ) : <span className="ck-muted">—</span>}
      </div>
      <div className="c-num"><span className="ck-fila__lbl">Consultas</span><b className="hc-ncons">{nf(r.n_consultas)}</b></div>
      <div className="ck-fila__acts">
          {consultar && <BotonIcono icono="stethoscope" tono="ok" etiqueta="Nueva consulta" onClick={() => abrir(r, { nueva: true })} />}
          <BotonIcono icono="folder-open" etiqueta="Abrir expediente" onClick={() => abrir(r)} />
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => mas(e.currentTarget, r)} />
      </div>
    </div>
  );
}
