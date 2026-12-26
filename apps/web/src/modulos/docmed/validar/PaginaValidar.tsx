import { useEffect, useState } from 'react';
import type { PdfDoc, ValidacionDoc } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Aviso } from '@/components/ecognia/Bloques';
import { falloPdf, PaseDescarga, usePase } from '@/components/ecognia/ValidacionPase';
import {
  CargandoValidacion, DatoValidacion, DatosValidacion, ErrorValidacion, EstadoValidacion, EtiquetaValidacion, FirmasValidacion,
  IdValidacion, PaginaValidacion, SeccionValidacion, TarjetaValidacion,
} from '@/components/ecognia/Validacion';
import { api, ErrorApi } from '@/lib/api';
import { urlArchivo } from '@/lib/archivos';
import { docReceta } from '../diseno/documento';
import { escribirDoc } from '@/lib/ventanaDoc';
import '@/estilos/modulos-propios.css';

/**
 * Validación pública del QR de una receta u orden, sin iniciar sesión (qr-1, Carlos 18-dic-2026): válido / anulado /
 * vencido con su número, fechas, médico y el paciente enmascarado; sin el texto ni los medicamentos (Q2). Si sigue
 * vigente, el paciente confirma su fecha de nacimiento y puede ver e imprimir el documento (Q3). Piezas comunes en
 * components/ecognia/Validacion (ronda id-6).
 */
const dmy = (f: string) => f.split('-').reverse().join('/');

/** token: viene de /validar/IN-<token>. */
export default function PaginaValidar({ token: t }: { token: string }) {
  const [d, setD] = useState<ValidacionDoc | null>(null), [pase, setPase] = usePase(), [fallo, setFallo] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<ValidacionDoc>(`/api/publico/indicacion?token=${encodeURIComponent(t)}`, { cache: 'no-store' }).then(setD)
      .catch((e) => setError(e instanceof ErrorApi ? e.message : 'No se pudo validar el documento.'));
  }, [t]);
  const verPdf = async () => {
    const v = window.open('', '_blank');
    if (!v) { setFallo('El navegador bloqueó la ventana. Permita las ventanas emergentes para este sitio.'); return; }
    setFallo('');
    try { const p = await api<PdfDoc>(`/api/publico/indicacion?token=${encodeURIComponent(t)}&pdf=1&pase=${encodeURIComponent(pase)}`); escribirDoc(v, await docReceta([p], true)); }
    catch (e) { v.close(); setFallo(falloPdf(e, setPase)); }
  };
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
                {d.paciente.doc && <DatoValidacion et="Documento" mono>{d.paciente.doc}</DatoValidacion>}
                <DatoValidacion et="Médico" ancho>{d.medico.nombre}{d.medico.especialidad ? ` · ${d.medico.especialidad}` : ''}{d.medico.exequatur ? ` · Exequátur ${d.medico.exequatur}` : ''}</DatoValidacion>
              </DatosValidacion>
              <FirmasValidacion firma={urlArchivo(d.medico.firma)} sello={urlArchivo(d.medico.sello)} selloRedondo={d.medico.sello_forma !== 'rectangular'} />
            </SeccionValidacion>
            {d.pdf && !pase && <PaseDescarga codigo={`IN-${t}`} onPase={setPase} />}
            <div className="h-4" />
          </TarjetaValidacion>
          {d.pdf && pase && <Button size="lg" className="w-full" onClick={() => void verPdf()}><Icono n="eye" /> Ver e imprimir el documento</Button>}
          {fallo && <Aviso tono="peligro" icono="circle-x">{fallo}</Aviso>}
        </>}
    </PaginaValidacion>
  );
}
