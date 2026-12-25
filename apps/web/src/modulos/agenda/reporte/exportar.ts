import { confirmar, toast } from '@/kit';
import { api } from '@/lib/api';
import plantilla from './plantilla.html?raw';

/**
 * «Reporte anual offline» (agExportarAnioOffline + exportar-anual.php del CRM): un solo archivo .html con todo el año
 * (citas, filtros, gráficas, calendario, tabla) que funciona sin internet. «Abrir en el navegador» lo abre en una pestaña
 * nueva; «Descargar .html» lo guarda. La pestaña se abre dentro del clic (si no, el navegador la bloquea).
 */
interface Datos { anio: number; clinica: string; citas: unknown[] }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
// JSON seguro dentro de <script>: «</script>» o «&» en un nombre no rompen el archivo (JSON_HEX_TAG | JSON_HEX_AMP)
const jsonSeguro = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const generado = () => { const d = new Date(Date.now() - 4 * 3600_000); const h = d.getUTCHours(); return `${d.toISOString().slice(8, 10)}/${d.toISOString().slice(5, 7)}/${d.getUTCFullYear()} ${((h + 11) % 12) + 1}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

export function armarReporte(d: Datos) {
  const r: Record<string, string> = { ANIO: String(d.anio), CLINICA: esc(d.clinica), GENERADO: generado(), TOTAL: String(d.citas.length), ANIO_HOY: String(new Date().getFullYear()), DATOS: jsonSeguro(d.citas) };
  return plantilla.replace(/\{\{(ANIO_HOY|ANIO|CLINICA|GENERADO|TOTAL|DATOS)\}\}/g, (_, k: string) => r[k]!);
}

export async function exportarAnual(anioActual: number) {
  let ventana: Window | null = null;
  const valido = (v: unknown) => /^\d{4}$/.test(String(v)) && Number(v) >= 2000 && Number(v) <= 2100;
  const r = await confirmar({
    title: 'Reporte anual sin conexión', icon: 'question', input: 'number', inputValue: anioActual,
    html: 'Un solo archivo .html con <b>todo el año</b>, que funciona sin internet.<br><small>Se abre en una pestaña nueva. ¿Prefieres guardarlo? Usa «Descargar».</small>',
    inputAttributes: { min: '2000', max: '2100', step: '1' }, showDenyButton: true,
    confirmButtonText: 'Abrir en el navegador', denyButtonText: 'Descargar .html', denyButtonColor: '#0d9488', cancelButtonText: 'Cancelar',
    inputValidator: (v: string) => (valido(v) ? undefined : 'Escribe un año de 4 dígitos (2000–2100).'), returnInputValueOnDeny: true,
    preConfirm: (v: unknown) => { ventana = window.open('', '_blank'); return v; },
  });
  if (r.isDismissed) return;
  const anio = Number(r.value ?? anioActual);
  if (!valido(anio)) return toast('warn', 'Escribe un año de 4 dígitos (2000–2100).');
  try {
    const d = await api<Datos>(`/api/agenda/reporte_anual?anio=${anio}`);
    const html = armarReporte(d);
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    if (r.isDenied || !ventana) {
      const a = document.createElement('a');
      a.href = url; a.download = `reporte-anual-agenda-${anio}.html`; document.body.appendChild(a); a.click(); a.remove();
      toast('ok', r.isDenied ? `Reporte ${anio} descargado.` : 'El navegador bloqueó la pestaña nueva: se descargó el archivo.');
    } else (ventana as Window).location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    (ventana as Window | null)?.close();
    toast('error', e instanceof Error ? e.message : 'No se pudo generar el reporte.');
  }
}
