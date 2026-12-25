import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { PdfVenta, ValidacionVenta } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Aviso } from '@/components/ecognia/Bloques';
import {
  CargandoValidacion, DatoValidacion, DatosValidacion, ErrorValidacion, EstadoValidacion, EtiquetaValidacion, IdValidacion,
  PaginaValidacion, SeccionValidacion, TarjetaValidacion,
} from '@/components/ecognia/Validacion';
import { api, ErrorApi } from '@/lib/api';
import { escribirDoc } from '@/lib/ventanaDoc';
import { dinero } from '../pdf/cuerpo';
import { documentoFactura } from '../pdf/hoja';
import { AceptarCotizacion } from './AceptarCotizacion';
import '@/estilos/modulos-propios.css';

/**
 * Validación pública del QR de una factura o cotización (fin-4b), sin iniciar sesión: auténtica o anulada, con el
 * número, el NCF, la fecha, el total, el emisor y el cliente (abreviado). Si no está anulada se puede ver y descargar.
 * Con &descargar=1 (enlace del correo o WhatsApp) abre el documento directamente. Piezas comunes en
 * components/ecognia/Validacion (ronda id-6).
 */
const dmy = (f: string) => f.split('-').reverse().join('/');

export default function PaginaValidarFactura() {
  const [sp] = useSearchParams(), t = sp.get('token') ?? '';
  const [d, setD] = useState<ValidacionVenta | null>(null), [error, setError] = useState<string | null>(null);
  const url = `/api/publico/factura?token=${encodeURIComponent(t)}`;
  const cargar = () => api<ValidacionVenta>(url, { cache: 'no-store' }).then(setD).catch((e) => setError(e instanceof ErrorApi ? e.message : 'No se pudo validar el comprobante.'));
  useEffect(() => { void cargar(); }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  const ver = async (aqui = false) => {
    const v = aqui ? window : window.open('', '_blank');
    if (!v) return;
    try { escribirDoc(v, documentoFactura(await api<PdfVenta>(`${url}&pdf=1`), true)); } catch { if (!aqui) v.close(); }
  };
  useEffect(() => { if (d?.pdf && sp.get('descargar') === '1') void ver(true); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const cot = d?.tipo === 'cotizacion';
  const centro = d ? { nombre: d.emisor, rnc: d.rnc_emisor } : null;
  return (
    <PaginaValidacion titulo={d ? `Validación · ${d.numero}` : 'Validar comprobante'} centro={centro} sub="Verificación de comprobantes"
      pie={<p className="m-0">Verificado el {new Date().toLocaleString('es-DO')}</p>}>
      {error ? <ErrorValidacion titulo="No se pudo validar el comprobante" mensaje={error} ayuda="Si cree que es un error, comuníquese con la empresa que lo emitió." />
        : !d ? <CargandoValidacion /> : <>
          <TarjetaValidacion>
            <EstadoValidacion tono={d.valido ? 'ok' : 'peligro'} icono={d.valido ? 'shield-check' : 'ban'}
              titulo={d.valido ? (cot ? 'Cotización válida' : 'Comprobante válido') : 'Comprobante anulado'}>
              {d.valido ? 'Fue emitido por la empresa y coincide con su registro.' : 'Fue anulado por la empresa y no tiene valor.'}
            </EstadoValidacion>
            {d.motivo && <div className="mx-4 mt-4 sm:mx-6"><Aviso tono="peligro">{d.motivo}</Aviso></div>}
            <IdValidacion numero={d.numero}>
              <EtiquetaValidacion icono={cot ? 'file-text' : 'receipt'}>{cot ? 'Cotización' : 'Factura'}</EtiquetaValidacion>
              <EtiquetaValidacion suave>{d.ncf ? `NCF ${d.ncf}` : 'Sin comprobante fiscal'}</EtiquetaValidacion>
            </IdValidacion>
            <SeccionValidacion icono="receipt" titulo="Comprobante">
              <DatosValidacion>
                <DatoValidacion et="Fecha">{dmy(d.fecha)}</DatoValidacion>
                <DatoValidacion et="Total"><span className="tabular-nums">{dinero(d.total, d.moneda)}</span></DatoValidacion>
                <DatoValidacion et="Emisor">{d.emisor}{d.rnc_emisor ? ` · RNC ${d.rnc_emisor}` : ''}</DatoValidacion>
                <DatoValidacion et="Cliente">{d.cliente}</DatoValidacion>
                {cot && d.vence && <DatoValidacion et="Válida hasta">{dmy(d.vence)}</DatoValidacion>}
              </DatosValidacion>
            </SeccionValidacion>
            {d.aceptada && <div className="mx-4 mt-4 sm:mx-6"><Aviso tono="ok" titulo="Cotización aceptada">Por {d.aceptada.nombre} el {dmy(d.aceptada.fecha.slice(0, 10))} a las {d.aceptada.fecha.slice(11)}.</Aviso></div>}
            {d.aceptable && <AceptarCotizacion token={t} alAceptar={() => void cargar()} />}
            <div className="h-4" />
          </TarjetaValidacion>
          {d.pdf && <Button size="lg" className="w-full" onClick={() => void ver()}><Icono n="eye" /> Ver y descargar el comprobante</Button>}
        </>}
    </PaginaValidacion>
  );
}
