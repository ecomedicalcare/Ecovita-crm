import { sinMovimiento } from './formato';

/**
 * Tema de Chart.js del CRM = CrmModern.chartTheme() (crm-modern.js §3): barras y arcos redondeados, línea
 * suave, tooltip tipo vidrio, leyenda con puntos y animación de entrada (apagada con «reducir movimiento»).
 * Un dataset con `crmGradient: true` recibe degradado. Recibe la clase Chart como parámetro: el kit no
 * depende de Chart.js; el módulo que tenga gráficas lo instala y llama aplicarTemaChart(Chart) una vez.
 * Se vuelve a aplicar solo si cambia el tema (data-theme).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type ChartLike = { defaults: any; register: (...p: any[]) => void };

/** Colores de Chart.js según el tema: salen de los tokens --graf-* (claro y oscuro están en la hoja). */
export function colores() {
  // Una sola lectura del estilo para los seis colores
  const c = getComputedStyle(document.documentElement);
  const t = (n: string, d: string) => c.getPropertyValue(n).trim() || d;
  return {
    texto: t('--graf-texto', '#475569'),
    grid: t('--graf-rejilla', 'rgb(100 116 139 / 0.12)'),
    ttBg: t('--graf-globo-fondo', '#fff'),
    ttTitulo: t('--graf-globo-titulo', '#0f172a'),
    ttCuerpo: t('--graf-globo-texto', '#334155'),
    ttBorde: t('--graf-globo-borde', 'rgb(148 163 184 / 0.4)'),
  };
}

/** '#10b981' → 'rgba(16,185,129,a)'. Cualquier otro formato se devuelve igual. */
export function conAlfa(color: unknown, a: number) {
  if (typeof color !== 'string') return color;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return color;
  let h = m[1]!;
  if (h.length === 3) h = h[0]! + h[0] + h[1] + h[1] + h[2] + h[2];
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
}

/** Plugin: convierte en degradado los datasets marcados con crmGradient: true. */
const PLUGIN_SUAVE = {
  id: 'crmSuave',
  beforeUpdate(chart: any) {
    chart.data.datasets.forEach((ds: any) => {
      if (!ds.crmGradient || ds._crmListo) return;
      ds._crmListo = true;
      const tipo = ds.type || chart.config.type;
      const base = tipo === 'line' ? ds.borderColor || ds.backgroundColor : ds.backgroundColor;
      if (typeof base !== 'string') return;
      const horizontal = chart.options && chart.options.indexAxis === 'y';
      if (tipo === 'line') ds.fill = true;
      ds.backgroundColor = (contexto: any) => {
        const area = contexto.chart.chartArea;
        if (!area) return conAlfa(base, 0.5);
        const g = contexto.chart.ctx.createLinearGradient(horizontal ? area.left : 0, area.top, horizontal ? area.right : 0, area.bottom);
        if (tipo === 'line') (g.addColorStop(0, conAlfa(base, 0.3)), g.addColorStop(1, conAlfa(base, 0)));
        else if (horizontal) (g.addColorStop(0, conAlfa(base, 0.55)), g.addColorStop(1, conAlfa(base, 1)));
        else (g.addColorStop(0, conAlfa(base, 1)), g.addColorStop(1, conAlfa(base, 0.5)));
        return g;
      };
    });
  },
};

let registrado: ChartLike | null = null;

/** Personalizar › Gráficos (crmPrefs.graficos): esquinas, líneas, cuadrícula, animación y leyenda de todas las gráficas. */
export function prefsGraficos(): { paleta: string; esquinas: string; lineas: string; cuadricula: boolean; animacion: boolean; leyenda: string } {
  const d = { paleta: 'tema', esquinas: 'redondeadas', lineas: 'suaves', cuadricula: true, animacion: true, leyenda: 'abajo' };
  try { return { ...d, ...((JSON.parse(localStorage.getItem('crmPrefs') || '{}') as { graficos?: object }).graficos ?? {}) }; } catch { return d; }
}

export function aplicarTemaChart(Chart: ChartLike): boolean {
  if (!Chart?.defaults) return false;
  try {
    const d = Chart.defaults;
    const c = colores();
    const familia = getComputedStyle(document.body).fontFamily;
    if (familia) d.font.family = familia;
    d.color = c.texto;
    d.borderColor = c.grid;
    // Al abrir o cerrar el menú lateral el ancho cambia en cada cuadro de la transición: sin espera, cada gráfica se
    // redibujaba en todos esos cuadros (el Dashboard tiene varias). Con 150 ms se dibuja una vez al llegar (28-dic-2026).
    d.resizeDelay = 150;
    // No reemplazar d.animation por un objeto nuevo (Chart.js fallaría con «this._fn is not a function»)
    const g = prefsGraficos();
    if (sinMovimiento() || !g.animacion) d.animation = false;
    else if (d.animation && typeof d.animation === 'object') (d.animation.duration = 500), (d.animation.easing = 'easeOutQuint');
    else d.animation = { duration: 500, easing: 'easeOutQuint' };
    d.elements.bar.borderRadius = g.esquinas === 'rectas' ? 0 : 8;
    d.elements.bar.borderSkipped = false;
    d.elements.arc.borderRadius = g.esquinas === 'rectas' ? 0 : 6;
    d.elements.arc.borderWidth = 0;
    d.elements.line.tension = g.lineas === 'rectas' ? 0 : 0.35;
    if (!g.cuadricula) d.borderColor = 'transparent';
    d.elements.line.borderWidth = 2.5;
    d.elements.point.radius = 0;
    d.elements.point.hoverRadius = 5;
    d.elements.point.hitRadius = 12;
    if (d.datasets?.doughnut) d.datasets.doughnut.spacing = 2;
    const t = d.plugins.tooltip;
    Object.assign(t, { backgroundColor: c.ttBg, titleColor: c.ttTitulo, bodyColor: c.ttCuerpo, footerColor: c.ttTitulo, borderColor: c.ttBorde, borderWidth: 1, cornerRadius: 12, padding: 10, boxPadding: 4, usePointStyle: true });
    d.plugins.legend.labels.usePointStyle = true;
    d.plugins.legend.labels.pointStyle = 'circle';
    d.plugins.legend.display = g.leyenda !== 'oculta';
    d.plugins.legend.position = g.leyenda === 'arriba' ? 'top' : 'bottom';
  } catch {
    return false;
  }
  if (registrado !== Chart) {
    Chart.register(PLUGIN_SUAVE);
    // Si el usuario cambia de tema, los valores por defecto se actualizan para las gráficas siguientes
    new MutationObserver(() => aplicarTemaChart(Chart)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('crm:preferencias', () => aplicarTemaChart(Chart));
    registrado = Chart;
  }
  return true;
}
