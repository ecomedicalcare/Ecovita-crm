import { memo, useCallback } from 'react';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { usePaleta } from '../usePaleta';
import { cfgAreaApilada, totalEn, type SerieArea } from './areaApilada';
import { Lienzo } from './Lienzo';

export type { SerieArea };

interface Props {
  /** Eje horizontal (meses, semanas, días). */
  etiquetas: string[];
  series: SerieArea[];
  /** Nombre de la gráfica para el lector de pantalla (aria-label y título de la tabla). */
  etiqueta: string;
  /** Cómo se escribe un valor (moneda, citas…). Por defecto, el número con separadores es-DO. */
  formato?: (v: number) => string;
  /** Alto con una clase de Tailwind; por defecto h-64. */
  className?: string;
}

const numero = (v: number) => v.toLocaleString('es-DO');

/**
 * Área apilada del kit (ronda ui-5, plan-ui-por-modulo «Qué gráfica usa cada módulo»): un total con sus partes en el
 * tiempo (salario + aportes en Nómina, citas por canal en Agenda y Reportes). Cada parte se apila sobre la anterior y el
 * globo dice el valor de cada una y el total. Colores de usePaleta() (sigue Personalizar, claro y oscuro); sin vista 3D,
 * que es solo para barras y calor (§1i). Debajo va una tabla oculta con los mismos datos para el lector de pantalla.
 * Se importa de '@/kit/graficas/AreaApilada' (no del índice) para que Chart.js no entre en la carga inicial.
 */
export const AreaApilada = memo(function AreaApilada({ etiquetas, series, etiqueta, formato = numero, className }: Props) {
  const pal = usePaleta();
  const cfg = useCallback(() => cfgAreaApilada(etiquetas, series, pal.series, formato), [etiquetas, series, formato, pal]);
  // Sin datos: el vacío del kit en el mismo alto, para que la tarjeta no salte cuando lleguen
  if (!etiquetas.length || !series.length) return <Vacio titulo="Sin datos en este período" className={cn('h-64', className)} />;
  return (
    <div className={cn('relative h-64', className)}>
      <Lienzo cfg={cfg} etiqueta={etiqueta} />
      {/* sr-only va en un div: una tabla no recorta su contenido y ensancharía la página a 240 px */}
      {/* El nombre ya lo da el aria-label del lienzo: la tabla va sin caption para no leerlo dos veces */}
      <div className="sr-only"><table>
        <thead>
          <tr><th scope="col">Período</th>{series.map((s, j) => <th key={j} scope="col">{s.nombre}</th>)}<th scope="col">Total</th></tr>
        </thead>
        <tbody>
          {etiquetas.map((e, i) => (
            <tr key={i}><th scope="row">{e}</th>{series.map((s, j) => <td key={j}>{formato(s.valores[i] ?? 0)}</td>)}<td>{formato(totalEn(series, i))}</td></tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
});
