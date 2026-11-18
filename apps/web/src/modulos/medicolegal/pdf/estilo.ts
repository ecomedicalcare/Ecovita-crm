import type { PdfDl } from '@ecovita/shared';

/** Hoja de estilos del PDF (documentos_legales_pdf.php · <style>) + márgenes de mPDF (11 / 17 / 13 mm, pie a 6 mm). */
export const PAPEL: Record<PdfDl['cfg']['papel'], [number, number]> = { Letter: [215.9, 279.4], A4: [210, 297], Legal: [215.9, 355.6] };
export const MARGEN = { arriba: 11, abajo: 17, lado: 13, pie: 6 };

export const estilo = (C: string) => `
*{box-sizing:border-box} body{margin:0;font-family:Arial,Helvetica,sans-serif;font-size:9pt;color:#1e293b;line-height:1.45;background:#e2e8f0}
.hoja{background:#fff;margin:14px auto;padding:${MARGEN.arriba}mm ${MARGEN.lado}mm ${MARGEN.abajo}mm;box-shadow:0 10px 30px -12px rgba(15,23,42,.35);position:relative;overflow:hidden}
table{border-collapse:collapse} img{max-width:100%}
.ficha td{padding:3px 8px;vertical-align:top}
.doc-pdf-body{font-size:9pt;line-height:1.5;text-align:justify}
.doc-pdf-body h1,.doc-pdf-body h2,.doc-pdf-body h3,.doc-pdf-body h4{font-weight:bold;color:#0f172a;margin:9px 0 4px;break-after:avoid}
.doc-pdf-body h1{font-size:11pt}.doc-pdf-body h2{font-size:10pt}.doc-pdf-body h3,.doc-pdf-body h4{font-size:9pt}
.doc-pdf-body .doc-num{font-size:8.4pt!important;letter-spacing:.04em;text-transform:uppercase;padding:3px 8px;background:#f1f5f9;border-left:1.6mm solid ${C}}
.doc-pdf-body p{margin:0 0 4px} .doc-pdf-body ul,.doc-pdf-body ol{margin:2px 0 5px 16px;padding:0} .doc-pdf-body li{margin-bottom:2px}
.doc-pdf-body blockquote{border-left:2px solid #cbd5e1;margin:3px 0;padding:0 0 0 8px;color:#334155}
.doc-pdf-body table{width:100%;border-collapse:collapse;margin:3px 0 6px}
.doc-pdf-body td,.doc-pdf-body th{border:.5pt solid #cbd5e1;padding:3px 6px;font-size:8.4pt;text-align:left} .doc-pdf-body th{background:#f8fafc}
.doc-pdf-body .ql-align-center{text-align:center}.doc-pdf-body .ql-align-right{text-align:right}.doc-pdf-body .ql-align-justify{text-align:justify}
.doc-pdf-body .ql-indent-1{padding-left:24px}.doc-pdf-body .ql-indent-2{padding-left:48px}.doc-pdf-body .ql-indent-3{padding-left:72px}
.doc-pdf-body .ql-font-arial{font-family:Arial,Helvetica,sans-serif}.doc-pdf-body .ql-font-times-new-roman{font-family:'Times New Roman',Times,serif}
.doc-pdf-body .ql-font-serif{font-family:Georgia,'Times New Roman',serif}.doc-pdf-body .ql-font-monospace{font-family:'Courier New',monospace}
.cd-sec h3{font-size:8.4pt;font-weight:bold;background:#f1f5f9;border-left:1.6mm solid ${C};padding:3px 8px;margin:9px 0 4px;color:#0f172a;text-transform:uppercase}
.cd-tbl,.consent-table{width:100%;border-collapse:collapse;font-size:8.2pt;margin:3px 0 6px}
.cd-tbl th,.cd-tbl td,.consent-table th,.consent-table td{border:.5pt solid #cbd5e1;padding:3px 7px}
.cd-tbl th,.consent-table th{background:#f8fafc;font-weight:bold;width:24%}
.sec{margin:10px 0 5px;padding:3px 8px;background:#f1f5f9;border-left:1.6mm solid ${C};font-size:8pt;font-weight:bold;color:#0f172a;letter-spacing:.05em;break-after:avoid}
.junto{break-inside:avoid}
.marca{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:5}
.marca span{font:bold 110pt Arial,sans-serif;color:#0f172a;opacity:.08;transform:rotate(-45deg);white-space:nowrap}
.bar{position:sticky;top:0;z-index:9;display:flex;gap:8px;justify-content:center;padding:10px;background:#0f172a}
.bar button{font:600 13px system-ui;padding:8px 16px;border-radius:999px;border:0;cursor:pointer;background:#4f46e5;color:#fff}
.bar button+button{background:#334155}
@media print{
  body{background:#fff} .bar{display:none}
  .hoja{margin:0;padding:0;box-shadow:none;width:auto!important;min-height:0!important;overflow:visible;position:static}
  .marca{position:fixed}
}`;
