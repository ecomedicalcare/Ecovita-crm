import { ESTADOS_VISIBLES, type CitaAgenda } from '@ecovita/shared';
import { dinero, vis } from './util';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Monto del encabezado (Facturado, Total general). */
const MONTO =
  'flex flex-col items-end leading-tight max-sm:items-start [&>small]:text-2xs [&>small]:font-extrabold [&>small]:tracking-wider [&>small]:text-muted-foreground [&>small]:uppercase [&>b]:text-base [&>b]:text-foreground [&>b]:tabular-nums';

/**
 * Totales del período en la esquina derecha del encabezado de Día, Semana, Mes y Lista (pedido de Carlos): lo facturado
 * de las citas cobradas y, en una línea discreta, cuántas se cobraron, completaron, confirmaron, cancelaron o no se
 * presentaron. Se calcula con las citas que ya están en pantalla (no hace otra consulta); en Mes solo cuenta los días del
 * mes, no los de las semanas vecinas que se ven en la cuadrícula.
 */
export function TotalesDia({ citas, desde, hasta, etiqueta = 'del día', general = false, accion }: { citas: CitaAgenda[]; desde: string; hasta: string; etiqueta?: string; general?: boolean; accion?: ReactNode }) {
  const dia = citas.filter((c) => { const f = c.fecha.slice(0, 10); return f >= desde && f <= hasta; });
  if (!dia.length) return accion ? <span className="ml-auto">{accion}</span> : null;
  const cobradas = dia.filter((c) => c.pagado);
  const total = cobradas.reduce((t, c) => t + Number(c.monto_pagado ?? c.costo_final ?? 0), 0);
  const cuenta = (e: string) => dia.filter((c) => vis(c) === e).length;
  const datos: [string, number, string][] = [
    ['cobradas', cobradas.length, 'var(--ck-ok)'], ['completadas', cuenta('completada'), ESTADOS_VISIBLES.completada[1]],
    ['confirmadas', cuenta('confirmada'), ESTADOS_VISIBLES.confirmada[1]], ['canceladas', cuenta('cancelada'), ESTADOS_VISIBLES.cancelada[1]],
    ['inasistencias', cuenta('no_show'), ESTADOS_VISIBLES.no_show[1]],
  ];
  return (
    <div className={cn("ag-tot ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3.5 gap-y-1 max-sm:ml-0 max-sm:basis-full max-sm:justify-between max-sm:border-t max-sm:border-dashed max-sm:border-border max-sm:pt-2 print:hidden", accion && "max-sm:grid max-sm:grid-cols-contenido-accion max-sm:items-center")} aria-label={`Totales ${etiqueta}`}>
      {general && <span className={MONTO} title="Lo que suman las citas filtradas (sin canceladas ni inasistencias)"><small>Total general</small>
        <b>{dinero(dia.filter((c) => !['cancelada', 'no_show'].includes(vis(c))).reduce((t, c) => t + Number(c.costo_final ?? 0), 0))}</b></span>}
      <span className={MONTO} title="Total facturado de las citas cobradas"><small>Facturado</small><b>{dinero(total)}</b></span>
      <ul className="m-0 flex list-none max-sm:col-span-2 flex-wrap gap-x-3 gap-y-0.5 p-0 text-xs text-muted-foreground [&_b]:text-foreground [&_b]:tabular-nums">{datos.map(([t, n, c]) => (
        <li key={t} className={cn('inline-flex items-center gap-1 whitespace-nowrap', !n && 'text-muted-foreground [&_b]:text-muted-foreground')}><i aria-hidden="true" className={cn('size-1.75 rounded-full', !n && 'opacity-55')} style={{ backgroundColor: c }} /><b>{n}</b> {t}</li>))}</ul>
      {accion && <span className="flex-none max-sm:col-start-2 max-sm:row-start-1">{accion}</span>}
    </div>
  );
}
