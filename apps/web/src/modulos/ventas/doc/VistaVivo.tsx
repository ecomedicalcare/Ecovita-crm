import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { DocVenta, PdfVenta } from '@ecovita/shared';
import { Boton, Icono, Modal, SelloValidado, FalloLinea } from '@/kit';
import { api as llamar } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { PAPEL } from '../../docmed/pdf/cuerpo';
import { documentoFactura } from '../pdf/hoja';

/**
 * Vista previa en vivo (Carlos, 25-nov-2026): la hoja real de la factura o la cotización (mismo `documentoFactura` del PDF,
 * con el papel y los ajustes de la clínica) que se va llenando mientras se escribe, debajo del total. Mientras es borrador
 * lleva la marca «BORRADOR»; al emitir cae el sello que toca: EMITIDA (con su NCF), PAGADA, ABONADA, COTIZACIÓN VÁLIDA,
 * ACEPTADA o ANULADA. «Ver en grande» abre la hoja a tamaño real.
 */
const PX = 3.7795, BORDE = 36;
type Ajustes = Pick<PdfVenta, 'centro' | 'cfg'>;

function sello(d: DocVenta): [string, 'acento' | 'ok' | 'peligro', string] | null {
  const cot = d.tipo === 'cotizacion';
  if (d.estado === 'borrador') return null;
  if (d.estado === 'anulada') return ['ANULADA', 'peligro', d.numero];
  if (cot) return d.estado === 'aceptada' ? ['ACEPTADA', 'ok', d.numero] : ['COTIZACIÓN VÁLIDA', 'acento', d.vence ? `hasta ${d.vence.split('-').reverse().join('/')}` : d.numero];
  // flu-2 / H3: acreditada por completo con notas de crédito (no se cobró)
  if (d.tipo === 'factura' && d.acreditado > 0 && d.acreditado >= d.total - 0.005) return ['ACREDITADA', 'acento', d.ncf || d.numero];
  if (d.tipo === 'nota_credito') return ['NOTA DE CRÉDITO', 'acento', d.ncf || d.numero];
  if (d.estado === 'pagada') return ['PAGADA', 'ok', d.ncf || d.numero];
  if (d.estado === 'parcial') return ['ABONADA', 'acento', d.ncf || d.numero];
  return ['EMITIDA', 'acento', d.ncf ? `NCF ${d.ncf}` : d.numero];
}

export function VistaVivo({ doc }: { doc: DocVenta }) {
  const { datos: aj, error: ajErr, recargar: ajRe } = useConsulta('/api/ventas/pdf_ajustes', () => llamar<Ajustes>('/api/ventas/pdf_ajustes'));
  const caja = useRef<HTMLDivElement>(null), [ancho, setAncho] = useState(0), [grande, setGrande] = useState(false), d = useDeferredValue(doc);
  useEffect(() => { const el = caja.current; if (!el) return; const ro = new ResizeObserver(([x]) => setAncho(x!.contentRect.width)); ro.observe(el); return () => ro.disconnect(); }, []);
  const html = useMemo(() => (aj ? documentoFactura({ ...aj, doc: d, token: d.token || '0'.repeat(32), codigo_seguridad: '', fecha_firma: null }, true)
    .replace(/<div class="bar">[\s\S]*?<\/div>/, '').replace('<body>', '<body style="overflow:hidden">')
    .replace('<div class="cuerpo">', d.estado === 'borrador' ? '<div class="anulada" style="color:rgba(100,116,139,.16)">BORRADOR</div><div class="cuerpo">' : '<div class="cuerpo">') : ''), [aj, d]);
  const [[an, al]] = PAPEL[aj?.cfg.formato ?? 'carta'], w = Math.round(an * PX) + BORDE, h = Math.round(al * PX) + BORDE, esc = ancho ? ancho / w : 0, s = sello(d);
  return (
    <section className="ck-card vt-vivo" aria-label="Vista previa del documento">
      <header className="vt-vivo__t"><b><Icono n="eye" /> Así va quedando</b><small>{d.estado === 'borrador' ? 'Se actualiza mientras escribes' : 'El documento emitido'}</small></header>
      <div ref={caja} className="vt-vivo__caja" style={{ height: esc ? h * esc : 240 }}>
        {html && esc > 0 && <iframe title="Vista previa en vivo" sandbox="" srcDoc={html} className="vt-vivo__hoja" style={{ width: w, height: h, transform: `scale(${esc})` }} />}
        {s && <span key={s[0]} className="vt-vivo__sello"><SelloValidado texto={s[0]} tono={s[1]} detalle={s[2]} /></span>}
      </div>
      {ajErr && !aj && <FalloLinea mensaje="No se pudo preparar la vista previa" onReintentar={ajRe} />}
      <Boton variante="ghost" tamano="sm" icono="maximize-2" disabled={!html} onClick={() => setGrande(true)}>Ver en grande</Boton>
      {grande && <Modal abierto onCerrar={() => setGrande(false)} titulo="Vista previa" subtitulo={d.estado === 'borrador' ? 'Borrador: el número y el NCF se asignan al emitir' : d.numero} icono="eye" tamano="xl"
        pie={<Boton variante="ghost" onClick={() => setGrande(false)}>Cerrar</Boton>}>
        <div className="vt-vivo__grande"><iframe title="Vista previa a tamaño real" sandbox="" srcDoc={html} style={{ width: w, height: h }} />{s && <span className="vt-vivo__sello"><SelloValidado texto={s[0]} tono={s[1]} detalle={s[2]} cae={false} /></span>}</div>
      </Modal>}
    </section>
  );
}
