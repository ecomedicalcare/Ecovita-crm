import type { ChartConfiguration, TooltipItem } from 'chart.js';
import { conAlfa } from '../temaChart';

/** Una parte del total: su nombre, un valor por etiqueta y, si hace falta, su color (si no, la serie de la paleta). */
export interface SerieArea { nombre: string; valores: number[]; color?: string }

/** Suma de las partes en la posición `i` (lo que dice el globo y la tabla oculta). */
export const totalEn = (series: SerieArea[], i: number) => series.reduce((t, s) => t + (s.valores[i] ?? 0), 0);

/**
 * Configuración de Chart.js del área apilada (ui-5). Pura para poder probarla: la primera parte se rellena hasta el
 * eje y cada una de las demás hasta la anterior; el eje vertical apila. Relleno plano al 35 %: el degradado del tema
 * (`crmGradient`) no se usa aquí porque cambiaría el relleno y rompería el apilado. El eje lleva solo la cifra; la
 * unidad (`formato`) va en el globo y en la tabla, para no repetirla en cada número.
 */
export function cfgAreaApilada(etiquetas: string[], series: SerieArea[], paleta: string[], formato: (v: number) => string): ChartConfiguration<'line'> | null {
  if (!etiquetas.length || !series.length) return null;
  // La 3.ª serie de la paleta del tema es el final del degradado y se parece a la 2.ª: en capas pegadas no se
  // distinguirían, así que va al final (con otra paleta de Personalizar solo cambia el orden)
  const colores = paleta.length > 3 ? [paleta[0]!, paleta[1]!, ...paleta.slice(3), paleta[2]!] : paleta;
  return {
    type: 'line',
    data: {
      labels: etiquetas,
      datasets: series.map((s, i) => {
        const color = s.color ?? colores[i % colores.length]!;
        return { label: s.nombre, data: s.valores, borderColor: color, backgroundColor: String(conAlfa(color, 0.35)), fill: i === 0 ? 'origin' : '-1', pointRadius: 0 };
      }),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: { grid: { display: false } },
        y: { stacked: true, beginAtZero: true, ticks: { precision: 0, callback: (v) => Number(v).toLocaleString('es-DO') } },
      },
      plugins: {
        tooltip: {
          callbacks: {
            label: (c: TooltipItem<'line'>) => `${c.dataset.label}: ${formato(c.parsed.y ?? 0)}`,
            footer: (items: TooltipItem<'line'>[]) => `Total: ${formato(items.reduce((t, c) => t + (c.parsed.y ?? 0), 0))}`,
          },
        },
      },
    },
  };
}
