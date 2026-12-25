/**
 * Ventas (fin-4, docs/plan-finanzas.md): desde cero, sin el módulo Facturación del CRM. Un mismo cálculo de totales para
 * la pantalla (en vivo) y la API (lo que se guarda): por línea, subtotal = cantidad × precio, descuento %, impuesto sobre
 * lo que queda; redondeo a 2 decimales en cada línea y totales = suma de las líneas (así cuadra con el PDF y la DGII).
 */
export type TipoDocVenta = 'cotizacion' | 'factura' | 'nota_credito';
export type EstadoDocVenta = 'borrador' | 'emitida' | 'parcial' | 'pagada' | 'anulada' | 'aceptada' | 'vencida';
export type MetodoCobro = 'efectivo' | 'tarjeta' | 'transferencia' | 'cheque' | 'seguro' | 'otro';
export const METODOS_COBRO: [MetodoCobro, string, string][] = [['efectivo', 'Efectivo', 'banknote'], ['tarjeta', 'Tarjeta', 'credit-card'], ['transferencia', 'Transferencia', 'landmark'],
  ['cheque', 'Cheque', 'file-text'], ['seguro', 'Seguro (ARS)', 'shield-plus'], ['otro', 'Otro', 'wallet']];
/** fin-9a / A3: los métodos con los que entra dinero a la caja o al banco. Lo que cubre la ARS no es un cobro: va en la cita (Seguro)
 * y se le reclama a la ARS. «seguro» queda solo para leer los cobros viejos. */
export const METODOS_CAJA = METODOS_COBRO.filter(([k]) => k !== 'seguro');
export const ESTADO_VENTA: Record<EstadoDocVenta, [string, string]> = {
  borrador: ['Borrador', ''], emitida: ['Por cobrar', 'info'], parcial: ['Pago parcial', 'warn'], pagada: ['Pagada', 'ok'], anulada: ['Anulada', 'danger'], aceptada: ['Aceptada', 'ok'], vencida: ['Vencida', 'danger'],
};
/** Etiqueta del estado según el documento: una cotización no está «Por cobrar», está vigente (o vencida / convertida). */
export function estadoVenta(tipo: TipoDocVenta, estado: EstadoDocVenta): [string, string] {
  if (tipo === 'cotizacion') return estado === 'emitida' ? ['Vigente', 'info'] : estado === 'aceptada' ? ['Convertida', 'ok'] : ESTADO_VENTA[estado];
  if (tipo === 'nota_credito') return estado === 'anulada' ? ESTADO_VENTA.anulada : ['Emitida', 'warn']; // flu-2 / H3
  return ESTADO_VENTA[estado];
}
export type VistaVentas = 'facturas' | 'por_cobrar' | 'cotizaciones' | 'notas' | 'borradores' | 'anuladas';
export const VISTAS_VENTAS: [VistaVentas, string, string][] = [['facturas', 'Facturas', 'receipt-text'], ['por_cobrar', 'Por cobrar', 'hourglass'],
  ['cotizaciones', 'Cotizaciones', 'file-pen-line'], ['notas', 'Notas de crédito', 'undo-2'], ['borradores', 'Borradores', 'pencil-line'], ['anuladas', 'Anuladas', 'ban']];

export interface LineaVenta { item_id: number | null; descripcion: string; cantidad: number; precio: number; descuento_pct: number; impuesto_id: number | null; impuesto_tasa: number;
  /** ag-4: médico del estudio (crea la cita con él y cuenta para su producción). */
  medico_id?: number | null;
  /** ag-4: el ítem «se agenda» (solo para la pantalla; el servidor lo vuelve a mirar en Ítems). */
  cita?: boolean }
export interface LineaCalc extends LineaVenta { subtotal: number; descuento: number; impuesto: number; total: number }
export interface TotalesVenta { subtotal: number; descuento: number; impuestos: number; total: number; porTasa: { tasa: number; base: number; impuesto: number }[] }

/**
 * Redondeo a centavos ÚNICO de todo Ecognia (auditoría etapa 1 #2): mitad hacia arriba alejándose de cero y exacto con
 * decimales binarios (1.005 → 1.01, 0.285 → 0.29, −2.675 → −2.68), también con montos grandes, donde sumar EPSILON no alcanza.
 */
