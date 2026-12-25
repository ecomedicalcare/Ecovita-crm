// CSS del certificado. doc-2b: las franjas leen --fr-* (color elegido en el diseño) con el valor de siempre de respaldo.
const L = 'var(--fr-linea,#0284c7)', F = 'var(--fr-fondo,#f1f5fb)';
export const CSS_MPDF = `
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family:Arial,Helvetica,sans-serif; font-size:13px; color:#1e293b; line-height:1.7; background:#fff; }
.membrete-table  { width:100%; border-collapse:collapse; border-bottom:3px solid ${L};
                   background:var(--fr-fondo,#eef4fc); background-image:linear-gradient(135deg,var(--fr-fuerte,#e6effb) 0%,var(--fr-suave,#f6f9fe) 60%,#ffffff 100%);
                   padding-bottom:8px; margin-bottom:10px; }
.membrete-table td { padding-top:7px; padding-bottom:7px; }
.centro-nombre   { font-size:20px; font-weight:bold; color:#1e3a8a; text-align:left; }
.centro-sub      { font-size:8.5px; color:#64748b; margin-top:2px; text-align:left; }
.cert-num-badge  { background:${L}; color:#fff; padding:2px 7px; border-radius:3px;
                   font-size:8px; font-weight:bold; font-family:monospace; letter-spacing:.06em; }
.alert-anulado   { background:#fef2f2; border:1.2px solid #fca5a5; border-radius:4px;
                   padding:5px 10px; margin-bottom:8px; font-size:11px;
                   color:#b91c1c; font-weight:bold; }
.cert-title      { text-align:center; margin-top:4px; margin-bottom:4px; }
.cert-title h1   { font-size:18px; font-weight:700; color:#1e3a8a; letter-spacing:.08em; }
.cert-title h2   { font-size:13px; color:${L}; font-weight:600; margin-top:1px; }
.cert-city       { color:#64748b; font-size:12px; text-align:center; margin-bottom:8px; }
.cert-text-block { font-size:12px; line-height:1.75; color:#1e293b; text-align:justify;
                   border-left:3px solid ${L}; padding:7px 10px;
                   background:var(--fr-suave,#f6f9fe); margin-bottom:8px; }
.tbl-pac         { width:100%; border-collapse:collapse; margin-bottom:10px; font-size:10px; }
.tbl-pac th      { background:${F}; color:${L}; padding:4px 8px; border-bottom:1.5px solid ${L};
                   text-align:left; font-weight:bold; font-size:9px; letter-spacing:1px; text-transform:uppercase; }
.tbl-pac td      { padding:4px 8px; border-bottom:0.7px solid #cbd5e1; color:#1e293b; font-size:11px; font-weight:bold; }
.tbl-pac tr.alt td { background:#fafcff; }
.tbl-pac td.lbl  { font-weight:normal; color:#64748b; width:38%; font-size:10px; }
.tbl-sv          { width:100%; border-collapse:collapse; margin-bottom:10px; font-size:10px; }
.tbl-sv th       { background:${F}; color:${L}; padding:4px 8px; border-bottom:1.5px solid ${L}; text-align:left;
                   font-weight:bold; font-size:9px; letter-spacing:1px; text-transform:uppercase; }
.tbl-sv td       { padding:4px 8px; border-bottom:0.7px solid #cbd5e1; font-size:11px; }
.tbl-sv td.lbl   { color:#64748b; font-weight:normal; width:38%; }
.tbl-sv td.val   { color:#1e293b; font-weight:bold; }
.sv-no-data      { font-size:10px; color:#94a3b8; font-style:italic; padding:6px 8px;
                   background:#f8fafc; border:1px dashed #cbd5e1; border-radius:4px; text-align:center; }
.firma-table     { width:100%; border-collapse:collapse; margin-top:10px; }
.firma-img       { max-height:85px; margin-bottom:1px; display:block; }
.sello-img       { max-width:85px; max-height:85px; object-fit:contain; opacity:.88; border-radius:4px; margin-bottom:4px; }
.firma-linea-hr  { border:none; border-top:1.0px solid #1e3a8a; margin:1px 0 4px 0; }
.firma-nombre    { font-weight:700; font-size:12px; color:#1e3a8a; }
.firma-sub       { font-size:10px; color:#1e3a8a; margin-top:2px; }
.qr-caption      { font-size:9px; color:#64748b; margin-top:2px; text-align:center; }
.footer-table    { width:100%; border-collapse:collapse; border-top:1.5px solid ${L}; margin-top:14px; padding-top:6px; background:${F}; }
.footer-table td { font-size:12px; color:#334155; padding-top:5px; }
.footer-left     { text-align:left; }
.footer-right    { text-align:right; }
`;
