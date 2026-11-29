import { toast } from '@/kit';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { PdfDoc, ValidacionDoc } from '@ecovita/shared';
import { api, ErrorApi } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import { urlArchivo } from '@/lib/archivos';
import { documentoHtml } from '../pdf/hoja';
import { escribirDoc } from '@/lib/ventanaDoc';
import './validar.css';

/**
 * Validación pública del QR de una receta u orden (validar-indicacion.php), sin iniciar sesión: válido / anulado /
 * vencido con su número, fechas, paciente, médico y contenido. Si sigue vigente, se puede ver e imprimir el documento.
 */
const dmy = (f: string) => f.split('-').reverse().join('/');

export default function PaginaValidar() {
  const [sp] = useSearchParams();
  const t = sp.get('token') ?? '';
  const [d, setD] = useState<ValidacionDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { void telonAbrir('.val-cab'); }, []);
  useEffect(() => {
    api<ValidacionDoc>(`/api/publico/indicacion?token=${encodeURIComponent(t)}`, { cache: 'no-store' }).then(setD)
      .catch((e) => setError(e instanceof ErrorApi ? e.message : 'No se pudo validar el documento.'));
  }, [t]);
  const verPdf = async () => {
    const v = window.open('', '_blank');
    if (!v) return;
    try { const p = await api<PdfDoc>(`/api/publico/indicacion?token=${encodeURIComponent(t)}&pdf=1`); escribirDoc(v, documentoHtml([p], true)); }
    catch { v.close(); }
  };
  useEffect(() => { document.title = d ? `Validación · ${d.numero}` : 'Validar documento'; }, [d]);
  // Enlace de descarga del correo / WhatsApp / SMS (&descargar=1): si sigue vigente, abre el documento listo para guardar o imprimir
  useEffect(() => {
    if (!d?.pdf || sp.get('descargar') !== '1') return;
    void api<PdfDoc>(`/api/publico/indicacion?token=${encodeURIComponent(t)}&pdf=1`).then((p) => { escribirDoc(window, documentoHtml([p], true)); }).catch((e: Error) => toast('error', `No se pudo abrir el PDF: ${e.message}`));
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="val">
      <div className={`val-card${d ? (d.valido ? ' is-ok' : ' is-mal') : error ? ' is-mal' : ''}`} style={{ ['--k' as string]: d?.color ?? '#2563eb' }}>
        <header className="val-cab">
          <span className="val-ico" aria-hidden="true">{!d && !error ? '…' : d?.valido ? '✓' : '!'}</span>
          <div><small>Validación de documento médico</small>
            <b>{error ? 'No se pudo validar' : !d ? 'Verificando…' : d.valido ? 'Documento válido' : d.estado === 'anulada' ? 'Documento anulado' : 'Documento vencido'}</b></div>
        </header>
        {error && <p className="val-err">{error}</p>}
        {d && (<>
          {d.motivo && <p className="val-err">{d.motivo}</p>}
          <section className="val-doc"><span className="val-sym">{d.simbolo}</span><div><b>{d.titulo}</b><small>{d.numero}</small></div></section>
          <dl className="val-datos">
            <div><dt>Emitido</dt><dd>{dmy(d.fecha)}</dd></div><div><dt>Válido hasta</dt><dd>{dmy(d.vence)}</dd></div>
            <div><dt>Paciente</dt><dd>{d.paciente.nombre}</dd></div>{d.paciente.edad != null && <div><dt>Edad</dt><dd>{d.paciente.edad} años</dd></div>}
            {d.paciente.cedula && <div><dt>Cédula</dt><dd>{d.paciente.cedula}</dd></div>}
            <div><dt>Médico</dt><dd>{d.medico.nombre}{d.medico.especialidad ? ` · ${d.medico.especialidad}` : ''}{d.medico.exequatur ? ` · Exequátur ${d.medico.exequatur}` : ''}</dd></div>
          </dl>
          {(d.medico.firma || d.medico.sello) && <div className="val-firma">
            {d.medico.firma && <figure><img src={urlArchivo(d.medico.firma) ?? ''} alt="Firma del médico" /><figcaption>Firma</figcaption></figure>}
            {d.medico.sello && <figure><img className={d.medico.sello_forma === 'rectangular' ? '' : 'is-circ'} src={urlArchivo(d.medico.sello) ?? ''} alt="Sello del médico" /><figcaption>Sello</figcaption></figure>}
          </div>}
          {d.cuerpo.trim() && <pre className="val-cuerpo">{d.cuerpo}</pre>}
          {d.meds.length > 0 && <ol className="val-meds">{d.meds.map((m, i) => <li key={i}><b>{m.n}</b>{m.pos && <small>{m.pos}</small>}</li>)}</ol>}
          {d.pdf && <button type="button" className="val-btn" onClick={() => void verPdf()}>Ver e imprimir el documento</button>}
          <footer className="val-pie">{d.centro} · Verificado el {new Date().toLocaleString('es-DO')}</footer>
        </>)}
      </div>
    </main>
  );
}
