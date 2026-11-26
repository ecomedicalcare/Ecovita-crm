import { Link } from 'react-router-dom';
import type { CeldaPulso } from '@ecovita/shared';
import { Icono } from './Icono';
import { FalloLinea } from './EstadoCarga';

/**
 * Pulso de dinero (franja ck2-pulse de contabilidad.php del CRM): una sola tarjeta con 3–4 cifras grandes en RD$, cada
 * una con sus datos en pastillas y un enlace a donde se ve el detalle. La usan Contabilidad, Tesorería y Ventas; la API
 * arma las celdas (`CeldaPulso`). Se adapta sola: 4 → 2 → 1 columnas.
 */
const num = (v: number) => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function PulsoDinero({ celdas, etiqueta = 'Pulso financiero', error, onReintentar }:
  { celdas: CeldaPulso[] | undefined; etiqueta?: string; error?: string | null; onReintentar?: () => unknown }) {
  if (!celdas && error) return <FalloLinea mensaje={`No se pudo cargar el ${etiqueta.toLowerCase()}`} onReintentar={onReintentar} />;
  if (!celdas) return <section className="ck-card ck-pulse ck-pulsod" aria-label={etiqueta} aria-busy="true"><div className="eco-esqueleto"><i /><i /></div></section>;
  return (
    <section className={`ck-card ck-pulse ck-pulsod is-${celdas.length}`} aria-label={etiqueta} aria-live="polite">
      <span className="ck-pulse__shape" aria-hidden="true" />
      {celdas.map((c, i) => (
        <Link key={c.clave} to={c.ruta} className="ck-pulse__cell ck-pulsod__cell" style={{ ['--i' as string]: i }}>
          <span className="ck-lbl"><Icono n={c.icono} /> {c.etiqueta}</span>
          <span className={`ck-pulsod__big${c.valor < 0 ? ' is-neg' : ''}`}><small>RD$</small> {c.valor < 0 ? '−' : ''}{num(c.valor)}</span>
          {c.datos.length > 0 && <span className="ck-facts">{c.datos.map((d, j) => (
            <span key={j} className={`ck-fact${d.tono ? ` ck-fact--${d.tono}` : ''}`}>{d.icono && <Icono n={d.icono} />}{d.texto}</span>))}</span>}
        </Link>))}
    </section>
  );
}
