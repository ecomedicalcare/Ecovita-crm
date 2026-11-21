import { CATS_IMC, CATS_PRESION, CLASIF_RS, ORDEN_CLASIF, RANGOS_EDAD, type DatosRs } from '@ecovita/shared';
import type { ChartConfiguration } from 'chart.js';

/**
 * Las 8 gráficas del reporte (reporte-salud.js), una vez para la pantalla y el PDF. M12: colores de la paleta Okabe-Ito
 * (se distinguen con daltonismo) y cada una con su tabla de datos (`filas`) para «Ver datos» y lectores de pantalla.
 */
export const OKABE = ['#0072B2', '#E69F00', '#009E73', '#D55E00', '#56B4E9', '#CC79A7', '#F0E442', '#000000'];
const COLOR_CLASIF: Record<string, string> = { sano: '#009E73', tratado: '#0072B2', referido: '#E69F00', enfermo_sin_tratamiento: '#D55E00' };

export interface GraficaRs { id: string; titulo: string; ico: string; ancha?: boolean; filas: [string, number][]; cfg: (txt: string, grid: string, animar: boolean) => ChartConfiguration | null }

const con = (o: Record<string, number>, orden: readonly string[]) => orden.map((k) => [k, o[k] ?? 0] as [string, number]).filter(([, v]) => v > 0);

export function graficasRs(d: DatosRs): GraficaRs[] {
  const base = (animar: boolean, txt: string) => ({ responsive: true, maintainAspectRatio: false, animation: animar ? { duration: 700, easing: 'easeOutQuart' as const } : false as const,
    plugins: { legend: { position: 'bottom' as const, labels: { color: txt, boxWidth: 10, usePointStyle: true } } } });
  const dona = (filas: [string, number][], colores: string[]) => (txt: string, _g: string, animar: boolean): ChartConfiguration | null => (!filas.length ? null : {
    type: 'doughnut', data: { labels: filas.map(([k]) => k), datasets: [{ data: filas.map(([, v]) => v), backgroundColor: colores, borderWidth: 0 }] },
    options: { ...base(animar, txt), cutout: '62%' } as ChartConfiguration['options'] });
  const barras = (filas: [string, number][], color: string | string[], horizontal = false) => (txt: string, grid: string, animar: boolean): ChartConfiguration | null => (!filas.length ? null : {
    type: 'bar', data: { labels: filas.map(([k]) => k), datasets: [{ data: filas.map(([, v]) => v), backgroundColor: color, borderRadius: 6 }] },
    options: { ...base(animar, txt), indexAxis: horizontal ? 'y' : 'x', plugins: { legend: { display: false } },
      scales: { x: { ticks: { color: txt, precision: 0 }, grid: { display: horizontal, color: grid }, beginAtZero: true }, y: { ticks: { color: txt, precision: 0 }, grid: { display: !horizontal, color: grid }, beginAtZero: true } } } });
  const dist = ORDEN_CLASIF.map((k) => [CLASIF_RS[k].plural, d.kpi[k]] as [string, number]).filter(([, v]) => v > 0);
  const colDist = ORDEN_CLASIF.filter((k) => d.kpi[k] > 0).map((k) => COLOR_CLASIF[k]!);
  const enf = d.enfermedades.map((e) => [e.nombre, e.cantidad] as [string, number]);
  const sexo = ([['Masculino', d.sexo.M], ['Femenino', d.sexo.F], ['Sin especificar', d.sexo.otro]] as [string, number][]).filter(([, v]) => v > 0);
  const edad = con(d.edad, RANGOS_EDAD), imc = con(d.imc, CATS_IMC), pa = con(d.presion, CATS_PRESION);
  const act: [string, number][] = [['Adecuada', d.actividad.adecuada], ['Insuficiente', d.actividad.insuficiente], ['Sedentarismo', d.actividad.sedentarismo]];
  const hab = d.habitos, habFilas: [string, number][] = [['Tabaquismo', hab.tabaco.si], ['Alcohol', hab.alcohol.si], ['Sustancias', hab.drogas.si]];
  return [
    { id: 'distribucion', titulo: 'Distribución general', ico: 'chart-pie', filas: dist, cfg: dona(dist, colDist) },
    { id: 'enfermedades', titulo: 'Enfermedades más frecuentes', ico: 'activity', ancha: true, filas: enf, cfg: barras(enf, '#0072B2', true) },
    { id: 'sexo', titulo: 'Por sexo', ico: 'users', filas: sexo, cfg: dona(sexo, ['#0072B2', '#CC79A7', '#999999']) },
    { id: 'edad', titulo: 'Por rango de edad', ico: 'cake', filas: edad, cfg: barras(edad, '#56B4E9') },
    { id: 'imc', titulo: 'Índice de masa corporal', ico: 'scale', filas: imc, cfg: barras(imc, ['#56B4E9', '#009E73', '#F0E442', '#E69F00', '#D55E00', '#CC79A7'].slice(0, CATS_IMC.length).filter((_, i) => (d.imc[CATS_IMC[i]!] ?? 0) > 0)) },
    { id: 'presion', titulo: 'Presión arterial', ico: 'heart-pulse', filas: pa, cfg: barras(pa, ['#009E73', '#F0E442', '#E69F00', '#D55E00', '#CC79A7'].filter((_, i) => (d.presion[CATS_PRESION[i]!] ?? 0) > 0)) },
    { id: 'actividad', titulo: 'Actividad física', ico: 'bike', filas: act.some(([, v]) => v > 0) ? act : [], cfg: (t, g, a) => (act.some(([, v]) => v > 0) ? dona(act, ['#009E73', '#E69F00', '#D55E00'])(t, g, a) : null) },
    { id: 'habitos', titulo: 'Hábitos (tabaco, alcohol y sustancias)', ico: 'cigarette', filas: habFilas,
      cfg: (txt, grid, animar) => (!d.total ? null : {
        type: 'bar', data: { labels: habFilas.map(([k]) => k), datasets: [
          { label: 'Sí', data: [hab.tabaco.si, hab.alcohol.si, hab.drogas.si], backgroundColor: '#D55E00', borderRadius: 6, stack: 'h' },
          { label: 'No', data: [hab.tabaco.no, hab.alcohol.no, hab.drogas.no], backgroundColor: '#56B4E9', borderRadius: 6, stack: 'h' }] },
        options: { ...base(animar, txt), scales: { x: { stacked: true, ticks: { color: txt }, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { color: txt, precision: 0 }, grid: { color: grid } } } } }) },
  ];
}
