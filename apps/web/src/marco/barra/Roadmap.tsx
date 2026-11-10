import { useEffect, useState } from 'react';

/**
 * Barra del roadmap (sidebar.php + sidebar.js › setupProgressBar): valores que se mantienen a mano en el CRM, no salen
 * del catálogo. Al cargar, los segmentos crecen desde 0 (salvo con «reducir movimiento»).
 * Si en el CRM cambian estos números ($total_modulos, $live_modulos, $f1/$f2/$f3_modulos), se cambian aquí.
 */
const TOTAL = 43;
const EN_USO = 22;
const F1 = 2;
const F2 = 4;
const F3 = 5;
const pct = (n: number) => Math.round((n / TOTAL) * 1000) / 10;

export function Roadmap() {
  const reducido = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [crecido, setCrecido] = useState(reducido);
  useEffect(() => {
    if (reducido) return;
    const t = window.setTimeout(() => setCrecido(true), 250);
    return () => window.clearTimeout(t);
  }, [reducido]);
  const ancho = (n: number) => (crecido ? `${pct(n)}%` : '0');

  return (
    <div className="crm-sidebar-progress" data-live={EN_USO} data-total={TOTAL} data-f1={F1} data-f2={F2} data-f3={F3}>
      <div className="crm-progress-label">
        <span>Roadmap</span>
        <strong>
          {EN_USO}/{TOTAL} módulos
        </strong>
      </div>
      <div className="crm-progress-track" title={`${EN_USO} en uso (${pct(EN_USO)}%) · F1 ${pct(F1)}% · F2 ${pct(F2)}% · F3 ${pct(F3)}%`}>
        <div className="crm-progress-seg seg-live" style={{ width: ancho(EN_USO) }} />
        <div className="crm-progress-seg seg-f1" style={{ width: ancho(F1) }} />
        <div className="crm-progress-seg seg-f2" style={{ width: ancho(F2) }} />
        <div className="crm-progress-seg seg-f3" style={{ width: ancho(F3) }} />
      </div>
    </div>
  );
}
