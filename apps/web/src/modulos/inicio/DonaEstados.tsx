import { useCallback } from 'react';
import type { Estados } from '@ecovita/shared';
import { Icono, Tarjeta } from '@/kit';
import { Grafica } from '@/kit/graficas/Grafica';
import { ESTADO_CITA } from './estadosCita';
import { MINI } from './clases';

// Colores semánticos del kit (siguen claro y oscuro); la dona los lee ya resueltos porque Chart.js pinta en canvas.
// Un solo getComputedStyle por dibujo (cada llamada obligaba al navegador a recalcular estilos).
const resueltos = (vs: string[]) => { const cs = getComputedStyle(document.documentElement); return vs.map((v) => cs.getPropertyValue(v).trim()); };

/** Dona «Estado de las citas»: solo los estados con citas, para que la leyenda no liste partes vacías (M2, 24-dic). */
export function DonaEstados({ est }: { est: Estados }) {
  const partes = Object.entries(ESTADO_CITA).map(([k, [n, c]]) => ({ n, c, v: est[k as keyof Estados] ?? 0 })).filter((p) => p.v > 0);
  // cfg estable (Lienzo): una función nueva en cada render volvía a animar la dona 700 ms con cualquier cambio de la
  // pantalla, como abrir o cerrar el menú lateral (28-dic-2026). Solo cambia cuando cambian las cifras.
  const firma = partes.map((p) => `${p.c}:${p.v}`).join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cfg = useCallback(() => ({ type: 'doughnut' as const, data: { labels: partes.map((p) => p.n),
    datasets: [{ data: partes.map((p) => p.v), backgroundColor: resueltos(partes.map((p) => p.c)), borderWidth: 0 }] },
    options: { cutout: '64%', plugins: { legend: { position: 'bottom' as const, labels: { boxWidth: 10, font: { size: 12 } } } } } }), [firma]);
  return (
    <Tarjeta libre como="article" clase={MINI}>
      <h3><Icono n="chart-pie" />Estado de las citas</h3>
      <Grafica alto={220} etiqueta={`Estado de las citas: ${partes.map((p) => `${p.n} ${p.v}`).join(', ')}`}
        cfg={cfg} />
    </Tarjeta>
  );
}
