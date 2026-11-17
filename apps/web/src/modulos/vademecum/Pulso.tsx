import type { ResumenVad } from '@ecovita/shared';
import { Contador, Icono, nf } from '@/kit';

/** Pulso del catálogo (vademecum.js · Pulso): activos con su reparto, más recetados en 90 días y calidad de las fichas. */
export function Pulso({ r }: { r: ResumenVad | null | undefined }) {
  if (!r) return <div className="ck-card vd-pulso"><div className="eco-esqueleto" aria-busy="true"><i /><i /></div></div>;
  const c = r.catalogo, a = Math.max(1, c.activos), max = Math.max(1, ...r.top.map((t) => t.c));
  const cal = [['Principio activo', c.c_pa], ['Dosis usual', c.c_dosis], ['Posología sugerida', c.c_poso], ['Contraindicaciones', c.c_contra]] as const;
  return (
    <section className="ck-card vd-pulso" aria-label="Pulso del catálogo">
      <div className="vd-pulso__c">
        <span className="vd-lbl">Medicamentos activos</span>
        <b className="vd-big"><Contador valor={c.activos} /></b>
        <div className="vd-facts">
          <span style={{ ['--k' as string]: '#2563eb' }}><i />{nf(c.receta)} con receta</span><span style={{ ['--k' as string]: '#0d9488' }}><i />{nf(c.libre)} venta libre</span>
          <span style={{ ['--k' as string]: '#dc2626' }}><i />{nf(c.controlados)} controlados</span>{c.inactivos > 0 && <span style={{ ['--k' as string]: '#64748b' }}><i />{nf(c.inactivos)} desactivados</span>}
        </div>
        <p className="vd-nota"><Icono n="tags" /> {nf(c.categorias)} categoría{c.categorias === 1 ? '' : 's'}{r.fuera_catalogo > 0 ? ` · ${nf(r.fuera_catalogo)} recetado${r.fuera_catalogo === 1 ? '' : 's'} a mano (fuera del catálogo) en 90 días` : ''}</p>
      </div>
      <div className="vd-pulso__c">
        <span className="vd-lbl">Más recetados · 90 días</span>
        {r.top.length ? <ol className="vd-top">{r.top.map((t, i) => <li key={t.n} style={{ ['--i' as string]: i }}><span>{t.n}</span><span className="ck-bar"><i style={{ width: `${(t.c / max) * 100}%` }} /></span><b>{nf(t.c)}</b></li>)}</ol>
          : <p className="vd-nota">Todavía no se ha recetado nada en los últimos 90 días.</p>}
      </div>
      <div className="vd-pulso__c">
        <span className="vd-lbl">Calidad de las fichas</span>
        <ul className="vd-cal">{cal.map(([l, n]) => { const p = Math.round((n / a) * 100), k = p >= 80 ? '#059669' : p >= 50 ? '#d97706' : '#dc2626';
          return <li key={l} style={{ ['--k' as string]: k }}><span>{l}</span><span className="ck-bar"><i style={{ width: `${p}%` }} /></span><b>{p}%</b></li>; })}</ul>
        <p className="vd-nota">{r.incompletos ? <><Icono n="clipboard-pen-line" /> {nf(r.incompletos)} ficha{r.incompletos === 1 ? '' : 's'} sin principio activo, dosis o posología</> : <><Icono n="circle-check" /> Todas las fichas tienen lo necesario para recetar</>}</p>
      </div>
    </section>
  );
}