export function redondear2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const a = Math.abs(n), s = String(a), v = /e/i.test(s) ? Math.round(a * 100) : Math.round(Number(`${s}e2`));
  return (Math.sign(n) || 1) * v / 100 || 0;
}
const r2 = redondear2;
export function calcularLinea(l: LineaVenta): LineaCalc {
  const subtotal = r2(l.cantidad * l.precio), descuento = r2(subtotal * (Math.min(100, Math.max(0, l.descuento_pct)) / 100));
  const impuesto = r2((subtotal - descuento) * (l.impuesto_tasa / 100));
  return { ...l, subtotal, descuento, impuesto, total: r2(subtotal - descuento + impuesto) };
}
export function calcularTotales(lineas: LineaVenta[]): { lineas: LineaCalc[]; totales: TotalesVenta } {
  const ls = lineas.map(calcularLinea), t = { subtotal: 0, descuento: 0, impuestos: 0, total: 0 };
  const tasas = new Map<number, { base: number; impuesto: number }>();
  for (const l of ls) {
    t.subtotal += l.subtotal; t.descuento += l.descuento; t.impuestos += l.impuesto; t.total += l.total;
    const x = tasas.get(l.impuesto_tasa) ?? { base: 0, impuesto: 0 }; x.base += l.subtotal - l.descuento; x.impuesto += l.impuesto; tasas.set(l.impuesto_tasa, x);
  }
  return { lineas: ls, totales: { subtotal: r2(t.subtotal), descuento: r2(t.descuento), impuestos: r2(t.impuestos), total: r2(t.total),
    porTasa: [...tasas.entries()].sort((a, b) => b[0] - a[0]).map(([tasa, x]) => ({ tasa, base: r2(x.base), impuesto: r2(x.impuesto) })) } };
}

/** fin-14c: `publicId` (UUID) es el que va en las URL, el PDF y la API; `id` es interno y se retira en la etapa 5 (guía IDOR). */
export interface DocVentaFila { id: number; publicId?: string; tipo: TipoDocVenta; estado: EstadoDocVenta; numero: string; ncf: string; cliente_nombre: string; cliente_rnc: string;
  fecha: string; vence: string | null; total: number; pagado: number; saldo: number; moneda: string; items: number }
export interface PaginaVentas { items: DocVentaFila[]; total: number; page: number; pages: number; vistas: Record<VistaVentas, number>;
  pulso: { facturadoMes: number; cobradoMes: number; porCobrar: number; vencido: number; facturasMes: number }; celdas: import('./pulso-fin.js').CeldaPulso[] }
export interface CobroVenta { id: number; publicId?: string; numero: string; fecha: string; monto: number; metodo: MetodoCobro; referencia: string; por: string; anulado: boolean;
  /** flu-2 / H3: devolución de una nota de crédito (monto negativo; no se anula aparte). */ devolucion: boolean }
