/**
 * Certificados (pedido de Carlos, 19-nov-2026): país de destino, apostilla (se apostilla en el MIREX) y los correos al
 * paciente con su plantilla. El HTML del correo se arma aquí para que la vista previa de Plantillas y el correo que sale
 * de la API sean idénticos. No existe en el CRM PHP.
 */
export interface ApostillaCert {
  /** Marcado «para apostillar» al emitir. */
  pedir: boolean;
  /** El documento ya apostillado que se subió (carpeta privada). */
  archivo: { nombre: string; ext: string; fecha: string } | null;
  enviada_en: string | null;
}
export type FiltroApostilla = '' | 'pedida' | 'pendiente' | 'apostillado';
export const FILTROS_APOSTILLA: [FiltroApostilla, string][] = [['', 'Todos'], ['pedida', 'Para apostillar'], ['pendiente', 'Esperando el MIREX'], ['apostillado', 'Apostillados']];

/** Destinos frecuentes (el campo acepta cualquier país). */
export const PAISES_DESTINO = [
  'España', 'Estados Unidos', 'Puerto Rico', 'Canadá', 'Italia', 'Francia', 'Alemania', 'Reino Unido', 'Países Bajos', 'Suiza', 'Portugal',
  'México', 'Panamá', 'Colombia', 'Chile', 'Argentina', 'Brasil', 'Perú', 'Costa Rica', 'Cuba', 'Venezuela', 'Haití', 'Aruba', 'Curazao',
  'Emiratos Árabes Unidos', 'Japón', 'China', 'Corea del Sur', 'Australia',
] as const;

export const limpiarDestino = (v: unknown) => String(v ?? '').replace(/[<>{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);

/* ── Plantilla de correo ─────────────────────────────────────────────────────────────────────── */
export interface PlantillaCorreoCert { asunto: string; cuerpo: string; ap_asunto: string; ap_cuerpo: string }
export const CLAVES_CORREO_CERT: Record<keyof PlantillaCorreoCert, string> = {
  asunto: 'cert_correo_asunto', cuerpo: 'cert_correo_cuerpo', ap_asunto: 'cert_apostilla_asunto', ap_cuerpo: 'cert_apostilla_cuerpo',
};
export const CORREO_CERT_DEFECTO: PlantillaCorreoCert = {
  asunto: 'Su certificado médico — {numero}',
  cuerpo: 'Estimado(a) {paciente}:\n\nAdjunto encontrará su certificado médico {numero} ({tipo}), emitido por {centro} el {fecha}.\n\nPuede comprobar que es auténtico en cualquier momento con el botón de abajo.',
  ap_asunto: 'Su certificado apostillado — {numero}',
  ap_cuerpo: 'Estimado(a) {paciente}:\n\nSu certificado médico {numero} ya fue apostillado por el Ministerio de Relaciones Exteriores (MIREX) y está listo para presentarse en {destino}.\n\nLe adjuntamos el documento apostillado. Consérvelo junto al original.',
};
export const VARIABLES_CORREO_CERT: [string, string][] = [
  ['{paciente}', 'Nombre del paciente'], ['{numero}', 'Número del certificado'], ['{tipo}', 'Tipo de certificado'], ['{fecha}', 'Fecha de emisión'],
  ['{destino}', 'País de destino'], ['{centro}', 'Nombre del centro'], ['{enlace}', 'Enlace de validación'],
];
export const limpiarPlantillaCorreo = (v: Partial<Record<keyof PlantillaCorreoCert, unknown>>): PlantillaCorreoCert => ({
  asunto: String(v.asunto ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 160) || CORREO_CERT_DEFECTO.asunto,
  cuerpo: String(v.cuerpo ?? '').trim().slice(0, 3000) || CORREO_CERT_DEFECTO.cuerpo,
  ap_asunto: String(v.ap_asunto ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 160) || CORREO_CERT_DEFECTO.ap_asunto,
  ap_cuerpo: String(v.ap_cuerpo ?? '').trim().slice(0, 3000) || CORREO_CERT_DEFECTO.ap_cuerpo,
});

export interface VarsCorreoCert { paciente: string; numero: string; tipo: string; fecha: string; destino: string; centro: string; enlace: string }
const escH = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** Reemplaza las variables (texto plano). */
export const rellenar = (t: string, v: VarsCorreoCert) => t.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? (v as unknown as Record<string, string>)[k] || '—' : m));

