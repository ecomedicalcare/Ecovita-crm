import type { ReactNode } from 'react';
import type { TotalesVenta } from '@ecovita/shared';
import { Icono } from '@/kit';
import { dinero } from '../api';

/** Resumen fijo del documento: subtotal, descuento, impuestos por tasa y total; abajo, las acciones del momento. */
export function Resumen({ t, moneda, titulo, extra, children }: { t: TotalesVenta; moneda: string; titulo: string; extra?: ReactNode; children?: ReactNode }) {
  return (
    <aside className="ck-card vt-resumen" aria-label="Resumen">
      <h2 className="vt-resumen__t"><Icono n="calculator" /> {titulo}</h2>
      <dl>
        <dt>Subtotal</dt><dd>{dinero(t.subtotal, moneda)}</dd>
        {t.descuento > 0 && <><dt>Descuento</dt><dd>− {dinero(t.descuento, moneda)}</dd></>}
        {t.porTasa.filter((x) => x.tasa > 0).map((x) => <div key={x.tasa} className="vt-contents"><dt className="vt-tasa">ITBIS {x.tasa}% <small>sobre {dinero(x.base, moneda)}</small></dt><dd>{dinero(x.impuesto, moneda)}</dd></div>)}
        {t.porTasa.some((x) => x.tasa === 0 && x.base > 0) && <><dt className="vt-tasa">Exento</dt><dd>{dinero(t.porTasa.find((x) => x.tasa === 0)!.base, moneda)}</dd></>}
        <div className="vt-total"><span>Total</span><b>{dinero(t.total, moneda)}</b></div>
        {extra}
      </dl>
      {children && <div className="vt-resumen__acts">{children}</div>}
    </aside>
  );
}
