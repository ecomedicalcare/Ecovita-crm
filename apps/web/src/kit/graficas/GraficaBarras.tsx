import { memo, useMemo } from 'react';
import * as C from './clases';
import { BarrasSeries, type SerieBarras } from './BarrasSeries';
import { ConmutadorVista } from './ConmutadorVista';
import { useVista3D } from './useVista3D';

/**
 * Adaptador de dash-7: los módulos ya migrados tenían sus barras en Chart.js (`{ type: 'bar', data, options }`). Este
 * componente recibe esa MISMA configuración y la dibuja con BarrasSeries (2D · 3D y burbuja, §1i), así el cambio en cada
 * módulo es de una línea. Toma: etiquetas, cada dataset (nombre, datos, color si es un texto, `type: 'line'` como línea),
 * `stacked` de los ejes y `indexAxis: 'y'` (horizontal). El selector 2D · 3D va arriba a la derecha de la gráfica.
 */
type Ds = { label?: string; data?: unknown[]; backgroundColor?: unknown; borderColor?: unknown; type?: string };
type CfgChart = { data?: { labels?: unknown[]; datasets?: Ds[] }; options?: { indexAxis?: string; scales?: Record<string, { stacked?: boolean } | undefined> } };

export const GraficaBarras = memo(function GraficaBarras({ cfg, clave, etiqueta, formato, alto, etiquetaPico }: {
  cfg: () => unknown; clave: string; etiqueta: string; formato?: (v: number) => string; alto?: number; etiquetaPico?: string;
}) {
  const [vista, setVista, giro, girar] = useVista3D(clave);
  const c = useMemo(() => cfg() as CfgChart, [cfg]);
  const etiquetas = (c.data?.labels ?? []).map((l) => (Array.isArray(l) ? l.join(' ') : String(l ?? '')));
  const series: SerieBarras[] = (c.data?.datasets ?? []).map((d) => {
    const col = d.type === 'line' ? d.borderColor ?? d.backgroundColor : d.backgroundColor;
    return { nombre: d.label ?? '', valores: (d.data ?? []).map((v) => Number(v) || 0), color: typeof col === 'string' ? col : undefined, tipo: d.type === 'line' ? 'linea' : 'barra' };
  });
  const sc = c.options?.scales ?? {}, apilado = !!(sc.x?.stacked || sc.y?.stacked), horizontal = c.options?.indexAxis === 'y';
  return (
    <div className={C.GRAFBARRAS} style={alto ? { minHeight: alto } : undefined}>
      <div className={C.GRAFBARRAS_HER}><ConmutadorVista vista={vista} onVista={setVista} onGirar={girar} /></div>
      <BarrasSeries etiquetas={etiquetas} series={series} vista={vista} giro={giro} apilado={apilado} horizontal={horizontal} etiqueta={etiqueta}
        formato={formato} etiquetaPico={etiquetaPico} />
    </div>
  );
});
