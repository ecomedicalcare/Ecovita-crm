import { redondear2 } from '@ecovita/shared';
/**
 * XML del e-CF (fin-5c1), en el orden exacto del XSD oficial de la DGII v1.0 (e-CF 31…47): Encabezado (Version, IdDoc,
 * Emisor, Comprador, Totales, OtraMoneda), DetallesItems, InformacionReferencia (notas) y FechaHoraFirma; la firma la
 * agrega firma.ts al final. Montos en pesos (lo de otra moneda va además en OtraMoneda), 2 decimales; precios hasta 4.
 * Indicador de facturación por línea: 1 ITBIS 18 %, 2 ITBIS 16 %, 3 ITBIS 0 %, 4 exento.
 */
export interface LineaEcf { nombre: string; cantidad: number; precio: number; descuento: number; tasa: number; exento: boolean; servicio: boolean; itbis: number }
export interface DatosEcf {
  tipo: string; encf: string; venceSecuencia: string | null; fecha: string; limitePago: string | null; numeroInterno: string;
  emisor: { rnc: string; razon: string; comercial: string; direccion: string; telefono: string; correo: string; web: string; actividad: string };
  comprador: { rnc: string; nombre: string; correo: string } | null;
  lineas: LineaEcf[]; moneda: string; tasaCambio: number;
  referencia?: { ncf: string; fecha: string; codigo: 1 | 2 | 3 | 4 | 5; rnc?: string } | null;
}
export interface TotalesEcf { gravado: number; g18: number; g16: number; g0: number; exento: number; itbis18: number; itbis16: number; itbis: number; total: number }

