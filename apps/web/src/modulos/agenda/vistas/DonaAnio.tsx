import { Grafica } from '@/kit/graficas/Grafica';
import { DONA } from './clasesAnio';

/**
 * Dona «Estado de las citas» del resumen anual con la pieza del kit (GRA-005, Carlos 24-dic-2026: «Aplicar todo lo
 * propuesto»). Va en su propio archivo para que Chart.js baje solo al abrir la vista Año. La leyenda con cifras y % la
 * pone ResumenAnio debajo, así que la de Chart.js se apaga.
 */
export default function DonaAnio({ valores, centro, sub, detalle }: { valores: { n: string; v: number; c: string }[]; centro: string; sub: string; detalle: string }) {
  const partes = valores.filter((x) => x.v > 0);
  return (
    <div className={DONA.raiz}>
      <Grafica alto={176} etiqueta={`${centro} ${sub}: ${detalle}`}
        cfg={() => ({ type: 'doughnut', data: { labels: partes.map((p) => p.n), datasets: [{ data: partes.map((p) => p.v), backgroundColor: partes.map((p) => p.c), borderWidth: 0 }] },
          options: { cutout: '70%', plugins: { legend: { display: false } } } })} />
      <div className={DONA.centro} aria-hidden="true"><b>{centro}</b><span>{sub}</span></div>
    </div>
  );
}
