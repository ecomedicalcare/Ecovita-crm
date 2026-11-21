import type { DatosRs } from '@ecovita/shared';
import { Icono, nf } from '@/kit';

/**
 * Recomendaciones automáticas, enfermedades detectadas (antecedentes y, nuevo M3, diagnósticos CIE-10 con su capítulo)
 * y medicamentos más usados (aproximado: texto libre). Barras con su número y porcentaje escritos (no solo color).
 */
function Barras({ items, max }: { items: { t: string; n: number; sub?: string; pct?: number }[]; max: number }) {
  return (
    <div className="rs-bars">
      {items.map((x) => (
        <div key={x.t} className="rs-bars__i">
          <span className="rs-bars__t">{x.t}{x.sub && <small>{x.sub}</small>}</span><b>{nf(x.n)}</b><small>{x.pct != null ? `${x.pct}%` : ''}</small>
          <span className="rs-bars__bar" aria-hidden="true"><i style={{ width: `${Math.min(100, max ? (x.n * 100) / max : 0)}%` }} /></span>
        </div>))}
    </div>
  );
}

export function ResumenRs({ d }: { d: DatosRs }) {
  const maxE = Math.max(1, ...d.enfermedades.map((e) => e.cantidad), ...d.cie10.map((e) => e.cantidad));
  return (
    <div className="rs-resumen">
      <section className="ck-card rs-box rs-rec" aria-labelledby="rsRecT">
        <h3 className="rs-box__t" id="rsRecT"><span className="ck-sec__ico"><Icono n="lightbulb" /></span> Recomendaciones automáticas</h3>
        <ul className="rs-rec__l">{d.recomendaciones.map((r) => <li key={r}><Icono n="sparkles" /><span>{r}</span></li>)}</ul>
        <p className="ck-hint"><Icono n="info" /> Se generan según la prevalencia del filtro actual. Revísalas con criterio clínico antes de comunicarlas a la empresa.</p>
      </section>
      <section className="ck-card rs-box" aria-labelledby="rsEnfT">
        <h3 className="rs-box__t" id="rsEnfT"><span className="ck-sec__ico"><Icono n="activity" /></span> Enfermedades detectadas</h3>
        {!d.enfermedades.length && !d.cie10.length ? <p className="rs-vacio">Sin antecedentes ni diagnósticos en este filtro.</p> : <>
          {d.enfermedades.length > 0 && <><p className="rs-box__sub">Antecedentes</p><Barras max={maxE} items={d.enfermedades.map((e) => ({ t: e.nombre, n: e.cantidad, pct: e.pct }))} /></>}
          {d.cie10.length > 0 && <><p className="rs-box__sub">Diagnósticos CIE-10 (10 más frecuentes)</p>
            <Barras max={maxE} items={d.cie10.map((e) => ({ t: `${e.codigo ? `${e.codigo} · ` : ''}${e.nombre}`, sub: e.capitulo, n: e.cantidad, pct: e.pct }))} />
            {d.capitulos.length > 1 && <p className="rs-caps">{d.capitulos.map((c) => <span key={c.capitulo} className="rs-cap">{c.capitulo} <b>{nf(c.cantidad)}</b></span>)}</p>}</>}
        </>}
      </section>
      <section className="ck-card rs-box" aria-labelledby="rsMedT">
        <h3 className="rs-box__t" id="rsMedT"><span className="ck-sec__ico"><Icono n="pill" /></span> Medicamentos más usados <small className="rs-box__hint">(aproximado, texto libre)</small></h3>
        {!d.medicamentos.length ? <p className="rs-vacio">Sin medicamentos registrados en este filtro.</p>
          : <Barras max={Math.max(1, ...d.medicamentos.map((m) => m.cantidad))} items={d.medicamentos.map((m) => ({ t: m.nombre, n: m.cantidad }))} />}
      </section>
    </div>
  );
}
