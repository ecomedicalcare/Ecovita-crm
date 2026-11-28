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
  if (!ver.length) return null;
  return (
    <section className="dsh-pulso" aria-label="Pulso del período">
      {ver.map(([t, k, i]) => <KpiChispa key={t} etiqueta={t} valor={valor(k, privado)} serie={d.permisos.graficos ? k.serie ?? [] : []} cambio={cambio(k)}
        sufijoCambio={k.fmt === 'pct' ? ' pts' : ''} icono={i} />)}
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
    </article>
  );
}

export function Calor({ d, uid }: { d: DatosDash; uid: number }) {
  if (d.agenda && !d.agenda.ok) return <FalloBloque titulo="Mapa de calor" error={d.agenda.error} />;
  return d.permisos.graficos ? <GraficaCalor d={d} uid={uid} /> : null;
}
