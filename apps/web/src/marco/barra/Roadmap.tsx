import { useEffect, useState } from 'react';

/**
 * Roadmap (sidebar.php + sidebar.js › setupProgressBar): valores que se mantienen a mano en el CRM, no salen
 * del catálogo. Al cargar, los segmentos crecen desde 0 (salvo con «reducir movimiento»).
 * Si en el CRM cambian estos números ($total_modulos, $live_modulos, $f1/$f2/$f3_modulos), se cambian aquí.
 */
const TOTAL = 43;
const EN_USO = 22;
const F1 = 2;
const F2 = 4;
const F3 = 5;
const pct = (n: number) => Math.round((n / TOTAL) * 1000) / 10;

/**
 * El roadmap salió del menú lateral (pedido de Carlos): ahora es una pastilla del pie, junto a la versión, con la misma
 * barra de cuatro tramos (en uso, F1, F2, F3) en pequeño.
 */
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
    <span className="eco-roadmap" title={`Roadmap: ${EN_USO} de ${TOTAL} módulos en uso (${pct(EN_USO)}%) · F1 ${pct(F1)}% · F2 ${pct(F2)}% · F3 ${pct(F3)}%`}>
      Roadmap <b>{EN_USO}/{TOTAL}</b>
      <span className="eco-roadmap__barra" aria-hidden="true">
        <i className="seg-live" style={{ width: ancho(EN_USO) }} />
        <i className="seg-f1" style={{ width: ancho(F1) }} />
        <i className="seg-f2" style={{ width: ancho(F2) }} />
        <i className="seg-f3" style={{ width: ancho(F3) }} />
      </span>
    </span>
  );
}
