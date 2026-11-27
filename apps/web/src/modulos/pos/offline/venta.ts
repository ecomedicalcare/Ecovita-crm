import { calcularTotales, documentoFiscal, type DocVenta, type MetodoCobro, type PdfVenta } from '@ecovita/shared';
import type { Catalogo } from '../../ventas/api';
import type { CatalogoPos, Venta } from '../api';
import { encolar, guardar, leer } from './db';
import { bloquesLocales, equipoLocal, tomarNcf, tomarNumero } from './equipo';

/**
 * Venta sin conexión (pos-3): toma un número interno del bloque del equipo (y en «serie_b» un NCF B02 o B01 según el
 * cliente), la guarda cifrada en la cola con su UUID y arma el ticket con los ajustes guardados. En «diferido» (modelo 3.2)
 * no lleva NCF: el e-CF se emite al subirla (pos-4). La cola nunca se borra sola: solo cuando la API la confirma.
 */
export interface VentaOffline { uuid: string; creado: string; equipo_id: number; cajero: { id: number; nombre: string }; modo: 'diferido' | 'serie_b';
  numero: string; ncf: string; ncf_vence: string | null; venta: Venta; total: number }
export interface CachePos { catalogo: CatalogoPos; base: Catalogo; ajustes: Pick<PdfVenta, 'centro' | 'cfg'>; guardado: number }

export const guardarCache = (c: Omit<CachePos, 'guardado'>) => guardar('cache', { ...c, guardado: Date.now() });
export const leerCache = () => leer<CachePos>('cache');

export async function venderSinConexion(uuid: string, venta: Venta, cajero: { id: number; nombre: string }): Promise<VentaOffline> {
  const [e, b] = await Promise.all([equipoLocal(), bloquesLocales()]);
  if (!e || !b) throw new Error('Este equipo no está listo para cobrar sin conexión: actívalo y actualiza sus números con internet (⋯ › Sin conexión).');
  let ncf = '', vence: string | null = null;
  if (b.modo === 'serie_b') {
    const cod = documentoFiscal(venta.cliente.rnc).tipo === 'rnc' ? 'B01' : 'B02', r = await tomarNcf(cod);
    if (!r) throw new Error(`Se acabaron los NCF ${cod} reservados para este equipo. Conéctalo a internet para recibir más.`);
    ({ ncf, vence } = { ncf: r.ncf, vence: r.vence });
  }
  const numero = await tomarNumero();
  if (!numero) throw new Error('Se acabaron los números reservados para este equipo. Conéctalo a internet para recibir más.');
  const total = calcularTotales(venta.lineas).totales.total;
  const v: VentaOffline = { uuid, creado: new Date().toISOString(), equipo_id: e.id, cajero, modo: b.modo, numero, ncf, ncf_vence: vence, venta, total };
  await encolar(uuid, v);
  return v;
}

/** El documento para el ticket térmico, armado en el equipo (sin servidor). */
export function pdfSinConexion(v: VentaOffline, ajustes: CachePos['ajustes']): PdfVenta {
  const { lineas, totales } = calcularTotales(v.venta.lineas), c = v.venta.cliente, pagado = v.venta.pagos.reduce((a, p) => a + p.monto, 0);
  // H9b: la fecha es el día en Santo Domingo, no en UTC
  const doc: DocVenta = { id: 0, tipo: 'factura', estado: pagado >= totales.total ? 'pagada' : 'emitida', numero: v.numero, ncf: v.ncf, cliente_nombre: c.nombre, cliente_rnc: c.rnc,
    fecha: new Date(v.creado).toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' }), vence: null, total: totales.total, pagado, saldo: Math.max(0, totales.total - pagado), moneda: 'DOP', items: lineas.length,
    contacto_id: null, paciente_id: null, cliente_correo: c.correo, cliente_telefono: c.telefono, ncf_tipo_id: null, ncf_tipo: '', notas: v.venta.notas, lineas, totales,
    cobros: v.venta.pagos.map((p, i) => ({ id: i + 1, numero: `${v.numero}-P${i + 1}`, fecha: v.creado, monto: p.monto, metodo: p.metodo as MetodoCobro, referencia: p.referencia, por: v.cajero.nombre, anulado: false, devolucion: false })),
    envios: [], token: '', emitida_en: v.creado, por: v.cajero.nombre, motivo_anulacion: '', documento_origen: '', acreditado: 0, notas_credito: [], acreditables: [], documento_origen_id: null, codigo_modificacion: null, cita_id: null };
  return { doc, token: '', codigo_seguridad: '', fecha_firma: null, ecf: null, ...ajustes, ncf_vence: v.ncf_vence, sin_conexion: { modo: v.modo, ref: v.uuid.slice(0, 8).toUpperCase() } };
}
