import type { ClienteVenta, DocVenta, EstadoCaja, PaginaVentas, PdfVenta, RespPorFacturar, VistaVentas } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de Ventas (fin-4a). */
/** filtro: 'mes' (facturado este mes) o 'vencidas' (pasaron su fecha); lo ponen las cifras del pulso. */
export const claveLista = (vista: VistaVentas, q: string, p: number, filtro = '') => `/api/ventas/lista?${new URLSearchParams({ vista, ...(q ? { q } : {}), ...(p > 1 ? { p: String(p) } : {}), ...(filtro ? { filtro } : {}) })}`;
export const lista = (k: string) => api<PaginaVentas>(k, { cache: 'no-store' });
/** fin-14c: `id` es el id público (UUID); el número solo en la transición. */
export type IdDoc = number | string;
export const claveDoc = (id: IdDoc) => `/api/ventas/documento?id=${id}`;
export const doc = (id: IdDoc) => api<DocVenta>(claveDoc(id), { cache: 'no-store' });
export const clientes = (q: string) => api<ClienteVenta[]>(`/api/ventas/clientes?q=${encodeURIComponent(q)}`);
export interface ItemCat { id: number; codigo: string; nombre: string; precio: number; itbis: number; tipo: string; /** ag-4: se agenda (crea cita) */ cita?: boolean }
export interface Catalogo { items: ItemCat[]; impuestos: { id: number; nombre: string; tasa: number; pred: boolean }[]; tipos: { id: number; codigo: string; nombre: string; uso: string }[];
  /** ag-4: médicos para el estudio de cada línea */ medicos?: { id: number; nombre: string }[] }
export const catalogo = (q = '') => api<Catalogo>(`/api/ventas/catalogo?q=${encodeURIComponent(q)}`);
/** `excepto`: una clave que NO se vuelve a pedir (el documento recién descartado ya no existe y daría 404). */
const post = async <T,>(a: string, b: unknown, excepto?: string) => { const r = await api<T>(`/api/ventas/${a}`, { method: 'POST', body: JSON.stringify(b) }); invalidar('/api/ventas', excepto); return r; };
export const guardar = (f: Record<string, unknown>) => post<{ id: number; mensaje: string }>('guardar', f);
export const emitir = (id: number) => post<{ mensaje: string; numero: string; ncf: string; cita: number | null }>('emitir', { id });
export const convertir = (id: number) => post<{ id: number; mensaje: string }>('convertir', { id });
export const cobrar = (f: Record<string, unknown>) => post<{ mensaje: string; recibo: string }>('cobrar', f);
/** flu-2 / H3: nota de crédito (parcial o total) a una factura. */
export const notaCredito = (i: { factura_id: number; motivo: string; metodo: string; lineas: { linea_id: number; cantidad?: number; monto?: number; devolver_inventario: boolean }[] }) =>
  post<{ id: number; numero: string; ncf: string; mensaje: string }>('nota_credito', i);
