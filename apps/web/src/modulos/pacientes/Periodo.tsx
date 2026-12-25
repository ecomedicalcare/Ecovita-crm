import { Alternar } from '@/kit';

/** Va aparte de Analisis para que Chart.js baje solo al abrir el panel «Resumen» (M4, 25-dic-2026). */
const PERIODOS: [string, string][] = [['12s', '12 semanas'], ['6m', '6 meses'], ['12m', '12 meses']];

/** Periodo de la gráfica de altas: va en la cabecera de esa misma gráfica. */
export function Periodo({ valor, poner }: { valor: string; poner: (p: string) => void }) {
  return <Alternar etiqueta="Periodo de la gráfica de altas" valor={valor} onCambiar={poner} opciones={PERIODOS.map(([v, t]) => ({ valor: v, etiqueta: t }))} />;
}
