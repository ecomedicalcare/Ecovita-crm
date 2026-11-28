import { useNavigate } from 'react-router-dom';
import type { AgendaDash, DatosDash, KpiRep } from '@ecovita/shared';
import { Icono, KpiChispa, nf } from '@/kit';
import { BarrasEstado, MapaCalor, TarjetaGrafica } from '@/kit/graficas';
import { useAuth } from '@/auth/AuthContext';
import { FalloBloque } from './Estados';
import { oculto } from './usePanel';

/**
 * Capa «Cómo vamos» (plan §1; dashboard.js › renderPulso, renderPrincipal, renderHoy y renderCalor del PHP).
 * Sin «Ver gráficos» solo se ven los KPIs (plan §3). Las gráficas de barras y de calor llevan 2D · 3D y burbuja (§1i).
 */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const etq = (k: string, agr: string) => {
  const f = new Date(`${k}T12:00:00Z`);
  return agr === 'mes' ? `${MESES[f.getUTCMonth()]} ${f.getUTCFullYear()}` : agr === 'semana' ? `sem. ${f.getUTCDate()} ${MESES[f.getUTCMonth()]}` : `${DIAS[f.getUTCDay()]} ${f.getUTCDate()}`;
};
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

export function Principal({ d, privado, uid }: { d: DatosDash; privado: boolean; uid: number }) {
  const ag = d.agenda;
  if (!ag) return null;
  return (
    <div className="dsh-principal">
      {!ag.ok ? <FalloBloque titulo="Citas por día" error={ag.error} /> : d.permisos.graficos && <GraficaCitas a={ag.d} d={d} uid={uid} />}
      {ag.ok && <Hoy a={ag.d} d={d} privado={privado} />}
    </div>
  );
}

function GraficaCitas({ a, d, uid }: { a: AgendaDash; d: DatosDash; uid: number }) {
  const ir = useNavigate(), agr = d.rango.agrupar;
  return (
    <TarjetaGrafica clave={`dash:${uid}:citas`} titulo={d.perfil.id === 'medico' ? 'Citas por día' : `Citas por ${agr === 'dia' ? 'día' : agr}`} icono="chart-column"
      sub={`${d.rango.etiqueta} · la barra clara detrás es el período anterior`}>
      {(vista, giro) => (
        <BarrasEstado vista={vista} giro={giro} etiqueta="Citas del período" etiquetaPico={agr === 'dia' ? 'Día pico' : 'Pico'} formato={(v) => `${nf(v)} ${v === 1 ? 'cita' : 'citas'}`}
          accion={agr === 'dia' ? (p) => ({ texto: 'Ver las citas de ese día', onClick: () => ir(`/agenda?dia=${p.clave}`) }) : undefined}
          datos={a.puntos.map((p) => ({ clave: p.k, etiqueta: etq(p.k, agr), valor: p.v, previo: p.previo ?? undefined, nota: p.fuera ?? undefined, desglose: p.desglose, personas: p.medicos }))} />
      )}
    </TarjetaGrafica>
  );
}

function Hoy({ a, d, privado }: { a: AgendaDash; d: DatosDash; privado: boolean }) {
  const ir = useNavigate(), { puede } = useAuth();
  const fi = d.finanzas?.ok ? d.finanzas.d : null;
  return (
    <article className="ck-card dsh-hoy">
      <header className="dsh-tarjeta__cab">
        <span className="dsh-tarjeta__ico"><Icono n="sun" /></span>
        <div className="dsh-tarjeta__tit"><h3>Hoy</h3><p>Próximas citas · toca una para abrirla</p></div>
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

const HORA = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
const DIAS_L = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export function Calor({ d, uid }: { d: DatosDash; uid: number }) {
  const ir = useNavigate();
  if (!d.agenda?.ok || !d.permisos.graficos) return d.agenda && !d.agenda.ok ? <FalloBloque titulo="Mapa de calor" error={d.agenda.error} /> : null;
  const { m, hmin, hmax } = d.agenda.d.citas.heat, horas = Array.from({ length: hmax - hmin + 1 }, (_, i) => hmin + i);
  return (
    <TarjetaGrafica clave={`dash:${uid}:calor`} titulo="Mapa de calor de la agenda" icono="flame" sub={`Qué días y horas se llena · ${d.rango.etiqueta} · sin canceladas`}>
      {(vista, giro) => (
        <MapaCalor vista={vista} giro={giro} etiqueta="Citas por día de la semana y hora" etiquetaPico="Hora pico" formato={(v) => `${nf(v)} ${v === 1 ? 'cita' : 'citas'}`}
          filas={DIAS_L} columnas={horas.map(HORA)} ejeColumnas={horas.map((h) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`)}
          valores={m.map((fila) => horas.map((h) => fila[h] ?? 0))}
          detalle={() => ({ accion: { texto: 'Abrir la agenda', onClick: () => ir('/agenda') } })} />
      )}
    </TarjetaGrafica>
  );
}