/** Investigación DGII, punto 2: corregir y reenviar un e-CF rechazado (e-NCF nuevo). */
export const reemitirEcf = (id: IdDoc, rnc: string, nombre: string) => post<{ mensaje: string; ncf: string }>('ecf_reemitir', { id, rnc, nombre });
export const anularCobro = (cobro_id: IdDoc, motivo: string) => post<{ mensaje: string }>('anular_cobro', { cobro_id, motivo });
export const anular = (id: number, motivo: string, nota: string, conCobros = false) => post<{ mensaje: string }>('anular', { id, motivo, nota, con_cobros: conCobros });
/** Descartar un borrador: lo borra la API y la pantalla sale; su documento no se vuelve a pedir. */
export const descartarBorrador = (id: number) => post<{ mensaje: string }>('anular', { id, motivo: '', nota: '', con_cobros: false }, claveDoc(id));
export const dinero = (n: number, moneda = 'DOP') => `${moneda === 'DOP' ? 'RD$' : moneda} ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** PDF (fin-4b): abre la factura lista para imprimir o guardar; y los bytes para adjuntarla al correo. */
export async function abrirPdf(id: IdDoc) {
  const v = window.open('', '_blank');
  if (!v) { (await import('@/kit')).toast('warn', 'El navegador bloqueó la ventana: permite las ventanas emergentes para ver el PDF.'); return; }
  v.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el documento…</p>');
  try {
    const [{ documentoFactura }, { escribirDoc }, p] = await Promise.all([import('./pdf/hoja'), import('@/lib/ventanaDoc'), api<PdfVenta>(`/api/ventas/pdf?id=${id}`, { cache: 'no-store' })]);
    escribirDoc(v, documentoFactura(p));
  } catch (e) { v.close(); (await import('@/kit')).toast('error', e instanceof Error ? e.message : 'No se pudo abrir el documento.'); }
}
export async function pdfBase64(id: IdDoc) {
  const [{ documentoFactura }, { htmlABytes, aBase64 }, { PAPEL }, p] = await Promise.all([import('./pdf/hoja'), import('../docmed/pdf/bytes'), import('../docmed/pdf/cuerpo'),
    api<PdfVenta>(`/api/ventas/pdf?id=${id}`, { cache: 'no-store' })]);
  const [[an, al]] = PAPEL[p.cfg.formato];
  return aBase64(await htmlABytes(documentoFactura(p), an, al));
}
export const enviar = (f: Record<string, unknown>) => post<{ ok: true; mensaje: string; abrir: string | null }>('enviar', f);
export const claveCaja = '/api/ventas/caja';
export const caja = () => api<EstadoCaja>(claveCaja, { cache: 'no-store' });
/** fin-13e · Lo atendido sin factura: pendiente («pendientes») o el listado del día («hoy»). */
export const clavePorFacturar = (vista: 'pendientes' | 'hoy') => `/api/ventas/por_facturar?vista=${vista}`;
export const porFacturar = (k: string) => api<RespPorFacturar>(k, { cache: 'no-store' });
export const abrirCaja = (fondo: number, notas: string, caja_chica_id: number | null = null) => post<{ mensaje: string }>('caja_abrir', { fondo, notas, caja_chica_id });
export const cerrarCaja = (f: { id?: number; recibe_usuario?: string; recibe_clave?: string; contado?: number; conteo?: Record<string, number> | null; notas: string }) => post<{ mensaje: string; estado: string; reconteo?: boolean }>('caja_cerrar', f);
/** ag-2 §4.8: el supervisor aprueba la diferencia o pide reconteo. */
export const aprobarCaja = (id: number, accion: 'aprobar' | 'reconteo', motivo: string) => post<{ mensaje: string }>('caja_aprobar', { id, accion, motivo });
export const reabrirCaja = (id: number, motivo: string) => post<{ mensaje: string }>('caja_reabrir', { id, motivo });
export const clientePaciente = (id: number) => api<ClienteVenta | null>(`/api/ventas/cliente_paciente?id=${id}`, { cache: 'no-store' });
export const tasa = (moneda: string, fecha: string) => api<{ tasa: { venta: number; fecha: string } | null }>(`/api/ventas/tasa?moneda=${moneda}&fecha=${fecha}`, { cache: 'no-store' });
/** fin-5c1: enviar / consultar el e-CF en la DGII ya, y bajar su XML firmado. */
export const enviarEcf = (id: IdDoc) => post<{ mensaje: string; estado: string }>('ecf_enviar', { id });
export async function bajarXmlEcf(id: IdDoc, nombre: string) {
  const { apiBlob } = await import('@/lib/api');
  const b = await apiBlob(`/api/ventas/ecf_xml?id=${id}`), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `${nombre}.xml`; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
/** imp-1: ticket térmico de la factura / cotización o el recibo de un cobro, directo a la impresora (marco oculto). */
export async function imprimirTicket(id: IdDoc, cobroId?: number, despues?: () => void) {
  try {
    const [t, { imprimirDoc }, p] = await Promise.all([import('./pdf/ticket'), import('../agenda/imprimir'), api<PdfVenta>(`/api/ventas/pdf?id=${id}`, { cache: 'no-store' })]);
    imprimirDoc(cobroId ? t.documentoTicketRecibo(p, cobroId) : t.documentoTicketFactura(p), despues);
  } catch (e) {
    despues?.(); (await import('@/kit')).toast('error', e instanceof Error ? e.message : 'No se pudo preparar el ticket.'); }
}
