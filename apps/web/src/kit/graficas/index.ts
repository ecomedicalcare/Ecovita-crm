/**
 * Gráficas del kit (dash-1 · regla de Carlos, 28-nov-2026, docs/flujo-migracion.md §1i). Barras y mapas de calor llevan
 * su vista 3D y la burbuja de estado. `Grafica` (Chart.js, para líneas y donas) se importa aparte, de
 * '@/kit/graficas/Grafica', para que Chart.js no entre en la carga inicial.
 */
export { BarrasEstado, type PuntoBarra } from './BarrasEstado';
export { MapaCalor, type PropsCalor } from './MapaCalor';
export { BurbujaEstado, type DatosBurbuja } from './BurbujaEstado';
export { ConmutadorVista } from './ConmutadorVista';
export { useVista3D, type Vista } from './useVista3D';
export { TarjetaGrafica } from './TarjetaGrafica';
export { descargarImagen } from './imagen';
export { BarrasSeries, type SerieBarras } from './BarrasSeries';
export { GraficaBarras } from './GraficaBarras';
export { calendarioSemanas, DIAS_SEMANA } from './calendario';
