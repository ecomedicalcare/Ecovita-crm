import type { DatosRs } from '@ecovita/shared';
import { Icono, nf } from '@/kit';
import { contador } from './cuenta';

/**
 * Hábitos y actividad con su detalle (M13, reporte-salud-3): lo que cada persona declaró de su hábito (cigarrillos al día,
 * frecuencia del alcohol…) agrupado y contado, y la actividad física. Para el programa de bienestar. En el modo empresa,
 * los detalles con menos del mínimo de personas no se muestran.
 */
const HAB = [['tabaco', 'cigarette', 'Tabaquismo'], ['alcohol', 'wine', 'Alcohol'], ['drogas', 'pill', 'Sustancias']] as const;
const ACT = [['adecuada', 'Adecuada', '#16a34a'], ['insuficiente', 'Insuficiente', '#d97706'], ['sedentarismo', 'Sedentarismo', '#dc2626'], ['sin_dato', 'Sin dato', '#94a3b8']] as const;

export function HabitosDetRs({ d }: { d: DatosRs }) {
  const c = contador(d), pct = (n: number) => (d.total ? Math.round((n * 1000) / d.total) / 10 : 0);
  return (
    <div className="rs-habdet">
      {HAB.map(([k, ico, t]) => { const h = d.habitos[k], det = d.habitosDet[k];
        return (
          <article key={k} className="ck-card rs-habdet__c">
            <header><Icono n={ico} /><b>{t}</b><span className="rs-habdet__n">{c.txt(h.si)} <small>{c.oculto(h.si) ? '' : `(${nf(pct(h.si))}%)`}</small></span></header>
            {!h.si ? <p className="ck-hint">Nadie lo reporta.</p> : !det.length ? <p className="ck-hint">Sin detalle que mostrar{d.modo === 'empresa' ? ' (grupos pequeños ocultos)' : ''}.</p>
              : <ul>{det.map((x) => <li key={x.detalle}><span>{x.detalle}</span><b>{c.txt(x.cantidad)}</b></li>)}</ul>}
          </article>); })}
      <article className="ck-card rs-habdet__c">
        <header><Icono n="footprints" /><b>Actividad física</b></header>
        <ul>{ACT.map(([k, t, col]) => <li key={k} style={{ ['--k' as string]: col }}><span><i className="rs-habdet__dot" />{t}</span><b>{c.txt(d.actividad[k])}</b></li>)}</ul>
      </article>
    </div>
  );
}
