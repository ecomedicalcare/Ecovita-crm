import { useEffect, useState } from 'react';
import type { ValidarNota } from '@ecovita/shared';
import {
  CargandoValidacion, DatoValidacion, DatosValidacion, ErrorValidacion, EstadoValidacion, EtiquetaValidacion, IdValidacion,
  NotaValidacion, PaginaValidacion, SeccionValidacion, TarjetaValidacion, type TonoValidacion,
} from '@/components/ecognia/Validacion';
import { api, ErrorApi } from '@/lib/api';

/**
 * Validación pública del QR de la nota de evolución (fcu-6), sin sesión y con las mismas piezas que los demás
 * documentos clínicos: confirma que la nota es auténtica, si está firmada o anulada, el paciente en parcial y el
 * médico. Nunca muestra el SOAP, los signos ni el PDF (el expediente es confidencial).
 */
const EST: Record<ValidarNota['estado'], [TonoValidacion, string, string, string]> = {
  firmada: ['ok', 'shield-check', 'Nota válida', 'Es auténtica y está firmada por el médico tratante.'],
  anulada: ['peligro', 'ban', 'Nota anulada', 'Fue anulada por el centro médico y no tiene valor.'],
  sin_firmar: ['aviso', 'pen-line', 'Nota sin firmar', 'Todavía no está firmada: no tiene valor como documento.'],
};

/** token: viene de /validar/NE-<token>. */
export default function PaginaValidarNota({ token }: { token: string }) {
  const [n, setN] = useState<ValidarNota | null>(null);
  const [err, setErr] = useState<{ msg: string; bloqueado: boolean } | null>(null);
  useEffect(() => {
    setN(null); setErr(null);
    api<ValidarNota>(`/api/publico/nota?token=${encodeURIComponent(token)}`, { cache: 'no-store' }).then(setN)
      .catch((x) => setErr({ msg: x instanceof ErrorApi ? x.message : 'No se pudo verificar la nota.', bloqueado: x instanceof ErrorApi && x.status === 429 }));
  }, [token]);
  const ce = n?.centro ?? null, [tono, ico, t, s] = EST[n?.estado ?? 'anulada'] ?? EST.anulada;
  return (
    <PaginaValidacion titulo={`Validación de nota de evolución · ${ce?.nombre ?? 'Ecognia'}`} centro={ce} sub="Verificación de notas de evolución"
      pie={ce?.telefono && <p className="m-0">Para consultas sobre esta nota, llama al centro médico: {ce.telefono}</p>}>
      {err ? <ErrorValidacion titulo="No se pudo verificar la nota" mensaje={err.msg} bloqueado={err.bloqueado} ayuda="Si cree que es un error, comuníquese con el centro médico que la emitió." />
        : !n ? <CargandoValidacion /> : <TarjetaValidacion>
          <EstadoValidacion tono={tono} icono={ico} titulo={t}>{s}</EstadoValidacion>
          <IdValidacion numero={n.codigo}><EtiquetaValidacion icono="notebook-pen">Nota de evolución</EtiquetaValidacion></IdValidacion>
          <SeccionValidacion icono="user" titulo="Paciente">
            <DatosValidacion>
              <DatoValidacion et="Nombre">{n.paciente.nombre}</DatoValidacion>
              <DatoValidacion et={n.paciente.doc_label} mono>{n.paciente.doc || '—'}</DatoValidacion>
              <DatoValidacion et="Fecha de la nota">{n.fecha || '—'}</DatoValidacion>
            </DatosValidacion>
          </SeccionValidacion>
          <SeccionValidacion icono="pen-line" titulo="Firma">
            <DatosValidacion>
              <DatoValidacion et="Médico">{n.medico.nombre}</DatoValidacion>
              <DatoValidacion et="Especialidad">{n.medico.especialidad}</DatoValidacion>
              <DatoValidacion et="Exequátur" mono>{n.medico.exequatur}</DatoValidacion>
              <DatoValidacion et="Fecha de la firma">{n.firmado || '—'}</DatoValidacion>
            </DatosValidacion>
          </SeccionValidacion>
          <NotaValidacion>Por privacidad, esta página solo confirma el documento. El expediente médico es confidencial y no se publica.</NotaValidacion>
        </TarjetaValidacion>}
    </PaginaValidacion>
  );
}
