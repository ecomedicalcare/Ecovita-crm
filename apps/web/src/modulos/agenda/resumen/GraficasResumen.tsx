import type { ResumenAgenda } from '@ecovita/shared';
import { horaCorta, ListaBarras, nf, Rotulo, Icono } from '@/kit';
import { BarrasEstado, MapaCalor, TarjetaGrafica, type PuntoBarra } from '@/kit/graficas';
import { dinero } from '../util';
import { etiquetaPunto, operacion, textoAnticipacion, textoEspera } from './datos';
import { QuienAgendo } from './QuienAgendo';

/**
 * Gráficas y listas del panel «Resumen» (auditoría de la Agenda, 29-dic-2026). Archivo aparte, cargado solo al abrir el
 * panel. Barras con 2D · 3D y burbuja (regla del 28-nov): la serie del período con el anterior detrás de cada barra, y el
 * mapa de calor de días y horas. Las listas usan ListaBarras del kit y cada bloque es una `section` del panel (rejilla de puente-kit.css).
 */
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const SUB = { hora: 'Hora a hora, con el mismo día de la semana anterior detrás', dia: 'Día a día, con el período anterior detrás', mes: 'Mes a mes, con el período anterior detrás' };
const plural = (n: number, a: string, b: string) => `${nf(n)} ${n === 1 ? a : b}`;
const enHoras = (min: number) => `${nf(Math.round(min / 6) / 10)} h`;