const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)
const f2 = (n: number) => r2(n).toFixed(2), f4 = (n: number) => (Math.round(n * 1e4) / 1e4).toFixed(4).replace(/(\.\d{2}\d*?)0+$/, '$1');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const txt = (s: string, max: number) => esc(s.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max));
const dmy = (iso: string) => `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;
const tel = (t: string) => { const d = t.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : ''; };
const correo = (c: string) => (/^\w+([-+.]\w+)*@\w+([-.]\w+)*\.\w+([-.]\w+)*$/.test(c.trim()) && c.trim().length <= 80 ? c.trim() : '');
const e = (tag: string, v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '' : `<${tag}>${v}</${tag}>`);

/** Con fecha de vencimiento de la secuencia: todos menos el 32 (consumo) y el 34 (nota de crédito). */
const conVenceSecuencia = (t: string) => !['32', '34'].includes(t);
/** Comprador con RNC obligatorio: crédito fiscal, débito, crédito, gubernamental y regímenes especiales. */
export const requiereRncComprador = (t: string, ref?: DatosEcf['referencia']) =>
  t === '34' ? !!ref && !/^(E32|B02)/.test(ref.ncf) : ['31', '33', '44', '45'].includes(t); // la E34 de un consumo (E32/B02) no lo pide
/** IndicadorNotaCredito: 1 si la nota se emite más de 30 días después del comprobante que modifica (sin crédito del ITBIS). */
const masDe30 = (d: DatosEcf) => !!d.referencia && (Date.parse(d.fecha) - Date.parse(d.referencia.fecha)) / 864e5 > 30;
const indicador = (l: LineaEcf) => (l.exento ? 4 : l.tasa >= 17.5 ? 1 : l.tasa >= 15.5 ? 2 : 3);

/** Totales en pesos a partir de las líneas (los mismos que se escriben en el XML y se ven en el PDF). */
export function totalesEcf(d: DatosEcf): TotalesEcf {
  const k = d.moneda === 'DOP' ? 1 : d.tasaCambio, t: TotalesEcf = { gravado: 0, g18: 0, g16: 0, g0: 0, exento: 0, itbis18: 0, itbis16: 0, itbis: 0, total: 0 };
  for (const l of d.lineas) {
    const m = r2((l.cantidad * l.precio - l.descuento) * k), iva = r2(l.itbis * k), i = indicador(l);
    if (i === 4) t.exento = r2(t.exento + m);
    else if (i === 1) { t.g18 = r2(t.g18 + m); t.itbis18 = r2(t.itbis18 + iva); }
    else if (i === 2) { t.g16 = r2(t.g16 + m); t.itbis16 = r2(t.itbis16 + iva); }
    else t.g0 = r2(t.g0 + m);
  }
  t.gravado = r2(t.g18 + t.g16 + t.g0); t.itbis = r2(t.itbis18 + t.itbis16); t.total = r2(t.gravado + t.itbis + t.exento);
  return t;
}

export function xmlEcf(d: DatosEcf, fechaHoraFirma: string): string {
  const t = totalesEcf(d), k = d.moneda === 'DOP' ? 1 : d.tasaCambio, tipo = d.tipo;
  if (tipo === '34' && !d.referencia) throw new Error('La nota de crédito (E34) necesita el NCF que modifica.');
  if (requiereRncComprador(tipo, d.referencia) && !d.comprador?.rnc) throw new Error(`El e-CF ${tipo} necesita el RNC o la cédula del cliente.`);
  if (!d.lineas.length) throw new Error('El e-CF necesita al menos una línea.');
  if (d.lineas.length > 1000) throw new Error('Un e-CF admite hasta 1000 líneas.');
  const credito = !!d.limitePago && d.limitePago > d.fecha;
  const idDoc = `<IdDoc>${e('TipoeCF', tipo)}${e('eNCF', d.encf)}${conVenceSecuencia(tipo) && d.venceSecuencia ? e('FechaVencimientoSecuencia', dmy(d.venceSecuencia)) : ''}`
    + `${tipo === '34' ? e('IndicadorNotaCredito', masDe30(d) ? 1 : 0) : ''}${e('IndicadorMontoGravado', 0)}${tipo !== '34' ? e('TipoIngresos', '01') : ''}${e('TipoPago', credito ? 2 : 1)}`
    + `${credito ? e('FechaLimitePago', dmy(d.limitePago!)) : ''}</IdDoc>`;
  const m = d.emisor, telE = tel(m.telefono);
  const emisor = `<Emisor>${e('RNCEmisor', m.rnc.replace(/\D/g, ''))}${e('RazonSocialEmisor', txt(m.razon, 150))}${m.comercial ? e('NombreComercial', txt(m.comercial, 150)) : ''}`
    + `${e('DireccionEmisor', txt(m.direccion || 'República Dominicana', 100))}${telE ? `<TablaTelefonoEmisor>${e('TelefonoEmisor', telE)}</TablaTelefonoEmisor>` : ''}`
    + `${e('CorreoEmisor', esc(correo(m.correo)))}${m.web ? e('WebSite', txt(m.web.replace(/^https?:\/\//, ''), 50)) : ''}${m.actividad ? e('ActividadEconomica', txt(m.actividad, 100)) : ''}`
    + `${d.numeroInterno ? e('NumeroFacturaInterna', txt(d.numeroInterno, 20)) : ''}${e('FechaEmision', dmy(d.fecha))}</Emisor>`;
  const c = d.comprador, rncC = c?.rnc.replace(/\D/g, '') ?? '';
  const comprador = c && (rncC || c.nombre) ? `<Comprador>${rncC.length === 9 || rncC.length === 11 ? e('RNCComprador', rncC) : ''}${c.nombre ? e('RazonSocialComprador', txt(c.nombre, 150)) : ''}`
    + `${e('CorreoComprador', esc(correo(c.correo)))}</Comprador>` : '<Comprador/>';
  const totales = `<Totales>${t.gravado ? e('MontoGravadoTotal', f2(t.gravado)) : ''}${t.g18 ? e('MontoGravadoI1', f2(t.g18)) : ''}${t.g16 ? e('MontoGravadoI2', f2(t.g16)) : ''}`
    + `${t.g0 ? e('MontoGravadoI3', f2(t.g0)) : ''}${t.exento ? e('MontoExento', f2(t.exento)) : ''}${t.g18 ? e('ITBIS1', 18) : ''}${t.g16 ? e('ITBIS2', 16) : ''}${t.g0 ? e('ITBIS3', 0) : ''}`
    + `${t.gravado ? e('TotalITBIS', f2(t.itbis)) : ''}${t.g18 ? e('TotalITBIS1', f2(t.itbis18)) : ''}${t.g16 ? e('TotalITBIS2', f2(t.itbis16)) : ''}${t.g0 ? e('TotalITBIS3', '0.00') : ''}`
    + `${e('MontoTotal', f2(t.total))}</Totales>`;
  const otra = k !== 1 ? `<OtraMoneda>${e('TipoMoneda', d.moneda)}${e('TipoCambio', f4(k))}${t.gravado ? e('MontoGravadoTotalOtraMoneda', f2(t.gravado / k)) : ''}`
    + `${t.exento ? e('MontoExentoOtraMoneda', f2(t.exento / k)) : ''}${t.gravado ? e('TotalITBISOtraMoneda', f2(t.itbis / k)) : ''}${e('MontoTotalOtraMoneda', f2(t.total / k))}</OtraMoneda>` : '';
  const items = d.lineas.map((l, i) => `<Item>${e('NumeroLinea', i + 1)}${e('IndicadorFacturacion', indicador(l))}${e('NombreItem', txt(l.nombre || 'Servicio', 80))}`
    + `${e('IndicadorBienoServicio', l.servicio ? 2 : 1)}${e('CantidadItem', f2(l.cantidad))}${e('PrecioUnitarioItem', f4(l.precio * k))}`
    + `${l.descuento > 0 ? e('DescuentoMonto', f2(l.descuento * k)) : ''}${e('MontoItem', f2((l.cantidad * l.precio - l.descuento) * k))}</Item>`).join('');
  const ref = d.referencia ? `<InformacionReferencia>${e('NCFModificado', d.referencia.ncf)}${d.referencia.rnc ? e('RNCOtroContribuyente', d.referencia.rnc) : ''}`
    + `${e('FechaNCFModificado', dmy(d.referencia.fecha))}${e('CodigoModificacion', d.referencia.codigo)}</InformacionReferencia>` : '';
  return `<?xml version="1.0" encoding="utf-8"?><ECF><Encabezado>${e('Version', '1.0')}${idDoc}${emisor}${comprador}${totales}${otra}</Encabezado>`
    + `<DetallesItems>${items}</DetallesItems>${ref}${e('FechaHoraFirma', fechaHoraFirma)}</ECF>`;
}

/** Resumen de factura de consumo (RFCE) para E32 de menos de RD$250,000: va a la DGII en lugar del e-CF completo. */
export function xmlRfce(d: DatosEcf, codigoSeguridad: string): string {
  const t = totalesEcf(d), c = d.comprador, rncC = c?.rnc.replace(/\D/g, '') ?? '';
  const comprador = rncC.length === 9 || rncC.length === 11 ? `<Comprador>${e('RNCComprador', rncC)}${c?.nombre ? e('RazonSocialComprador', txt(c.nombre, 150)) : ''}</Comprador>` : '';
  return `<?xml version="1.0" encoding="utf-8"?><RFCE><Encabezado>${e('Version', '1.0')}<IdDoc>${e('TipoeCF', d.tipo)}${e('eNCF', d.encf)}${e('TipoIngresos', '01')}${e('TipoPago', 1)}</IdDoc>`
    + `<Emisor>${e('RNCEmisor', d.emisor.rnc.replace(/\D/g, ''))}${e('RazonSocialEmisor', txt(d.emisor.razon, 150))}${e('FechaEmision', dmy(d.fecha))}</Emisor>${comprador}`
    + `<Totales>${t.gravado ? e('MontoGravadoTotal', f2(t.gravado)) : ''}${t.g18 ? e('MontoGravadoI1', f2(t.g18)) : ''}${t.g16 ? e('MontoGravadoI2', f2(t.g16)) : ''}`
    + `${t.g0 ? e('MontoGravadoI3', f2(t.g0)) : ''}${t.exento ? e('MontoExento', f2(t.exento)) : ''}${t.gravado ? e('TotalITBIS', f2(t.itbis)) : ''}${t.g18 ? e('TotalITBIS1', f2(t.itbis18)) : ''}`
    + `${t.g16 ? e('TotalITBIS2', f2(t.itbis16)) : ''}${t.g0 ? e('TotalITBIS3', '0.00') : ''}${e('MontoTotal', f2(t.total))}</Totales>${e('CodigoSeguridadeCF', codigoSeguridad)}</Encabezado></RFCE>`;
}
