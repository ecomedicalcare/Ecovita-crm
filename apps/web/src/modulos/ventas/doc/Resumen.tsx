import type { ReactNode } from 'react';
import type { TotalesVenta } from '@ecovita/shared';
import { Icono, Tarjeta } from '@/kit';
import { dinero } from '../api';
import { PARES, TITULO } from '../clases';

/** Resumen fijo del documento: subtotal, descuento, impuestos por tasa y total; abajo, las acciones del momento. */
export function Resumen({ t, moneda, titulo, extra, children }: { t: TotalesVenta; moneda: string; titulo: string; extra?: ReactNode; children?: ReactNode }) {
  return (
    <Tarjeta como="aside" aria-label="Resumen" clase="gap-4">
      <h2 className={TITULO}><Icono n="calculator" /> {titulo}</h2>
      <dl className={PARES}>
        <dt>Subtotal</dt><dd>{dinero(t.subtotal, moneda)}</dd>
        {t.descuento > 0 && <><dt>Descuento</dt><dd>− {dinero(t.descuento, moneda)}</dd></>}
        {t.porTasa.filter((x) => x.tasa > 0).map((x) => <div key={x.tasa} className="contents"><dt className="text-xs">ITBIS {x.tasa}% <small className="block text-2xs">sobre {dinero(x.base, moneda)}</small></dt><dd>{dinero(x.impuesto, moneda)}</dd></div>)}
        {t.porTasa.some((x) => x.tasa === 0 && x.base > 0) && <><dt className="text-xs">Exento</dt><dd>{dinero(t.porTasa.find((x) => x.tasa === 0)!.base, moneda)}</dd></>}
        <div className="col-span-2 flex items-baseline justify-between gap-4 border-t border-dashed border-border pt-4"><dt className="text-foreground">Total</dt>
          <dd className="text-2xl font-extrabold text-primary dark:text-primary-claro">{dinero(t.total, moneda)}</dd></div>
        {extra}
      </dl>
      {children && <div className="grid gap-2 *:justify-center">{children}</div>}
    </Tarjeta>
  );
}
