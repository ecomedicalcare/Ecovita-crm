import type { CSSProperties } from 'react';
import type { DatosRs } from '@ecovita/shared';
import { Icono, Tarjeta, nf } from '@/kit';
import { APOYO, CAJA, CAJA_T, FILA_SUAVE, REJILLA } from './clases';
import { contador } from './cuenta';

/**
 * Hábitos y actividad con su detalle (M13, reporte-salud-3): lo que cada persona declaró de su hábito (cigarrillos al día,
 * frecuencia del alcohol…) agrupado y contado, y la actividad física. Para el programa de bienestar. En el modo empresa,
 * los detalles con menos del mínimo de personas no se muestran.
 */
const HAB = [['tabaco', 'cigarette', 'Tabaquismo'], ['alcohol', 'wine', 'Alcohol'], ['drogas', 'pill', 'Sustancias']] as const;
const ACT = [['adecuada', 'Adecuada', 'var(--ck-ok)'], ['insuficiente', 'Insuficiente', 'var(--ck-warn)'], ['sedentarismo', 'Sedentarismo', 'var(--ck-danger)'], ['sin_dato', 'Sin dato', 'var(--ck-muted)']] as const;
const LISTA = 'm-0 grid list-none gap-1 p-0';

export function HabitosDetRs({ d }: { d: DatosRs }) {
  const c = contador(d), pct = (n: number) => (d.total ? Math.round((n * 1000) / d.total) / 10 : 0);
  return (
    <div className={REJILLA}>
      {HAB.map(([k, ico, t]) => { const h = d.habitos[k], det = d.habitosDet[k];
        return (
          <Tarjeta key={k} como="article" clase={CAJA}>
            <h3 className={CAJA_T}><Icono n={ico} /><span className="flex-1">{t}</span>
              <span className="text-sm font-extrabold tracking-normal text-foreground normal-case tabular-nums">{c.txt(h.si)} <small className="font-semibold text-muted-foreground">{c.oculto(h.si) ? '' : `(${nf(pct(h.si))}%)`}</small></span></h3>
            {!h.si ? <p className={APOYO}>Nadie lo reporta.</p> : !det.length ? <p className={APOYO}>Sin detalle que mostrar{d.modo === 'empresa' ? ' (grupos pequeños ocultos)' : ''}.</p>
              : <ul className={LISTA}>{det.map((x) => <li key={x.detalle} className={FILA_SUAVE}><span>{x.detalle}</span><b>{c.txt(x.cantidad)}</b></li>)}</ul>}
          </Tarjeta>); })}
      <Tarjeta como="article" clase={CAJA}>
        <h3 className={CAJA_T}><Icono n="footprints" /> Actividad física</h3>
        <ul className={LISTA}>{ACT.map(([k, t, col]) => <li key={k} className={FILA_SUAVE}>
          <span className="inline-flex items-center gap-2"><i className="size-2 flex-none rounded-full bg-k" style={{ '--k': col } as CSSProperties} aria-hidden="true" />{t}</span><b>{c.txt(d.actividad[k])}</b></li>)}</ul>
      </Tarjeta>
    </div>
  );
}
