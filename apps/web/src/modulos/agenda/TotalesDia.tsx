import { ESTADOS_VISIBLES, type CitaAgenda } from '@ecovita/shared';
import { dinero, vis } from './util';

/**
 * Totales de la vista Día en la esquina derecha de su encabezado (pedido de Carlos): lo facturado de las citas cobradas
 * y, en una línea discreta, cuántas se cobraron, completaron, confirmaron, cancelaron o no se presentaron.
 * Se calcula con las citas que ya están en pantalla (no hace otra consulta).
 */
export function TotalesDia({ citas, fecha }: { citas: CitaAgenda[]; fecha: string }) {
  const dia = citas.filter((c) => c.fecha.slice(0, 10) === fecha);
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
    <div className="ag-tot" aria-label="Totales del día">
      <span className="ag-tot__monto" title="Total facturado de las citas cobradas"><small>Facturado</small><b>{dinero(total)}</b></span>
      <ul className="ag-tot__l">{datos.map(([t, n, c]) => (
        <li key={t} className={n ? '' : 'is-cero'} style={{ ['--k' as string]: c }}><i aria-hidden="true" /><b>{n}</b> {t}</li>))}</ul>
    </div>
  );
}
