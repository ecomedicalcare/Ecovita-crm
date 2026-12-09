import { toast } from '@/kit';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { PdfDoc, ValidacionDoc } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Aviso } from '@/components/ecognia/Bloques';
import {
  CargandoValidacion, DatoValidacion, DatosValidacion, ErrorValidacion, EstadoValidacion, EtiquetaValidacion, FirmasValidacion,
  IdValidacion, PaginaValidacion, SeccionValidacion, TarjetaValidacion,
} from '@/components/ecognia/Validacion';
import { api, ErrorApi } from '@/lib/api';
import { urlArchivo } from '@/lib/archivos';
import { documentoHtml } from '../pdf/hoja';
import { escribirDoc } from '@/lib/ventanaDoc';

/**
 * Validación pública del QR de una receta u orden, sin iniciar sesión: válido / anulado / vencido con su número, fechas,
 * paciente, médico y contenido. Si sigue vigente, se puede ver e imprimir el documento. Piezas comunes en
 * components/ecognia/Validacion (ronda id-6).
 */
const dmy = (f: string) => f.split('-').reverse().join('/');

export default function PaginaValidar() {
  const [sp] = useSearchParams();
  const t = sp.get('token') ?? '';
  const [d, setD] = useState<ValidacionDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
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
  // Enlace de descarga del correo / WhatsApp / SMS (&descargar=1): si sigue vigente, abre el documento listo para guardar o imprimir
  useEffect(() => {
    if (!d?.pdf || sp.get('descargar') !== '1') return;
    void api<PdfDoc>(`/api/publico/indicacion?token=${encodeURIComponent(t)}&pdf=1`).then((p) => { escribirDoc(window, documentoHtml([p], true)); }).catch((e: Error) => toast('error', `No se pudo abrir el PDF: ${e.message}`));
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const centro = d ? { nombre: d.centro } : null;
  return (
    <PaginaValidacion titulo={d ? `Validación · ${d.numero}` : 'Validar documento'} centro={centro} sub="Verificación de recetas y órdenes médicas"
      pie={<p className="m-0">Verificado el {new Date().toLocaleString('es-DO')}</p>}>
      {error ? <ErrorValidacion titulo="No se pudo validar el documento" mensaje={error} />
        : !d ? <CargandoValidacion /> : <>
          <TarjetaValidacion>
            <EstadoValidacion tono={d.valido ? 'ok' : 'peligro'} icono={d.valido ? 'shield-check' : d.estado === 'anulada' ? 'ban' : 'timer-off'}
              titulo={d.valido ? 'Documento válido' : d.estado === 'anulada' ? 'Documento anulado' : 'Documento vencido'}>
              {d.valido ? 'Es auténtico y se encuentra vigente.' : d.estado === 'anulada' ? 'Fue anulado por el centro médico y no tiene valor.' : 'Es auténtico, pero superó su período de vigencia.'}
            </EstadoValidacion>
            {d.motivo && <div className="mx-4 mt-4 sm:mx-6"><Aviso tono="peligro">{d.motivo}</Aviso></div>}
            <IdValidacion numero={d.numero}><EtiquetaValidacion><b className="italic">{d.simbolo}</b> {d.titulo}</EtiquetaValidacion></IdValidacion>
            <SeccionValidacion icono="file-text" titulo="Documento">
              <DatosValidacion>
                <DatoValidacion et="Emitido">{dmy(d.fecha)}</DatoValidacion>
                <DatoValidacion et="Válido hasta">{dmy(d.vence)}</DatoValidacion>
                <DatoValidacion et="Paciente">{d.paciente.nombre}</DatoValidacion>
                {d.paciente.edad != null && <DatoValidacion et="Edad">{d.paciente.edad} años</DatoValidacion>}
                {d.paciente.cedula && <DatoValidacion et="Cédula" mono>{d.paciente.cedula}</DatoValidacion>}
                <DatoValidacion et="Médico" ancho>{d.medico.nombre}{d.medico.especialidad ? ` · ${d.medico.especialidad}` : ''}{d.medico.exequatur ? ` · Exequátur ${d.medico.exequatur}` : ''}</DatoValidacion>
              </DatosValidacion>
              <FirmasValidacion firma={urlArchivo(d.medico.firma)} sello={urlArchivo(d.medico.sello)} selloRedondo={d.medico.sello_forma !== 'rectangular'} />
            </SeccionValidacion>
            {(d.cuerpo.trim() || d.meds.length > 0) && <SeccionValidacion icono="clipboard-check" titulo="Contenido">
              {d.cuerpo.trim() && <pre className="m-0 max-h-64 overflow-auto rounded-lg bg-muted/50 px-3 py-2.5 font-sans text-sm leading-relaxed whitespace-pre-wrap">{d.cuerpo}</pre>}
              {d.meds.length > 0 && <ol className="m-0 mt-2 grid gap-1.5 pl-5 text-sm">{d.meds.map((m, i) => <li key={i}><b>{m.n}</b>{m.pos && <small className="block text-muted-foreground">{m.pos}</small>}</li>)}</ol>}
            </SeccionValidacion>}
            <div className="h-4" />
          </TarjetaValidacion>
          {d.pdf && <Button size="lg" className="w-full" onClick={() => void verPdf()}><Icono n="eye" /> Ver e imprimir el documento</Button>}
        </>}
    </PaginaValidacion>
  );
}
