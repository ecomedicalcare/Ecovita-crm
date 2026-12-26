import type { ReactNode } from 'react';
import { MODALIDADES_PACS, MODALIDAD_PACS, type PulsoPacs } from '@ecovita/shared';
import { Icono, ListaBarras, corta, fecha, nf, plural, type Cifra } from '@/kit';
import { BarrasSeries, TarjetaGrafica } from '@/kit/graficas';
import { cn } from '@/lib/utils';
import { sigla } from '../comun/piezas';

/**
 * Pulso del servicio (twm-pacs-a, decisión 1 de Carlos): arriba solo las cifras que piden acción (hoy, urgentes, sin
 * radiólogo y por informar, que filtran la lista); en el panel «Resumen», 30 días por modalidad (2D · 3D), la semana,
 * el flujo por estado, la vigencia de los informes firmados y los radiólogos de 90 días. Cada fila filtra la lista.
 */
const FLUJO = [['solicitado', 'Solicitados', 'var(--ck-info)'], ['en_proceso', 'En proceso', 'var(--ck-warn)'], ['completado', 'Por informar', 'var(--graf-serie-6)'],
  ['informado', 'Informados', 'var(--ck-ok)'], ['entregado', 'Entregados', 'var(--ck-muted)']] as const;
const VIG = [['vigente', 'Vigentes', 'var(--ck-ok)'], ['por_vencer', 'Vencen en 30 días', 'var(--ck-warn)'], ['vencido', 'Vencidos', 'var(--ck-danger)']] as const;
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export interface IrPulso { irTab: (t: string) => void; urgentes: () => void; vigencia: (v: string) => void; medico: (id: number) => void }

/** Las 4 cifras de la franja: solo lo que pide acción; las que tienen algo filtran la lista. */
export function cifrasPacs(d: PulsoPacs | undefined, ir: IrPulso): Cifra[] {
  const k = d?.kpi, v = (n: number | undefined) => (n == null ? '—' : nf(n));
  return [
    { icono: 'calendar-days', etiqueta: 'Hoy', valor: v(k?.hoy), titulo: k?.hoy_urgentes ? `${plural(k.hoy_urgentes, 'urgente')} hoy` : 'Estudios solicitados hoy' },
    { icono: 'siren', etiqueta: 'Urgentes', valor: v(k?.urgentes), titulo: 'Urgentes activos', onClick: k?.urgentes ? ir.urgentes : undefined, alerta: !!k?.urgentes },
    { icono: 'user-round-x', etiqueta: 'Sin radiólogo', valor: v(k?.sin_asignar), titulo: 'Estudios sin médico que interprete' },
    { icono: 'file-pen-line', etiqueta: 'Por informar', valor: v(k?.por_informar), onClick: k?.por_informar ? () => ir.irTab('completado') : undefined },
  ];
}

const CELDA = 'flex min-h-0 min-w-0 flex-col gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-suave';

function Celda({ titulo, icono, children, className }: { titulo: string; icono: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn(CELDA, className)}>
      <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-foreground [&>svg]:size-4 [&>svg]:text-muted-foreground"><Icono n={icono} />{titulo}</h3>
      {children}
    </section>
  );
}

/** Contenido del panel «Resumen». `ir` cierra el panel antes de filtrar. */
export function PanelPulso({ d, ir }: { d: PulsoPacs | undefined; ir: IrPulso }) {
  if (!d) return <div className={cn(CELDA, 'col-span-full h-40 animate-pulse motion-reduce:animate-none')} aria-busy="true" />;
  const k = d.kpi, vg = d.vigencia;
  const tend = k.mes_ant ? Math.round(((k.mes - k.mes_ant) / k.mes_ant) * 100) : null;
  const prom = k.horas_prom > 0 ? (k.horas_prom >= 48 ? `${nf(Math.round((k.horas_prom / 24) * 10) / 10)} días` : `${nf(k.horas_prom)} h`) : '—';
  const sem = d.serie.slice(-7).map((x) => ({ d: x.d, n: MODALIDADES_PACS.reduce((a, m) => a + x[m], 0) }));
  const hay = d.serie.some((x) => MODALIDADES_PACS.some((m) => x[m]));
  return (
    <>
      <TarjetaGrafica clave="px:pulso" sinVista={!hay} className="@xl:col-span-full" icono="chart-column" titulo="Últimos 30 días por modalidad"
        sub={`Este mes: ${plural(k.mes, 'estudio')}${tend !== null ? ` (${tend >= 0 ? '+' : ''}${tend} % frente al mes pasado a esta fecha)` : ''} · solicitud → firma: ${prom}`}>
        {(vista, giro) => hay
          ? <BarrasSeries vista={vista} giro={giro} apilado etiqueta="Estudios por día y modalidad, últimos 30 días" etiquetas={d.serie.map((x) => corta(x.d))}
            series={MODALIDADES_PACS.map((m) => ({ nombre: sigla(m), valores: d.serie.map((x) => x[m]), color: MODALIDAD_PACS[m].color }))} />
          : <p className="m-0 text-sm text-muted-foreground">Sin estudios en estos días.</p>}
      </TarjetaGrafica>
      <Celda titulo={`Últimos 7 días · ${plural(sem.reduce((a, x) => a + x.n, 0), 'estudio')}`} icono="calendar-range">
        <ListaBarras etiqueta="Estudios de los últimos 7 días" vacio="Sin estudios esta semana."
          filas={sem.map((x, i) => ({ clave: x.d, etiqueta: i === sem.length - 1 ? 'Hoy' : `${DIAS[new Date(`${x.d}T12:00:00`).getDay()]} ${corta(x.d)}`, n: x.n, titulo: `${fecha(x.d)}: ${plural(x.n, 'estudio')}` }))} />
      </Celda>
      <Celda titulo="Flujo de trabajo" icono="workflow">
        <ListaBarras etiqueta="Estudios por estado" vacio="Sin estudios."
          filas={FLUJO.map(([t, l, c]) => ({ clave: t, etiqueta: l, n: d.tabs[t], texto: nf(d.tabs[t]), color: c, titulo: `Ver ${l.toLowerCase()}`, onClick: () => ir.irTab(t) }))} />
      </Celda>
      <Celda titulo="Vigencia de los informes" icono="calendar-clock">
        <ListaBarras etiqueta="Informes firmados por vigencia" vacio="Sin informes firmados."
          filas={VIG.map(([c, l, col]) => ({ clave: c, etiqueta: l, n: vg[c], texto: nf(vg[c]), color: col, onClick: vg[c] ? () => ir.vigencia(c) : undefined }))} />
      </Celda>
      <Celda titulo="Radiólogos · 90 días" icono="stethoscope">
        <ListaBarras etiqueta="Estudios por radiólogo, 90 días" vacio="Sin estudios asignados en 90 días."
          filas={d.top.map((t) => ({ clave: t.id, etiqueta: t.nombre, n: t.n, texto: nf(t.n), titulo: `Ver estudios de ${t.nombre}`, onClick: () => ir.medico(t.id),
            extra: <small className="flex-none text-xs text-muted-foreground tabular-nums">{nf(t.firmados)} firmados</small> }))} />
      </Celda>
    </>
  );
}
