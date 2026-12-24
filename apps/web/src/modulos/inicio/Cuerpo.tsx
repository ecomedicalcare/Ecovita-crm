import { useNavigate } from 'react-router-dom';
import type { AgendaDash, DatosDash, KpiRep } from '@ecovita/shared';
import { Alternar, Boton, Icono, TarjetaCifra, cambioCifra, nf, moneyCorto, Tarjeta } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { cn } from '@/lib/utils';
import { FalloBloque } from './Estados';
import { GraficaCalor, GraficaPrincipal } from './Graficas';
import { oculto } from './usePanel';
import { BAJA, BALA_PISTA, CITA, CITA_T, estadoCita, HOY_CIFRAS, PRINCIPAL, PULSO, SUBE, TARJETA, TARJETA_CAB, TARJETA_ICO, TARJETA_TIT, VACIO } from './clases';

/**
 * Capa «Cómo vamos» (plan §1).
 * Sin «Ver gráficos» solo se ven los KPIs (plan §3). Las gráficas de barras y de calor llevan 2D · 3D y burbuja (§1i).
 */
const valor = (k: KpiRep, privado: boolean) => k.fmt === 'money' ? oculto(privado, moneyCorto(k.v)) : k.fmt === 'pct' ? `${nf(k.v, 1)} %` : nf(k.v);
const ESTADO: Record<string, string> = { pendiente: 'Pendiente', confirmada: 'Confirmada', 'en-sala': 'En sala', en_sala: 'En sala', en_atencion: 'En atención', completada: 'Completada', cancelada: 'Cancelada', no_show: 'No asistió' };
const cambio = (k: KpiRep) => (k.delta === null ? undefined : k.inv ? -k.delta : k.delta);

type ItemPulso = { t: string; k: KpiRep; i: string; sub?: string; url: string; pts?: boolean };

export function Pulso({ d, privado }: { d: DatosDash; privado: boolean }) {
  const ir = useNavigate();
  const K = d.kpis, fi = d.finanzas?.ok ? d.finanzas.d : null, ag = d.agenda?.ok ? d.agenda.d : null;
  const dinero = '/reportes', $ = (v: number) => oculto(privado, moneyCorto(v));
  // Asistencia: completadas / (completadas + no asistió); su variación en puntos (352)
  const asis = (e?: { completada: number; no_show: number }) => (e && e.completada + e.no_show > 0 ? Math.round((e.completada / (e.completada + e.no_show)) * 1000) / 10 : null);
  const aV = asis(ag?.citas.estados), aP = asis(ag?.citas.estados_prev);
  const web = ag?.citas.origen.find((o) => o.k === 'web')?.n ?? 0, cobros = fi?.metodos.reduce((x, m) => x + m.n, 0) ?? 0;
  const lista: (ItemPulso | null)[] = [
    K.ingresos ? { t: 'Ingresos', k: K.ingresos, i: 'coins', url: dinero, sub: `${nf(cobros)} cobros${fi?.descuentos ? ` · descuentos ${$(fi.descuentos)}` : ''}` } : null,
    K.utilidad ? { t: 'Neto del período', k: K.utilidad, i: 'scale', url: dinero, sub: K.gastos ? `Gastos ${$(K.gastos.v)}` : undefined } : null,
    K.citas ? { t: 'Citas', k: K.citas, i: 'calendar-days', url: '/agenda', sub: K.citas.v ? `${nf(web)} por la web (${nf((web / K.citas.v) * 100, 0)} %)` : undefined } : null,
    aV !== null ? { t: 'Asistencia', k: { v: aV, prev: aP, delta: aP === null ? null : Math.round((aV - aP) * 10) / 10, serie: K.asistencia?.serie ?? null, fmt: 'pct', inv: false },
      i: 'badge-check', url: '/agenda', pts: true, sub: ag ? `Inasistencia ${nf(ag.inasistencia.v, 1)} %` : undefined } : null,
  ];
  // Relleno si faltan: Disponible → Promedio por cobro → el primer KPI de un módulo
  const relleno: (ItemPulso | null)[] = [
    fi?.disponible ? { t: 'Disponible', k: { v: fi.disponible.total, prev: null, delta: null, serie: null, fmt: 'money', inv: false }, i: 'landmark', url: '/contabilidad',
      sub: `Cajas ${$(fi.disponible.cajas)} · bancos ${$(fi.disponible.bancos)}` } : null,
    K.ticket ? { t: 'Promedio por cobro', k: K.ticket, i: 'banknote', url: '/reportes' } : null,
    ...(d.modulos?.ok ? d.modulos.d.flatMap((m) => m.kpis.slice(0, 1).filter((x) => x.v !== null).map((x): ItemPulso =>
      ({ t: `${m.titulo} · ${x.label}`, k: { v: x.v!, prev: null, delta: x.delta, serie: m.serie, fmt: x.fmt === 'dec' ? 'num' : x.fmt, inv: false }, i: m.icono, url: x.url ?? m.url }))) : []),
  ];
  const ver = [...lista, ...relleno].filter((x): x is ItemPulso => !!x).slice(0, 4);
  // Bullet chart (Stephen Few) para los indicadores con meta (Configuraciones › Metas del panel)
  const inas = d.agenda?.ok ? d.agenda.d.inasistencia.v : null, ing = K.ingresos?.v ?? null;
  const balas = [
    d.metas.inasistencia && inas !== null && <Bala key="i" titulo="Inasistencia" valor={inas} meta={d.metas.inasistencia} max={Math.max(d.metas.inasistencia * 3, inas * 1.2)} unidad="%" menosEsMejor />,
    d.metas.ingreso_mes && ing !== null && d.rango.id === 'mes' && <Bala key="m" titulo="Ingreso del mes" valor={ing} meta={d.metas.ingreso_mes} max={Math.max(d.metas.ingreso_mes * 1.2, ing)}
      unidad="RD$" privado={privado} />,
  ].filter(Boolean);
  if (!ver.length && !balas.length) return null;
  return (
    <section className={PULSO} aria-label="Pulso del período">
      {ver.map((x) => <TarjetaCifra key={x.t} grande c={{ etiqueta: x.t, valor: valor(x.k, privado), icono: x.i, nota: x.sub, titulo: `Abrir ${x.t}`,
        serie: d.permisos.graficos ? x.k.serie ?? undefined : undefined, cambio: cambioCifra(cambio(x.k), { unidad: x.pts ? ' pts' : '%' }), onClick: () => ir(x.url) }} />)}
      {balas}
    </section>
  );
}