/** flu-2 / H3: una nota de crédito de la factura (o, en la nota, su factura de origen). */
export interface NotaCreditoRef { id: number; publicId?: string; numero: string; ncf: string; fecha: string; total: number; motivo: string }
/** Línea de la factura con lo que todavía se puede acreditar. */
export interface LineaAcreditable { id: number; descripcion: string; cantidad: number; queda: number; queda_monto: number; precio: number; descuento_pct: number; total: number; impuesto_tasa: number; producto: boolean; insumos: boolean }
export interface DocVenta extends DocVentaFila {
  contacto_id: number | null; paciente_id: number | null;
  /** ag-4: factura a una empresa y la cita a nombre de este paciente. */ paciente_atendido_id?: number | null; paciente_atendido?: string;
  cliente_correo: string; cliente_telefono: string; ncf_tipo_id: number | null; ncf_tipo: string;
  notas: string; lineas: LineaCalc[]; totales: TotalesVenta; cobros: CobroVenta[]; envios: EnvioVenta[]; token: string;
  /** fin-5c1: el e-CF en la DGII (null con NCF de papel). */
  ecf?: import('./finanzas-ecf-envio.js').EnvioEcf | null; emitida_en: string | null; por: string; motivo_anulacion: string; documento_origen: string;
  /** flu-2 / H3: lo acreditado por notas de crédito, sus notas, lo que queda por acreditar y (en la nota) la factura que modifica. */
  /** fac-1: vendedor (con su tipo) y sucursal donde se emitió, con el nombre del momento. */
  /** empresas-5: el cliente aceptó la cotización desde su enlace (quién y cuándo). */ aceptada_nombre?: string; aceptada_en?: string | null;
  vendedor_id?: number | null; vendedor?: string; vendedor_tipo?: string; sucursal_id?: number | null; sucursal?: string; sucursal_direccion?: string; sucursal_telefono?: string;
  acreditado: number; notas_credito: NotaCreditoRef[]; acreditables: LineaAcreditable[]; documento_origen_id: number | null; documentoOrigenPublicId?: string | null; codigo_modificacion: number | null; cita_id: number | null;
}
/** Cliente al facturar: contacto, paciente (se enlaza como cliente al emitir), del padrón de la DGII o consumidor final. */
export interface ClienteVenta { tipo: 'contacto' | 'paciente' | 'final' | 'padron'; id: number | null; nombre: string; rnc: string; correo: string; telefono: string; tipo_ncf: string; dias_credito: number;
  /** ag-4: el paciente detrás de un contacto (un paciente que ya facturó). */ paciente_id?: number | null }

/** Envío del documento al cliente (fin-4b). */
export interface EnvioVenta { canal: 'email' | 'whatsapp'; destino: string; ok: boolean; detalle: string; fecha: string; por: string }
/** Datos del PDF de la factura / cotización (fin-4b): el documento, el emisor y los ajustes; listo para el e-CF (fin-5). */
export interface PdfVenta {
  doc: DocVenta; token: string; codigo_seguridad: string; fecha_firma: string | null;
  /** fin-5c1: ambiente y si es resumen de consumo (el QR del timbre cambia); null con NCF de papel. */
  ecf?: { ambiente: import('./finanzas-ecf.js').AmbienteEcf; resumen: boolean; fecha_firma: string; total: number } | null;
  centro: { nombre: string; especialidad: string; direccion: string; telefono: string; whatsapp: string; email: string; rnc: string; logo: string | null; sello: string | null; sello_mm: number };
  cfg: { formato: 'carta' | 'media' | 'a5'; marca_agua: boolean; marca_alpha: number; logo: boolean; sello: boolean; pie: string; terminos: string;
    /** imp-1: ticket térmico (voucher) de 80 o 58 mm, con o sin logo. */
    ticket_ancho: 58 | 80; ticket_logo: boolean;
    /** fac-2: modalidad B01/B02 (clásico con firmas y sello «Recibo pagado», o moderno) y si el vendedor sale impreso. */
    modelo_b?: 'clasico' | 'moderno'; recibo_pagado?: boolean; firmas?: boolean; vendedor?: boolean };
  /** imp-1: vencimiento de la secuencia del NCF / e-NCF (sale en la representación impresa). */
  ncf_vence?: string | null;
  /** pos-3: ticket emitido sin conexión. «diferido» = modelo 3.2 de la DGII (no válido para fines fiscales; el e-CF llega
   * al volver la conexión); «serie_b» = modelo 4.2. `ref` identifica la venta hasta que se sube. */
  sin_conexion?: { modo: 'diferido' | 'serie_b'; ref: string } | null;
}
/** Validación pública del QR (sin sesión): lo mínimo para saber si el comprobante es auténtico y su estado. */
export interface ValidacionVenta {
  valido: boolean; estado: EstadoDocVenta; tipo: TipoDocVenta; numero: string; ncf: string; ncf_tipo: string; fecha: string; total: number; moneda: string;
  emisor: string; rnc_emisor: string; cliente: string; pdf: boolean; motivo: string;
  /** empresas-5: una cotización abierta y vigente se puede aceptar desde el enlace; si ya se aceptó, quién y cuándo. */
  aceptable?: boolean; aceptada?: { nombre: string; fecha: string } | null; vence?: string | null;
}