function Bloque({ ico, titulo, ancho, children }: { ico: string; titulo: string; ancho?: boolean; children: React.ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col gap-2 ${ancho ? '@2xl:col-span-2' : ''}`} aria-label={titulo}>
      <h4><Icono n={ico} />{titulo}</h4>
      {children}
    </section>
  );
}

export default function GraficasResumen({ r, clave }: { r: ResumenAgenda; clave: string }) {
  const pe = r.por_estado;
  const puntos: PuntoBarra[] = r.serie.map((s) => ({
    clave: String(s.i), etiqueta: etiquetaPunto(r, s.i), valor: s.n, previo: s.previo,
    nota: s.perdidas ? plural(s.perdidas, 'cancelada o no vino', 'canceladas o no vinieron') : undefined,
    desglose: r.montos && s.ingreso ? [{ n: 'Agendado', v: s.ingreso }] : undefined,
  }));
  const horas = [...new Set(r.calor.map((c) => c.hora))].sort((a, b) => a - b);
  const h0 = Math.min(8, ...horas), h1 = Math.max(17, ...horas), cols = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i);
  const calor = DIAS.map((_, d) => cols.map((h) => r.calor.find((c) => c.dow === d + 1 && c.hora === h)?.n ?? 0));
  const cuenta = (n: number) => plural(n, 'cita', 'citas');
  return (
    <>
      <TarjetaGrafica clave={`${clave}:serie`} titulo="Citas en el período" sub={r.paso === 'dia' && r.meta_dia ? `${SUB.dia}. La línea es la meta: ${cuenta(r.meta_dia)} por día` : SUB[r.paso]} icono="chart-column">
        {(vista, giro) => (
          <BarrasEstado datos={puntos} vista={vista} giro={giro} etiqueta="Citas en el período" etiquetaPico={r.paso === 'hora' ? 'Hora pico' : 'Día pico'}
            formato={cuenta} alto={160} meta={r.paso === 'dia' && r.meta_dia ? r.meta_dia : undefined} />
        )}
      </TarjetaGrafica>
      {r.paso !== 'hora' && r.calor.length > 0 && (
        <TarjetaGrafica clave={`${clave}:calor`} titulo="Cuándo hay más citas" sub="Día de la semana y hora, sin las canceladas" icono="flame">
          {(vista, giro) => (
            <MapaCalor vista={vista} giro={giro} etiqueta="Citas por día de la semana y hora" etiquetaPico="Hora pico" formato={cuenta}
              filas={DIAS} columnas={cols.map(horaCorta)} ejeColumnas={cols.map(horaCorta)} valores={calor} pasoColumnas={3} />
          )}
        </TarjetaGrafica>
      )}
      <div className="grid gap-4 @2xl:grid-cols-2">
        <Bloque ico="calendar-check" titulo="Estado de las citas">
          <ListaBarras etiqueta="Citas por estado" vacio="Sin citas en este período." filas={[
            { clave: 'ok', etiqueta: 'Completadas', n: pe.completada, color: 'var(--color-ok)' },
            { clave: 'conf', etiqueta: 'Confirmadas', n: pe.confirmada, color: 'var(--color-info)' },
            { clave: 'pen', etiqueta: 'Pendientes', n: pe.pendiente, color: 'var(--color-aviso)' },
            { clave: 'can', etiqueta: 'Canceladas', n: pe.cancelada, color: 'var(--color-muted-foreground)' },
            { clave: 'ns', etiqueta: 'No vinieron', n: pe.no_show, color: 'var(--color-destructive)' },
          ].filter((f) => f.n > 0)} />
          {r.montos && r.perdido > 0 && <p className="m-0 text-sm text-muted-foreground">Se dejaron de facturar <b className="text-foreground tabular-nums">{dinero(r.perdido)}</b> por cancelaciones e inasistencias.</p>}
        </Bloque>
        {r.montos && (
          <Bloque ico="wallet" titulo="Cobros por método">
            <ListaBarras etiqueta="Cobrado por método de pago" vacio="Sin cobros todavía." filas={r.por_metodo.map((m) => ({
              clave: m.metodo, etiqueta: <>{m.metodo} <span className="text-muted-foreground">({nf(m.n)})</span></>, n: m.total, texto: dinero(m.total),
            }))} />
          </Bloque>
        )}
        <Bloque ancho ico="gem" titulo={r.montos ? 'Estudios que más facturan' : 'Estudios más pedidos'}>
          <ListaBarras completa etiqueta="Estudios" vacio="Aún no hay estudios confirmados o completados." filas={r.estudios.map((e) => ({
            clave: e.nombre, etiqueta: e.nombre, titulo: e.nombre, n: r.montos ? e.ingreso : e.n,
            texto: r.montos ? dinero(e.ingreso) : nf(e.n), extra: r.montos ? <small className="flex-none text-muted-foreground tabular-nums">{nf(e.n)}×</small> : undefined,
          }))} />
        </Bloque>
        <Bloque ancho ico="stethoscope" titulo="Médicos">
          <ListaBarras completa etiqueta="Producción por médico" vacio="Sin médico asignado en este período." filas={r.medicos.map((m) => ({
            clave: m.id, etiqueta: m.nombre, titulo: `${m.nombre}: ${plural(m.n, 'cita', 'citas')}, ${nf(m.hechas)} completadas`, n: r.montos ? m.ingreso : m.n,
            texto: r.montos ? dinero(m.ingreso) : nf(m.n), extra: r.montos ? <small className="flex-none text-muted-foreground tabular-nums">{nf(m.n)}</small> : undefined,
          }))} />
        </Bloque>
        {r.ocupacion.length > 0 && (
          <Bloque ancho ico="gauge" titulo="Ocupación por médico">
            <ListaBarras completa etiqueta="Ocupación por médico" vacio="" filas={r.ocupacion.map((o) => {
              const p = Math.min(100, Math.round((o.agendadas_min * 100) / o.disponibles_min));
              return { clave: o.id, etiqueta: o.nombre, n: p, texto: `${p} %`, titulo: `${o.nombre}: ${enHoras(o.agendadas_min)} agendadas de ${enHoras(o.disponibles_min)} de horario`,
                color: p >= 90 ? 'var(--color-aviso)' : undefined, extra: <small className="flex-none text-muted-foreground tabular-nums">{enHoras(o.agendadas_min)} de {enHoras(o.disponibles_min)}</small> };
            })} />
            <p className="m-0 text-xs text-muted-foreground">Horas de sus citas frente a las de su horario, sin feriados ni ausencias.</p>
          </Bloque>
        )}
        <Bloque ancho ico="user-pen" titulo="Quién agendó">
          <QuienAgendo q={r.quien} />
        </Bloque>
        <Bloque ico="users" titulo="Pacientes">
          <ListaBarras etiqueta="Pacientes" vacio="Sin pacientes en este período." filas={operacion(r).filter((f) => f.n > 0)} />
        </Bloque>
        <Bloque ico="clock" titulo="Tiempos">
          <dl className="m-0 grid grid-cols-2 gap-2 [&_dd]:m-0 [&_dd]:text-lg [&_dd]:font-bold [&_dd]:tabular-nums [&_div]:flex [&_div]:flex-col [&_div]:gap-1 [&_div]:rounded-md [&_div]:bg-muted [&_div]:p-2">
            <div><dt><Rotulo clase="text-muted-foreground">Espera en sala</Rotulo></dt><dd>{textoEspera(r.espera_min)}</dd></div>
            <div><dt><Rotulo clase="text-muted-foreground">Se agenda con</Rotulo></dt><dd>{textoAnticipacion(r.anticipacion_dias)}</dd></div>
          </dl>
          <p className="m-0 text-xs text-muted-foreground">Espera: de la llegada a la atención. Anticipación: del registro de la cita a su fecha.</p>
        </Bloque>
      </div>
    </>
  );
}