/**
 * Correo con diseño propio (tablas y estilos en línea para que se vea igual en Gmail, Outlook y Apple Mail). Si es la
 * apostilla, la miniatura del certificado recibe el sello «APOSTILLADO»: en los clientes que admiten animación cae como un
 * sello de tinta; en los demás se ve ya puesto. La animación nunca lo oculta (sin opacidad 0), por si un cliente la congela.
 */
export function correoCertHtml(cuerpo: string, v: VarsCorreoCert, apostilla: boolean): string {
  const parrafos = escH(rellenar(cuerpo, v)).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px;line-height:1.6">${p.replace(/\n/g, '<br>')}</p>`).join('');
  const tinta = '#3b3f9e', acento = '#0f766e';
  const sello = apostilla ? `<div class="sello" style="position:absolute;right:-6px;bottom:-10px;width:92px;height:92px;border-radius:50%;border:3px double ${tinta};color:${tinta};
      transform:rotate(-14deg);opacity:.92;text-align:center;font:800 10px/1.15 Arial,sans-serif;letter-spacing:.08em;background:rgba(255,255,255,.55)">
      <div style="padding-top:22px">APOSTILLADO</div><div style="font-size:8px;font-weight:700;margin-top:4px">MIREX · RD</div><div style="font-size:8px;margin-top:3px">★ ${escH(v.fecha)} ★</div></div>` : '';
  const mini = `<div style="position:relative;width:150px;margin:0 auto 22px;padding:16px 14px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;box-shadow:0 10px 24px -14px rgba(15,23,42,.35);text-align:left">
      <div style="height:6px;width:46%;border-radius:3px;background:${acento};margin-bottom:10px"></div>
      <div style="height:5px;border-radius:3px;background:#e2e8f0;margin-bottom:6px"></div><div style="height:5px;width:86%;border-radius:3px;background:#e2e8f0;margin-bottom:6px"></div>
      <div style="height:5px;width:70%;border-radius:3px;background:#e2e8f0;margin-bottom:14px"></div>
      <div style="font:700 9px Arial,sans-serif;color:#64748b">${escH(v.numero)}</div>${sello}</div>`;
  const boton = v.enlace ? `<a href="${escH(v.enlace)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:${acento};color:#fff;font:700 14px Arial,sans-serif;text-decoration:none">Validar certificado</a>` : '';
  const chip = apostilla && v.destino ? `<span style="display:inline-block;margin-top:8px;padding:4px 12px;border-radius:999px;background:#eef2ff;color:${tinta};font:700 12px Arial,sans-serif">✈ Válido para ${escH(v.destino)}</span>` : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>@keyframes sellar{0%{transform:scale(1.35) rotate(-26deg)}60%{transform:scale(.94) rotate(-12deg)}100%{transform:scale(1) rotate(-14deg)}}
.sello{animation:sellar .8s cubic-bezier(.2,.8,.2,1) .3s}@media (prefers-reduced-motion:reduce){.sello{animation:none}}</style></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0">
<tr><td style="padding:22px 28px;background:linear-gradient(135deg,${acento},#134e4a);color:#fff">
  <div style="font:800 12px Arial,sans-serif;letter-spacing:.14em;opacity:.85">${escH(v.centro.toUpperCase())}</div>
  <div style="font:800 21px Arial,sans-serif;margin-top:6px">${apostilla ? 'Certificado apostillado' : 'Su certificado médico'}</div>${chip ? `<div>${chip}</div>` : ''}</td></tr>
<tr><td style="padding:28px 28px 8px;text-align:center">${mini}</td></tr>
<tr><td style="padding:0 28px 8px;font-size:15px;color:#334155">${parrafos}</td></tr>
<tr><td align="center" style="padding:6px 28px 28px">${boton}</td></tr>
<tr><td style="padding:16px 28px;background:#f8fafc;color:#64748b;font-size:12px;line-height:1.5">Correo generado automáticamente por ${escH(v.centro)}. Por favor no responda a esta dirección.</td></tr>
</table></td></tr></table></body></html>`;
}
