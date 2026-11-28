import { useNavigate } from 'react-router-dom';
import type { AgendaDash, DatosDash, KpiRep } from '@ecovita/shared';
import { Alternar, Icono, KpiChispa, nf } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { FalloBloque } from './Estados';
import { GraficaCalor, GraficaPrincipal } from './Graficas';
import { oculto } from './usePanel';

/**
 * Capa «Cómo vamos» (plan §1; dashboard.js › renderPulso, renderPrincipal, renderHoy y renderCalor del PHP).
 * Sin «Ver gráficos» solo se ven los KPIs (plan §3). Las gráficas de barras y de calor llevan 2D · 3D y burbuja (§1i).
 */
const valor = (k: KpiRep, privado: boolean) => k.fmt === 'money' ? oculto(privado, `RD$ ${nf(k.v, 0)}`) : k.fmt === 'pct' ? `${nf(k.v, 1)} %` : nf(k.v);
const cambio = (k: KpiRep) => (k.delta === null ? undefined : k.inv ? -k.delta : k.delta);

export function Pulso({ d, privado }: { d: DatosDash; privado: boolean }) {
  const K = d.kpis, lista: [string, KpiRep | undefined, string][] = [
    ['Ingresos', K.ingresos, 'coins'], ['Flujo neto', K.utilidad, 'scale'], ['Citas', K.citas, 'calendar-days'],
    ['Asistencia', K.asistencia, 'badge-check'], ['Ticket promedio', K.ticket, 'banknote'], ['Pacientes atendidos', K.atendidos, 'users'],
  ];
  const ver = lista.filter((x): x is [string, KpiRep, string] => !!x[1]).slice(0, 4);
  // Bullet chart (Stephen Few) para los indicadores con meta (Configuraciones › Metas del panel)
  const inas = d.agenda?.ok ? d.agenda.d.inasistencia.v : null, ing = K.ingresos?.v ?? null;
  const balas = [
    d.metas.inasistencia && inas !== null && <Bala key="i" titulo="Inasistencia" valor={inas} meta={d.metas.inasistencia} max={Math.max(d.metas.inasistencia * 3, inas * 1.2)} unidad="%" menosEsMejor />,
    d.metas.ingreso_mes && ing !== null && d.rango.id === 'mes' && <Bala key="m" titulo="Ingreso del mes" valor={ing} meta={d.metas.ingreso_mes} max={Math.max(d.metas.ingreso_mes * 1.2, ing)}
      unidad="RD$" privado={privado} />,
  ].filter(Boolean);
  if (!ver.length && !balas.length) return null;
  return (
    <section className="dsh-pulso" aria-label="Pulso del período">
      {ver.map(([t, k, i]) => <KpiChispa key={t} etiqueta={t} valor={valor(k, privado)} serie={d.permisos.graficos ? k.serie ?? [] : []} cambio={cambio(k)}
        sufijoCambio={k.fmt === 'pct' ? ' pts' : ''} icono={i} />)}
      {balas}
    </section>
  );
}

export function Principal({ d, privado, uid, onMios }: { d: DatosDash; privado: boolean; uid: number; onMios: (mias: boolean) => void }) {
  const ag = d.agenda;
  if (!ag && !d.finanzas) return null;
  return (
    <div className="dsh-principal">
      {ag && !ag.ok ? <FalloBloque titulo="Citas por día" error={ag.error} /> : d.permisos.graficos && <GraficaPrincipal d={d} uid={uid} privado={privado} />}
      {ag?.ok && <Hoy a={ag.d} d={d} privado={privado} onMios={onMios} />}
    </div>
  );
}

