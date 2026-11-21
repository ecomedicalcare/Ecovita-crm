import type { FiltrosRs } from '@ecovita/shared';
import { Chart } from 'chart.js';
import { guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { CARTA } from '../../evaluaciones/pdf/hoja';
import { paginar } from '../../evaluaciones/pdf/paginar';
import { datosPdf } from '../api';
import { graficasRs } from '../graficas';
import { documentoRs } from './documento';

/**
 * «Descargar PDF» (O4): pide los datos completos (la API lo anota en la bitácora con sus filtros), dibuja cada gráfica en
 * un lienzo aparte en colores de papel, las pone como imagen en el documento y lo reparte en hojas carta. Nada pasa por
 * la sesión del servidor (el CRM las subía con preparar_pdf).
 */
function imagen(cfg: ReturnType<ReturnType<typeof graficasRs>[number]['cfg']>): string | null {
  if (!cfg) return null;
  const cv = document.createElement('canvas');
  cv.width = 760; cv.height = 380;
  cv.style.cssText = 'position:fixed;left:-10000px;top:0;width:760px;height:380px';
  document.body.appendChild(cv);
  try {
    const c = new Chart(cv, { ...cfg, options: { ...cfg.options, responsive: false, animation: false, devicePixelRatio: 2 } } as never);
    const url = c.toBase64Image('image/png');
    c.destroy();
    return url;
  } finally { cv.remove(); }
}

export async function descargarPdfRs(f: FiltrosRs): Promise<void> {
  const r = await datosPdf(f);
  const graficas = graficasRs(r.datos).map((g) => ({ titulo: g.titulo, img: imagen(g.cfg('#475569', 'rgba(100,116,139,.18)', false)) }));
  const bytes = await htmlABytes(documentoRs(r, graficas), CARTA[0], CARTA[1], undefined, paginar);
  const nombre = (r.empresa?.nombre ?? 'todas-las-empresas').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  guardar(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), `reporte-salud-${nombre}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
