import { ESTADOS_VISIBLES, type CitaAgenda } from '@ecovita/shared';
import { dinero, vis } from './util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Totales del período en la esquina derecha del encabezado de Día, Semana, Mes y Lista (pedido de Carlos): lo facturado
 * de las citas cobradas y, en una línea discreta, cuántas se cobraron, completaron, confirmaron, cancelaron o no se
 * presentaron. Se calcula con las citas que ya están en pantalla (no hace otra consulta); en Mes solo cuenta los días del
 * mes, no los de las semanas vecinas que se ven en la cuadrícula.
 */
export function TotalesDia({ citas, desde, hasta, etiqueta = 'del día', general = false }: { citas: CitaAgenda[]; desde: string; hasta: string; etiqueta?: string; general?: boolean }) {
  const dia = citas.filter((c) => { const f = c.fecha.slice(0, 10); return f >= desde && f <= hasta; });
  if (!dia.length) return null;
  const cobradas = dia.filter((c) => c.pagado);
  const total = cobradas.reduce((t, c) => t + Number(c.monto_pagado ?? c.costo_final ?? 0), 0);
  const cuenta = (e: string) => dia.filter((c) => vis(c) === e).length;
  const datos: [string, number, string][] = [
    ['cobradas', cobradas.length, '#0d9488'], ['completadas', cuenta('completada'), ESTADOS_VISIBLES.completada[1]],
    ['confirmadas', cuenta('confirmada'), ESTADOS_VISIBLES.confirmada[1]], ['canceladas', cuenta('cancelada'), ESTADOS_VISIBLES.cancelada[1]],
    ['inasistencias', cuenta('no_show'), ESTADOS_VISIBLES.no_show[1]],
  ];
  return (
    <div className="ag-tot" aria-label={`Totales ${etiqueta}`}>
      {general && <span className="ag-tot__monto" title="Lo que suman las citas filtradas (sin canceladas ni inasistencias)"><small>Total general</small>
        <b>{dinero(dia.filter((c) => !['cancelada', 'no_show'].includes(vis(c))).reduce((t, c) => t + Number(c.costo_final ?? 0), 0))}</b></span>}
      <span className="ag-tot__monto" title="Total facturado de las citas cobradas"><small>Facturado</small><b>{dinero(total)}</b></span>
      <ul className="ag-tot__l">{datos.map(([t, n, c]) => (
        <li key={t} className={n ? '' : 'is-cero'} style={{ ['--k' as string]: c }}><i aria-hidden="true" /><b>{n}</b> {t}</li>))}</ul>
    </div>
  );
}
