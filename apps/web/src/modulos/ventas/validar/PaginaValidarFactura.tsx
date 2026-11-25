import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { PdfVenta, ValidacionVenta } from '@ecovita/shared';
import { api, ErrorApi } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import { escribirDoc } from '@/lib/ventanaDoc';
import { dinero } from '../pdf/cuerpo';
import { documentoFactura } from '../pdf/hoja';
import '../../docmed/validar/validar.css';

/**
 * Validación pública del QR de una factura o cotización (fin-4b), sin iniciar sesión: auténtica o anulada, con el
 * número, el NCF, la fecha, el total, el emisor y el cliente (abreviado). Si no está anulada se puede ver y descargar.
 * Con &descargar=1 (enlace del correo o WhatsApp) abre el documento directamente.
 */
const dmy = (f: string) => f.split('-').reverse().join('/');

export default function PaginaValidarFactura() {
  const [sp] = useSearchParams(), t = sp.get('token') ?? '';
  const [d, setD] = useState<ValidacionVenta | null>(null), [error, setError] = useState<string | null>(null);
  const url = `/api/publico/factura?token=${encodeURIComponent(t)}`;
  useEffect(() => { void telonAbrir('.val-cab'); }, []);
  useEffect(() => { api<ValidacionVenta>(url, { cache: 'no-store' }).then(setD).catch((e) => setError(e instanceof ErrorApi ? e.message : 'No se pudo validar el comprobante.')); }, [url]);
  useEffect(() => { document.title = d ? `Validación · ${d.numero}` : 'Validar comprobante'; }, [d]);
  const ver = async (aqui = false) => {
    const v = aqui ? window : window.open('', '_blank');
    if (!v) return;
    try { escribirDoc(v, documentoFactura(await api<PdfVenta>(`${url}&pdf=1`), true)); } catch { if (!aqui) v.close(); }
  };
  useEffect(() => { if (d?.pdf && sp.get('descargar') === '1') void ver(true); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const cot = d?.tipo === 'cotizacion';
  return (
    <main className="val">
      <div className={`val-card${d ? (d.valido ? ' is-ok' : ' is-mal') : error ? ' is-mal' : ''}`} style={{ ['--k' as string]: cot ? '#0f766e' : '#1e3a8a' }}>
        <header className="val-cab">
          <span className="val-ico" aria-hidden="true">{!d && !error ? '…' : d?.valido ? '✓' : '!'}</span>
          <div><small>Validación de comprobante</small><b>{error ? 'No se pudo validar' : !d ? 'Verificando…' : d.valido ? (cot ? 'Cotización auténtica' : 'Comprobante auténtico') : 'Comprobante anulado'}</b></div>
        </header>
        {error && <p className="val-err">{error}</p>}
        {d && <>
          {d.motivo && <p className="val-err">{d.motivo}</p>}
          <section className="val-doc"><span className="val-sym">{cot ? 'COT' : 'FAC'}</span><div><b>{cot ? 'Cotización' : 'Factura'} {d.numero}</b><small>{d.ncf ? `NCF ${d.ncf}` : 'Sin comprobante fiscal'}</small></div></section>
          <dl className="val-datos">
            <div><dt>Fecha</dt><dd>{dmy(d.fecha)}</dd></div><div><dt>Total</dt><dd>{dinero(d.total, d.moneda)}</dd></div>
            <div><dt>Emisor</dt><dd>{d.emisor}{d.rnc_emisor ? ` · RNC ${d.rnc_emisor}` : ''}</dd></div><div><dt>Cliente</dt><dd>{d.cliente}</dd></div>
          </dl>
          {d.pdf && <button type="button" className="val-btn" onClick={() => void ver()}>Ver y descargar el comprobante</button>}
          <footer className="val-pie">{d.emisor} · Verificado el {new Date().toLocaleString('es-DO')}</footer>
        </>}
      </div>
    </main>
  );
}
