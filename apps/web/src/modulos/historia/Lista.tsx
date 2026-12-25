import { useEffect, useRef, useState } from 'react';
import type { FilaHc, ListaHc, MedicoHc } from '@ecovita/shared';
import { Apilado, BarraLista, Boton, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila as FilaKit, Icono, Lista as ListaKit, Paginacion, PestanasGoo, Tabla, Vacio, abrirMenu, fecha, hace, nf, toast } from '@/kit';
import { Seleccion } from '@/components/ecognia/Campos';
import { Insignia } from '@/components/ecognia/Insignias';
import type { FiltrosHc } from './api';
import { pdf } from './api';
import { Avatar, errorDe, nombreDe, sevI, sexoTxt } from './util';
import { ROJO_CLARO, VIOLETA } from './colores';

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
  const quitar = () => { setQ(''); poner({ q: '', medico: 0, orden: 'reciente' }); };
  return (
    <Apilado como="section" id="hcLista" aria-label="Expedientes">
      <ListaKit etiqueta="Lista de expedientes">
        <BarraLista>
          <Buscador refEntrada={busca} valor={q} onCambiar={setQ} tecla="/" etiqueta="Buscar expedientes" placeholder="Paciente, cédula, expediente, teléfono o diagnóstico…" />
          <Seleccion aria-label="Médico" className="sm:w-56" valor={String(f.medico || '')} onCambiar={(v) => poner({ medico: Number(v) || 0 })}
            opciones={[{ valor: '', etiqueta: 'Todos los médicos' }, ...medicos.map((m) => ({ valor: String(m.id), etiqueta: nombreDe(m) }))]} />
          <Seleccion aria-label="Ordenar" className="sm:w-56" valor={f.orden} onCambiar={(v) => poner({ orden: v })} opciones={ORDEN} />
          <BotonIcono icono="filter-x" etiqueta="Quitar filtros" onClick={quitar} />
        </BarraLista>
        <div className={cargando ? 'opacity-60 transition-opacity' : undefined} aria-busy={!d || cargando}>
          {error && !d ? <Vacio icono="triangle-alert" error titulo="No se pudieron cargar los expedientes" detalle={error} extra={<Boton variante="soft" tamano="sm" icono="refresh-cw" onClick={recargar}>Reintentar</Boton>} />
            : !d ? <div className="min-h-svh"><Cargando n={3} /></div>
            : !d.rows.length ? (
              <Vacio icono="folder-search" titulo={f.q ? 'Sin resultados' : 'No hay expedientes en esta vista'}
                detalle={f.q ? 'Prueba con otro nombre, cédula o diagnóstico.' : f.filtro === 'mios' ? 'Aquí aparecen los pacientes que has atendido o que tienen citas contigo.' : 'Cambia de pestaña o crea una historia nueva.'}
                extra={f.q || f.medico ? <Boton variante="soft" tamano="sm" icono="filter-x" onClick={quitar}>Limpiar filtros</Boton> : undefined} />
            ) : (
              <Tabla etiqueta="Expedientes" cols={COLS} cabeceras={['Paciente', 'Alertas', 'Última consulta', 'Próximo control', { texto: 'Consultas', num: true }]}
                paginacion={<Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(p) => poner({ p })} />}>
                {d.rows.map((r) => <Fila key={r.hc_id} r={r} consultar={perm.consultar} abrir={abrir} mas={mas} />)}
              </Tabla>
            )}
        </div>
      </ListaKit>
    </Apilado>
  );
}

const ORDEN = [{ valor: 'reciente', etiqueta: 'Atendidos recientemente' }, { valor: 'nombre', etiqueta: 'Apellido A → Z' },
  { valor: 'control', etiqueta: 'Próximo control primero' }, { valor: 'nuevo', etiqueta: 'Expedientes nuevos' }];
/** Columnas de la tabla en escritorio: paciente, alertas, última consulta, próximo control, consultas y acciones. */
const COLS = 'minmax(14rem, 1.6fr) minmax(0, 1.1fr) minmax(0, 1.4fr) minmax(8rem, .8fr) 5.5rem 7.4rem';

function Fila({ r, consultar, abrir, mas }: { r: FilaHc; consultar: boolean; abrir: Props['abrir']; mas: (b: HTMLElement, r: FilaHc) => void }) {
  const u = r.ultima;
  const sev = r.alergia_max ? sevI(r.alergia_max) : null;
  const alertas = [
    sev && <Insignia key="a" color={sev.c} icono="shield-alert" className="font-extrabold">Alergia {sev.l.toLowerCase()}{r.n_alergias > 1 ? ` · ${r.n_alergias}` : ''}</Insignia>,
    ...r.cronicas.slice(0, 2).map((c) => <Insignia key={c} color={VIOLETA}>{c}</Insignia>),
    r.cronicas.length > 2 && <Insignia key="m">+{r.cronicas.length - 2}</Insignia>,
    r.n_meds > 0 && <Insignia key="t" tono="info" icono="pill">{r.n_meds}</Insignia>,
  ].filter(Boolean);
  const sub = [r.edad, sexoTxt(r.sexo), r.documento].filter(Boolean).join(' · ');
  return (
    <FilaKit color={sev ? sev.c : r.control_vencido ? ROJO_CLARO : 'var(--ck-acc)'} onAbrir={() => abrir(r)}>
      <CeldaPrincipal inicio={<Avatar p={r} />} nombre={nombreDe(r)} onAbrir={() => abrir(r)}
        detalle={<><Codigo>{r.expediente}</Codigo> {sub}{r.tipo_sangre && <> · <span className="inline-flex items-center gap-0.5 font-extrabold text-destructive-texto"><Icono n="droplet" />{r.tipo_sangre}</span></>}</>} />
      <Celda etiqueta="Alertas"><div className="flex max-w-64 flex-wrap gap-1">{alertas.length ? alertas : <span className="text-muted-foreground">—</span>}</div></Celda>
      <Celda etiqueta="Última consulta">
        {u ? (
          <div className="flex min-w-0 flex-col gap-0.5">
            <b className="max-w-80 text-sm leading-snug">{u.dx || (u.estado === 'borrador' ? 'Consulta en curso' : 'Sin diagnóstico')}{u.cie10 && <> <Codigo>{u.cie10}</Codigo></>}</b>
            <small className="text-xs text-muted-foreground">{fecha(u.fecha)} · {hace(u.fecha)}{u.medico ? ` · ${u.medico}` : ''}</small>
            {r.n_borradores > 0 && <span><Insignia tono="aviso" icono="file-pen-line">Borrador</Insignia></span>}
          </div>
        ) : <span className="text-muted-foreground">Sin consultas</span>}
      </Celda>
      <Celda etiqueta="Próximo control">
        {r.proximo_control ? (
          <div className="flex flex-col gap-0.5"><b>{fecha(r.proximo_control)}</b><span><Insignia tono={r.control_vencido ? 'peligro' : 'info'}>{r.control_vencido ? 'Vencido' : hace(r.proximo_control)}</Insignia></span></div>
        ) : <span className="text-muted-foreground">—</span>}
      </Celda>
      <Celda etiqueta="Consultas" num><b className="text-base tabular-nums">{nf(r.n_consultas)}</b></Celda>
      <CeldaAcciones>
        {consultar && <BotonIcono icono="stethoscope" tono="ok" etiqueta="Nueva consulta" onClick={() => abrir(r, { nueva: true })} />}
        <BotonIcono icono="folder-open" etiqueta="Abrir expediente" onClick={() => abrir(r)} />
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => mas(e.currentTarget, r)} />
      </CeldaAcciones>
    </FilaKit>
  );
}