/** Caja (fin-4c): un turno por usuario; los cobros del turno quedan enlazados y se cuadran al cerrar. */
export const DENOMINACIONES = [2000, 1000, 500, 200, 100, 50, 25, 10, 5, 1] as const;
export interface TotalesCaja { efectivo: number; tarjeta: number; transferencia: number; cheque: number; seguro: number; otro: number; total: number; cobros: number;
  /** flu-1 / H8: cobros de turnos ya cerrados anulados en este turno (devoluciones); ya están restados de cada método. */
  devoluciones?: number;
  /** ag-2c §4.6: lo que entró (reposición) y salió (gastos, depósitos) de la caja física durante el turno. */
  entradas?: number; salidas?: number;
  /** ag-2e / H7: efectivo cobrado en otra moneda, en su moneda (no entra en lo esperado en pesos: se cuenta aparte). */
  extranjero?: Record<string, number> }
/** ag-2c §4.6: lo que debe haber en la caja = fondo + efectivo cobrado + entradas − salidas de la caja física. */
export const esperadoCaja = (fondo: number, t: TotalesCaja) => redondear2(fondo + t.efectivo + (t.entradas ?? 0) - (t.salidas ?? 0));
/** Efectivo contado billete por billete (A1): solo denominaciones válidas, cantidades enteras y no negativas. Pantalla y API usan el mismo. */
export const contarEfectivo = (conteo: Record<string, unknown>) => redondear2(DENOMINACIONES.reduce((a, d) => a + d * Math.max(0, Math.floor(Number(conteo[String(d)]) || 0)), 0));
/** Diferencia del cierre: contado − esperado, a centavos (positiva = sobra, negativa = falta). */
export const diferenciaCaja = (contado: number, esperado: number) => redondear2(contado - esperado);
/** Movimiento de la caja física durante el turno (Tesorería › Caja chica): gasto, depósito, reposición… */
export interface MovCaja { id: number; fecha: string; tipo: string; monto: number; salida: boolean; descripcion: string }
export interface SesionCaja {
  id: number; numero: string; estado: 'abierta' | 'por_aprobar' | 'revision' | 'cerrada'; usuario: string; abierta_en: string; fondo: number; notas_apertura: string;
  cerrada_en: string | null; esperado_efectivo: number | null; contado_efectivo: number | null; diferencia: number | null; totales: TotalesCaja | null;
  conteo: Record<string, number> | null; notas_cierre: string; reabierta: boolean;
  /** ag-2: el cajero del turno (para no aprobar el propio) y la aprobación del supervisor (§4.8). */
  usuario_id?: number; aprobado_por?: string; motivo_aprobacion?: string;
  /** ag-2b §4.1: la caja física del turno y quién recibió el dinero al cerrar. */ caja?: string; recibido_por?: string;
}
export interface CobroCaja { id: number; numero: string; fecha: string; monto: number; metodo: MetodoCobro; referencia: string; documento_id: number; documento: string; cliente: string; anulado: boolean; devolucion?: boolean }
export interface EstadoCaja {
  /** ag-2c §4.7: con el cierre ciego, el cajero no recibe lo esperado ni los montos (`ciego`: true, `esperado`: null). */
  mia: (SesionCaja & { vivo: TotalesCaja; esperado: number | null; cobros: CobroCaja[]; movs?: MovCaja[]; ciego?: boolean }) | null;
  ajustes: { obligatoria: boolean; fondo_sugerido: number; tolerada: number; conteo: boolean; ciego?: boolean };
  historial: SesionCaja[]; abiertas: { id: number; numero: string; usuario: string; abierta_en: string; de_ayer: boolean; fondo: number }[]; puede_reabrir: boolean;
  /** ag-2: turnos que esperan al supervisor (por aprobar) o en revisión. */ pendientes?: SesionCaja[]; uid?: number; aprueba_propio?: boolean; cajas?: { id: number; nombre: string }[];
}
/** ag-2d §4.4: producción por médico y estudio del período (una sola fuente: Ventas + Agenda sin factura, por movimiento). */
export interface ProduccionMedicos {
  desde: string; hasta: string; total: number;
  medicos: { id: number | null; nombre: string; total: number; n: number; estudios: { nombre: string; n: number; total: number }[] }[];
}