function Hoy({ a, d, privado, onMios }: { a: AgendaDash; d: DatosDash; privado: boolean; onMios: (mias: boolean) => void }) {
  const ir = useNavigate(), { puede } = useAuth();
  const fi = d.finanzas?.ok ? d.finanzas.d : null;
  return (
    <article className="ck-card dsh-hoy">
      <header className="dsh-tarjeta__cab">
        <span className="dsh-tarjeta__ico"><Icono n="sun" /></span>
        <div className="dsh-tarjeta__tit"><h3>{d.mios.activo ? 'Mi día' : 'Hoy'}</h3><p>{d.mios.activo ? 'Tus citas' : 'Próximas citas'} · toca una para abrirla</p></div>
        {d.mios.disponible && <Alternar etiqueta="De quién son las citas" valor={d.mios.activo ? 'mias' : 'todas'} onCambiar={(v) => onMios(v === 'mias')}
          opciones={[{ valor: 'mias', etiqueta: 'Mías' }, { valor: 'todas', etiqueta: 'Todas' }]} />}
      </header>
      <div className="dsh-hoy__cifras">
        <div><b>{nf(a.hoy.total)}</b><span>citas hoy</span></div>
        <div><b>{nf(a.hoy.por_atender)}</b><span>por atender</span></div>
        {fi && <div><b>{oculto(privado, `RD$ ${nf(fi.hoy.v, 0)}`)}</b><span>cobrado hoy</span></div>}
      </div>
      {a.proximas.length ? (
        <ol className="dsh-hoy__lista">
          {a.proximas.map((c) => {
            const f = new Date(c.fecha), esHoy = c.fecha.slice(0, 10) === d.rango.hoy;
            return (
              <li key={c.id}>
                <button type="button" className="dsh-cita" disabled={!puede('puede_ver_citas')} onClick={() => ir(`/agenda?cita=${c.id}`)}>
                  <b>{f.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}<small>{esHoy ? 'hoy' : f.toLocaleDateString('es-DO', { day: 'numeric', month: 'short' })}</small></b>
                  <span className="dsh-cita__t"><strong>{oculto(privado, c.paciente, 'nombre')}</strong><small>{c.estudio}</small></span>
                  <span className={`dsh-est is-${c.estado}`}>{c.estado}</span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : <p className="dsh-vacio"><Icono n="calendar-check" />No hay citas próximas por atender.</p>}
      {!!a.riesgo.length && (
        <div className="dsh-riesgo">
          <h4><Icono n="phone" />Mañana: llamar primero <small>riesgo de no venir</small></h4>
          <ul>
            {a.riesgo.map((r) => (
              <li key={r.id}>
                <button type="button" className="dsh-cita" onClick={() => ir(`/agenda?cita=${r.id}`)}>
                  <b>{new Date(r.fecha).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}</b>
                  <span className="dsh-cita__t"><strong>{oculto(privado, r.paciente, 'nombre')}</strong><small>{r.motivo}</small></span>
                  <span className={`dsh-est is-${r.nivel === 'alto' ? 'alto' : 'pendiente'}`}>{r.nivel === 'alto' ? 'Alto' : 'Medio'}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

export function Calor({ d, uid }: { d: DatosDash; uid: number }) {
  if (d.agenda && !d.agenda.ok) return <FalloBloque titulo="Mapa de calor" error={d.agenda.error} />;
  return d.permisos.graficos ? <GraficaCalor d={d} uid={uid} /> : null;
}

/** Bullet chart: la barra del valor, la meta como marca y los rangos bueno / regular detrás; dice cuánto falta. */
function Bala({ titulo, valor, meta, max, unidad, menosEsMejor, privado = false }: { titulo: string; valor: number; meta: number; max: number; unidad: string; menosEsMejor?: boolean; privado?: boolean }) {
  const pct = (x: number) => `${Math.min(100, (x / max) * 100)}%`, ok = menosEsMejor ? valor <= meta : valor >= meta;
  const fmtv = (x: number) => (unidad === 'RD$' ? oculto(privado, `RD$ ${nf(x, 0)}`) : `${nf(x, 1)} ${unidad}`);
  const dif = menosEsMejor ? valor - meta : meta - valor;
  return (
    <div className="ck-kpic dsh-bala">
      <div className="ck-kpic__t">
        <span className="ck-kpic__l"><Icono n="target" />{titulo}</span>
        <b className="ck-kpic__v">{fmtv(valor)}</b>
        <small className={`ck-kpic__c ${ok ? 'is-up' : 'is-down'}`}>{ok ? 'Meta cumplida' : menosEsMejor ? `${nf(dif, 1)} pts sobre la meta` : `Faltan ${fmtv(dif)}`}</small>
      </div>
      <div className="dsh-bala__pista" role="img" aria-label={`${titulo}: ${fmtv(valor)}; meta ${fmtv(meta)}`}>
        <i className={menosEsMejor ? 'is-bueno' : 'is-regular'} style={{ width: pct(meta) }} />
        <b style={{ width: pct(valor) }} />
        <em style={{ left: pct(meta) }} />
      </div>
      <small className="dsh-bala__pie"><span>0</span><span>Meta {fmtv(meta)}</span></small>
    </div>
  );
}
