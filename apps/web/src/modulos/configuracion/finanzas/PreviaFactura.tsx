import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { calcularTotales, type DocVenta, type PdfVenta } from '@ecovita/shared';
import { Alternar, Icono } from '@/kit';
import { PAPEL } from '../../docmed/pdf/cuerpo';
import { documentoFactura } from '../../ventas/pdf/hoja';
import { documentoTicketFactura } from '../../ventas/pdf/ticket';

/**
 * Configuraciones › Facturación: elegir el papel como en el CRM (hojas a escala: Carta, Media carta, A5) y «Así se ve»:
 * la hoja real de la factura (o cotización) con datos de ejemplo y lo que se está editando, antes de guardar. Usa el mismo
 * `documentoFactura` del PDF, así que lo que se ve es lo que se imprime. Las hojas guardan su tamaño relativo. «Ticket»
 * (imp-1) muestra el voucher térmico de 80 o 58 mm a su ancho real, como e-CF con su QR y código de seguridad.
 */
export type Formato = PdfVenta['cfg']['formato'];
export const PAPELES: [Formato, string, string][] = [['carta', 'Carta', '8½ × 11 in'], ['media', 'Media carta', '5½ × 8½ in'], ['a5', 'A5', '148 × 210 mm']];
const PX = 3.7795, BORDE = 36;

export function Papeles({ valor, onCambiar }: { valor: string; onCambiar: (v: Formato) => void }) {
  return (
    <div className="cfg-fact-papeles" role="radiogroup" aria-label="Papel">
      {PAPELES.map(([v, t, d]) => { const [[an, al]] = PAPEL[v]; return (
        <button key={v} type="button" role="radio" aria-checked={valor === v} className={`cfg-fact-papel${valor === v ? ' is-on' : ''}`} onClick={() => onCambiar(v)}>
          <span className="cfg-fact-papel__hoja" style={{ width: `${an / 5.4}px`, height: `${al / 5.4}px` }}><i /><i /><i /></span>
          <b>{t}</b><small>{d}</small>
        </button>); })}
    </div>
  );
}

type Ej = 'b' | 'ecf' | 'cotizacion';
function ejemplo(tipo: 'factura' | 'cotizacion', ecf = false): DocVenta {
  const { lineas, totales } = calcularTotales([
    { item_id: null, descripcion: 'Consulta de medicina general', cantidad: 1, precio: 2500, descuento_pct: 0, impuesto_id: null, impuesto_tasa: 0 },
    { item_id: null, descripcion: 'Sonografía abdominal completa', cantidad: 1, precio: 3500, descuento_pct: 10, impuesto_id: null, impuesto_tasa: 0 },
    { item_id: null, descripcion: 'Certificado médico', cantidad: 2, precio: 800, descuento_pct: 0, impuesto_id: null, impuesto_tasa: 18 }]);
  const hoy = new Date().toISOString().slice(0, 10), cot = tipo === 'cotizacion', y = hoy.slice(0, 4);
  return { id: 0, tipo, estado: cot ? 'emitida' : 'pagada', numero: cot ? `COT-${y}-000045` : `FAC-${y}-000123`, ncf: cot ? '' : ecf ? 'E310000000123' : 'B0100000123', cliente_nombre: 'Empresa Ejemplo, S.R.L.', cliente_rnc: '1-01-12345-6',
    fecha: hoy, vence: hoy, total: totales.total, pagado: cot ? 0 : totales.total, saldo: cot ? totales.total : 0, moneda: 'DOP', items: lineas.length, contacto_id: null, paciente_id: null, cliente_correo: 'cuentas@ejemplo.do',
    cliente_telefono: '809-555-0100', ncf_tipo_id: null, ncf_tipo: cot ? '' : ecf ? 'E31' : 'B01', notas: 'Pago por transferencia a la cuenta de la clínica.', lineas, totales, envios: [],
    cobros: cot ? [] : [{ id: 1, numero: `REC-${y}-000088`, fecha: hoy, monto: totales.total, metodo: 'transferencia', referencia: '', por: 'Cajera de ejemplo', anulado: false } as DocVenta['cobros'][number]],
    token: '0'.repeat(32), emitida_en: null, por: 'Cajera de ejemplo', motivo_anulacion: '', documento_origen: '', acreditado: 0, notas_credito: [], acreditables: [], documento_origen_id: null, codigo_modificacion: null, cita_id: null,
    vendedor: 'Vendedora de ejemplo', vendedor_tipo: 'Recepción', sucursal: 'Sucursal principal', sucursal_direccion: '', sucursal_telefono: '' };
}
/** e-CF de ejemplo con su código de seguridad y su fecha de firma (para ver la representación impresa de la DGII). */
const ecfEjemplo = (fecha: string, total: number) => ({ codigo_seguridad: 'aB3x9Q', ecf: { ambiente: 'produccion' as const, resumen: false, fecha_firma: `${fecha.split('-').reverse().join('-')} 10:24:05`, total } });

/** Ticket de ejemplo como e-CF (E31) con su código de seguridad y QR, para ver la representación impresa completa. */
function ticketEjemplo(p: Pick<PdfVenta, 'centro' | 'cfg'>, tipo: 'factura' | 'cotizacion') {
  const d = ejemplo(tipo), y = d.fecha.slice(0, 4), cot = tipo === 'cotizacion';
  const doc = cot ? d : { ...d, ncf: 'E310000000123', ncf_tipo: 'E31', emitida_en: new Date().toISOString(), por: 'Recepción' };
  return documentoTicketFactura({ ...p, doc, token: '0'.repeat(32), codigo_seguridad: cot ? '' : 'aB3x9Q', fecha_firma: null, ncf_vence: `${Number(y) + 1}-12-31`,
    ecf: cot ? null : { ambiente: 'produccion', resumen: false, fecha_firma: `${d.fecha.split('-').reverse().join('-')} 10:24:05`, total: d.total } }, true);
}

