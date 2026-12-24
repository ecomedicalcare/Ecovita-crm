import type { Estados } from '@ecovita/shared';
import { Icono, Tarjeta } from '@/kit';
import { Grafica } from '@/kit/graficas/Grafica';
import { ESTADO_CITA } from './estadosCita';
import { MINI } from './clases';

// Colores semánticos del kit (siguen claro y oscuro); la dona los lee ya resueltos porque Chart.js pinta en canvas.
const resuelto = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

/** Dona «Estado de las citas»: solo los estados con citas, para que la leyenda no liste partes vacías (M2, 24-dic). */
export function DonaEstados({ est }: { est: Estados }) {
  const partes = Object.entries(ESTADO_CITA).map(([k, [n, c]]) => ({ n, c, v: est[k as keyof Estados] ?? 0 })).filter((p) => p.v > 0);
  return (
    <Tarjeta libre como="article" clase={MINI}>
      <h3><Icono n="chart-pie" />Estado de las citas</h3>
      <Grafica alto={220} etiqueta={`Estado de las citas: ${partes.map((p) => `${p.n} ${p.v}`).join(', ')}`}
        cfg={() => ({ type: 'doughnut', data: { labels: partes.map((p) => p.n),
          datasets: [{ data: partes.map((p) => p.v), backgroundColor: partes.map((p) => resuelto(p.c)), borderWidth: 0 }] },
          options: { cutout: '64%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 12 } } } } } })} />
    </Tarjeta>
  );
}
