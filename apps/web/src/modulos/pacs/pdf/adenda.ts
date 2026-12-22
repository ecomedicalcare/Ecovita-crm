import type { PdfCtxPacs } from '@ecovita/shared';
import { h, nl } from '../../evaluaciones/pdf/piezas';

/**
 * pacs-m2 · F5 (Carlos, 22-dic-2026: «Adenda firmada aparte»): cada adenda va debajo del informe, con su número, su
 * fecha y la firma del médico que la agregó. El informe de arriba no cambia: la adenda solo se suma.
 */
const fecha = (f: string) => new Date(`${f.replace(' ', 'T').slice(0, 16)}:00`);
const dmyh = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} `
  + `${String(d.getHours() % 12 || 12).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'am' : 'pm'}`;

export const CSS_ADENDA = `.px-adenda { margin-top:8mm; border:0.5pt solid #cbd5e1; border-left:1mm solid #b45309; padding:3mm 4mm; break-inside:avoid; }
.px-adenda__t { font-size:8pt; font-weight:bold; letter-spacing:1px; color:#92400e; text-transform:uppercase; margin:0 0 2mm; }
.px-adenda__f { margin-top:4mm; font-size:8pt; color:#1e293b; }`;

/** Una pieza por adenda (para que `paginar` las reparta); [] si no hay. */
export function piezasAdendas(ctx: PdfCtxPacs): string[] {
  const { cfg } = ctx;
  return (ctx.adendas ?? []).map((a, i, todas) => {
    const m = a.medico, f = fecha(a.firmado);
    const firma = cfg.firma && m?.firma ? `<img src="${m.firma}" alt="" style="width:${Math.min(cfg.firma_w, 40)}mm;height:${Math.min(cfg.firma_h, 12)}mm;object-fit:contain;object-position:left bottom"><br>` : '';
    return `<div class="px-adenda"><p class="px-adenda__t">Adenda${todas.length > 1 ? ` ${i + 1}` : ''} &middot; agregada al informe firmado</p>
<div class="txt">${nl(a.texto)}</div>
<div class="px-adenda__f">${firma}<strong>${m ? `${h(m.titulo)} ${h(m.nombre)}` : 'Médico'}</strong>${m?.exequatur ? ` &middot; Exequátur: ${h(m.exequatur)}` : ''}
<br><span style="color:#047857">Adenda firmada el ${dmyh(f)}</span></div></div>`;
  });
}