/** El ticket a su ancho real (80 o 58 mm): el marco toma el alto del ticket al cargar. */
function PreviaTicket({ html, mm }: { html: string; mm: number }) {
  const [alto, setAlto] = useState(600);
  // El alto se vuelve a medir cuando terminan de cargar el logo y el QR (si no, el ticket queda cortado o con espacio de más)
  const medir = (f: HTMLIFrameElement) => {
    const d = f.contentDocument, h = d?.documentElement.scrollHeight; if (h) setAlto(h + 4);
    d?.querySelectorAll('img').forEach((i) => { if (!i.complete) i.addEventListener('load', () => medir(f), { once: true }); });
  };
  return <div className="cfg-fact-previa__ticket"><iframe title="Vista previa del ticket" sandbox="allow-same-origin" srcDoc={html} style={{ width: Math.round(mm * PX) + 8, height: alto }}
    onLoad={(e) => medir(e.currentTarget)} /></div>;
}

export function PreviaFactura({ base, cfg }: { base: Pick<PdfVenta, 'centro' | 'cfg'> | undefined; cfg: Partial<PdfVenta['cfg']> }) {
  const [ej, setEj] = useState<Ej>('b'), tipo = ej === 'cotizacion' ? 'cotizacion' : 'factura', [vista, setVista] = useState<'hoja' | 'ticket'>('hoja'), ro = useRef<ResizeObserver | null>(null), [ancho, setAncho] = useState(0);
  // Ref de función: al volver de «Ticket» a «Hoja» el marco es otro y hay que medirlo de nuevo (con useRef + [] se seguía
  // observando el marco viejo, ya fuera de la página, con ancho 0, y la hoja no aparecía hasta cambiar el tamaño de la ventana)
  const caja = useCallback((el: HTMLDivElement | null) => {
    ro.current?.disconnect(); ro.current = null; if (!el) return;
    setAncho(el.getBoundingClientRect().width);
    ro.current = new ResizeObserver(([x]) => { if (x!.contentRect.width > 0) setAncho(x!.contentRect.width); }); ro.current.observe(el);
  }, []);
  useEffect(() => () => ro.current?.disconnect(), []);
  const p: Pick<PdfVenta, 'centro' | 'cfg'> | undefined = base && { ...base, cfg: { ...base.cfg, ...cfg } };
  const html = useMemo(() => { if (!p) return ''; const doc = ejemplo(tipo, ej === 'ecf'), y = doc.fecha.slice(0, 4);
    return documentoFactura({ ...p, doc, token: '0'.repeat(32), codigo_seguridad: '', fecha_firma: null, ncf_vence: `${Number(y) + 1}-12-31`, ...(ej === 'ecf' ? ecfEjemplo(doc.fecha, doc.total) : {}) }, true)
    .replace(/<div class="bar">[\s\S]*?<\/div>/, '').replace('<body>', '<body style="overflow:hidden">'); }, [JSON.stringify(p), tipo, ej]); // eslint-disable-line react-hooks/exhaustive-deps
  const tk = useMemo(() => (p && vista === 'ticket' ? ticketEjemplo(p, tipo) : ''), [JSON.stringify(p), tipo, vista]); // eslint-disable-line react-hooks/exhaustive-deps
  const f = (p?.cfg.formato ?? 'carta') as Formato, [[an, al]] = PAPEL[f], [[anC]] = PAPEL.carta;
  const w = Math.round(an * PX) + BORDE, h = Math.round(al * PX) + BORDE, esc = ancho ? Math.min(1, ancho / (Math.round(anC * PX) + BORDE)) : 0;
  return (
    <aside className="cfg-fact-previa" aria-label="Vista previa de la factura">
      <div className="cfg-fact-previa__t"><span className="cfg-prev__t"><Icono n="eye" /> Así se ve <small>· datos de ejemplo, {vista === 'ticket' ? `ticket de ${p?.cfg.ticket_ancho ?? 80} mm` : PAPELES.find(([k]) => k === f)?.[1]}</small></span>
        <div className="cfg-fact-previa__alt"><Alternar etiqueta="Formato" valor={vista} onCambiar={(v) => setVista(v as 'hoja' | 'ticket')} opciones={[{ valor: 'hoja', etiqueta: 'Hoja' }, { valor: 'ticket', etiqueta: 'Ticket' }]} />
        <Alternar etiqueta="Documento" valor={ej} onCambiar={(v) => setEj(v as Ej)} opciones={[{ valor: 'b', etiqueta: 'B01/B02' }, { valor: 'ecf', etiqueta: 'e-CF' }, { valor: 'cotizacion', etiqueta: 'Cotización' }]} /></div></div>
      {vista === 'ticket' ? (tk ? <PreviaTicket html={tk} mm={p?.cfg.ticket_ancho ?? 80} /> : null) : <div ref={caja} className="cfg-fact-previa__caja" style={{ height: esc ? h * esc : 320 }}>
        {html && esc > 0 && <iframe title="Vista previa de la factura" sandbox="" srcDoc={html} className="cfg-fact-previa__hoja" style={{ width: w, height: h, transform: `translateX(-50%) scale(${esc})` }} />}
      </div>}
    </aside>
  );
}