export function Principal({ d, privado, uid, onMios }: { d: DatosDash; privado: boolean; uid: number; onMios: (mias: boolean) => void }) {
  const ag = d.agenda;
  if (!ag && !d.finanzas) return null;
  return (
    <div className={PRINCIPAL}>
      {ag && !ag.ok ? <FalloBloque titulo="Citas por día" error={ag.error} /> : d.permisos.graficos && <GraficaPrincipal d={d} uid={uid} privado={privado} />}
      {ag?.ok && <Hoy a={ag.d} d={d} privado={privado} onMios={onMios} junto={d.permisos.graficos} />}
    </div>
  );
}

/** `junto`: va al lado de la gráfica principal, que fija el alto de la fila. */
function Hoy({ a, d, privado, onMios, junto }: { a: AgendaDash; d: DatosDash; privado: boolean; onMios: (mias: boolean) => void; junto: boolean }) {
  const ir = useNavigate(), { puede } = useAuth();
  const fi = d.finanzas?.ok ? d.finanzas.d : null;
  return (
    <Tarjeta libre como="article" clase={cn(TARJETA, junto && 'alto-fila scroll-fino')}>
      <header className={TARJETA_CAB}>
        <span className={TARJETA_ICO}><Icono n="sun" /></span>
        <div className={TARJETA_TIT}><h3>{d.mios.activo ? 'Mi día' : 'Hoy'}</h3><p>{d.mios.activo ? 'Tus citas' : 'Próximas citas'} · toca una para abrirla</p></div>
        {d.mios.disponible && <Alternar etiqueta="De quién son las citas" valor={d.mios.activo ? 'mias' : 'todas'} onCambiar={(v) => onMios(v === 'mias')}
          opciones={[{ valor: 'mias', etiqueta: 'Mías' }, { valor: 'todas', etiqueta: 'Todas' }]} />}
        {puede('puede_ver_citas') && <Boton variante="ghost" tamano="sm" icono="arrow-right" onClick={() => ir('/agenda')}>Abrir la agenda</Boton>}
      </header>
      <div className={HOY_CIFRAS}>
        <div><b>{nf(a.hoy.total)}</b><span>citas hoy</span></div>
        <div><b>{nf(a.hoy.por_atender)}</b><span>por atender</span></div>
        {fi && <div><b>{oculto(privado, moneyCorto(fi.hoy.v))}</b><span>cobrado hoy{fi.hoy.delta !== null && !privado &&
          <em className={fi.hoy.delta >= 0 ? SUBE : BAJA}> {fi.hoy.delta >= 0 ? '+' : ''}{nf(fi.hoy.delta, 1)} % frente a ayer</em>}</span></div>}
      </div>
      {fi && fi.proyectado.n > 0 && <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5 [&_svg]:flex-none"><Icono n="calendar-clock" />Próximos 30 días: {fi.proyectado.n === 1 ? '1 cita agendada' : `${nf(fi.proyectado.n)} citas agendadas`} por {oculto(privado, moneyCorto(fi.proyectado.t))}</p>}
      {a.proximas.length ? (
        <ol className="m-0 grid list-none gap-1 p-0">
          {a.proximas.map((c) => {
            const f = new Date(c.fecha), esHoy = c.fecha.slice(0, 10) === d.rango.hoy;
            return (
              <li key={c.id}>
                <button type="button" className={CITA} disabled={!puede('puede_ver_citas')} onClick={() => ir(`/agenda?cita=${c.id}`)}>
                  <b>{f.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}<small>{esHoy ? 'hoy' : f.toLocaleDateString('es-DO', { day: 'numeric', month: 'short' })}</small></b>
                  <span className={CITA_T}><strong>{oculto(privado, c.paciente, 'nombre')}</strong><small>{c.estudio}</small></span>
                  <span className={estadoCita(c.estado)}>{ESTADO[c.estado] ?? c.estado.replace(/[-_]/g, ' ')}</span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : <p className={VACIO}><Icono n="calendar-check" />No hay citas próximas por atender.</p>}
      {!!a.riesgo.length && (
        <div className="grid gap-2 border-t border-border pt-2">
          <h4 className="m-0 flex flex-wrap items-center gap-1.5 text-sm font-extrabold text-foreground [&_svg]:size-4 [&_svg]:text-aviso [&_small]:font-semibold [&_small]:text-muted-foreground"><Icono n="phone" />Mañana: llamar primero <small>riesgo de no venir</small></h4>
          <ul className="m-0 grid list-none gap-1 p-0">
            {a.riesgo.map((r) => (
              <li key={r.id}>
                <button type="button" className={CITA} onClick={() => ir(`/agenda?cita=${r.id}`)}>
                  <b>{new Date(r.fecha).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}</b>
                  <span className={CITA_T}><strong>{oculto(privado, r.paciente, 'nombre')}</strong><small>{r.motivo}</small></span>
                  <span className={estadoCita(r.nivel === 'alto' ? 'alto' : 'pendiente')}>{r.nivel === 'alto' ? 'Riesgo alto' : 'Riesgo medio'}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Tarjeta>
  );
}

export function Calor({ d, uid }: { d: DatosDash; uid: number }) {
  if (d.agenda && !d.agenda.ok) return <FalloBloque titulo="Mapa de calor" error={d.agenda.error} />;
  return d.permisos.graficos ? <GraficaCalor d={d} uid={uid} /> : null;
}

/** Bullet chart: la barra del valor, la meta como marca y los rangos bueno / regular detrás; dice cuánto falta. */
function Bala({ titulo, valor, meta, max, unidad, menosEsMejor, privado = false }: { titulo: string; valor: number; meta: number; max: number; unidad: string; menosEsMejor?: boolean; privado?: boolean }) {
  const pct = (x: number) => `${Math.min(100, (x / max) * 100)}%`, ok = menosEsMejor ? valor <= meta : valor >= meta;
  const fmtv = (x: number) => (unidad === 'RD$' ? oculto(privado, moneyCorto(x)) : `${nf(x, 1)} ${unidad}`);
  const dif = menosEsMejor ? valor - meta : meta - valor;
  return (
    <TarjetaCifra grande c={{ icono: 'target', etiqueta: titulo, valor: fmtv(valor),
      cambio: { texto: ok ? 'Meta cumplida' : menosEsMejor ? `${nf(dif, 1)} pts sobre la meta` : `Faltan ${fmtv(dif)}`, tono: ok ? 'sube' : 'baja' } }}>
      {/* SVG: los anchos salen del dato sin estilo en línea; en px, 14 de alto como la pista de antes. */}
      <svg className={BALA_PISTA} role="img" aria-label={`${titulo}: ${fmtv(valor)}; meta ${fmtv(meta)}`}>
        <rect className={menosEsMejor ? 'fill-ok/22' : 'fill-aviso/22'} width={pct(meta)} height="100%" />
        <rect className="fill-foreground" y="4" width={pct(valor)} height="6" rx="2" />
        <svg x={pct(meta)} overflow="visible"><rect className="fill-primary" x="-2" y="1" width="3" height="12" rx="1" /></svg>
      </svg>
      <small className="flex justify-between text-2xs text-muted-foreground"><span>0</span><span>Meta {fmtv(meta)}</span></small>
    </TarjetaCifra>
  );
}
