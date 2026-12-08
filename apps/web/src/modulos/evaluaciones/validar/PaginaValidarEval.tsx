import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ValidarEval } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import {
  CargandoValidacion, DatoValidacion, DatosValidacion, ErrorValidacion, EstadoValidacion, EtiquetaValidacion, IdValidacion,
  NotaValidacion, PaginaValidacion, SeccionValidacion, TarjetaValidacion, type TonoValidacion,
} from '@/components/ecognia/Validacion';
import type { Tono } from '@/components/ecognia/tonos';
import { api, ErrorApi } from '@/lib/api';

/**
 * Validación pública del QR de la evaluación médica (evaluacion-3), sin sesión: confirma que el documento es auténtico,
 * su estado y vigencia, el paciente en parcial, la empresa y la aptitud. Nunca muestra datos clínicos ni ofrece el PDF
 * (el expediente es confidencial). Piezas comunes en components/ecognia/Validacion (ronda id-6).
 */
const EST: Record<ValidarEval['estado'], [TonoValidacion, string, string, string]> = {
  vigente: ['ok', 'shield-check', 'Evaluación válida', 'Es auténtica, está firmada por el médico y se encuentra vigente.'],
  vencida: ['aviso', 'timer-off', 'Evaluación vencida', 'Es auténtica, pero superó su período de vigencia.'],
  anulada: ['peligro', 'ban', 'Evaluación anulada', 'Fue anulada por el centro médico y no tiene valor.'],
  sin_firmar: ['aviso', 'pen-line', 'Evaluación sin firmar', 'Se reabrió para corregirla y todavía no se ha vuelto a firmar.'],
};
const APTITUD: Record<string, Tono> = { apto: 'ok', apto_restricciones: 'aviso', pendiente: 'info', no_apto: 'peligro' };

export default function PaginaValidarEval() {
  const [sp] = useSearchParams(), token = sp.get('token') ?? '';
  const [e, setE] = useState<ValidarEval | null>(null);
  const [err, setErr] = useState<{ msg: string; bloqueado: boolean } | null>(null);
  useEffect(() => {
    setE(null); setErr(null);
    api<ValidarEval>(`/api/publico/evaluacion?token=${encodeURIComponent(token)}`, { cache: 'no-store' }).then(setE)
      .catch((x) => setErr({ msg: x instanceof ErrorApi ? x.message : 'No se pudo verificar la evaluación.', bloqueado: x instanceof ErrorApi && x.status === 429 }));
  }, [token]);
  const ce = e?.centro ?? null, [tono, ico, t, s] = EST[e?.estado ?? 'anulada'] ?? EST.anulada;
  return (
    <PaginaValidacion titulo={`Validación de evaluación médica · ${ce?.nombre ?? 'Ecognia'}`} centro={ce} sub="Verificación de evaluaciones médicas"
      pie={ce?.telefono && <p className="m-0">Para consultas sobre esta evaluación, llama al centro médico: {ce.telefono}</p>}>
      {err ? <ErrorValidacion titulo="No se pudo verificar la evaluación" mensaje={err.msg} bloqueado={err.bloqueado} ayuda="Si cree que es un error, comuníquese con el centro médico que la emitió." />
        : !e ? <CargandoValidacion /> : <TarjetaValidacion>
          <EstadoValidacion tono={tono} icono={ico} titulo={t}>
            {s}
            {e.estado === 'vigente' && e.vence ? <><br />Vigente hasta el <b>{e.vence}</b>{e.dias_restantes != null ? ` (${e.dias_restantes} días)` : ''}.</> : e.estado === 'vencida' && e.vence ? <><br />Venció el <b>{e.vence}</b>.</> : null}
          </EstadoValidacion>
          <IdValidacion numero={e.codigo}><EtiquetaValidacion icono="stethoscope">Evaluación médica</EtiquetaValidacion></IdValidacion>
          <SeccionValidacion icono="user" titulo="Trabajador">
            <DatosValidacion>
              <DatoValidacion et="Nombre">{e.paciente.nombre}</DatoValidacion>
              <DatoValidacion et={e.paciente.doc_label} mono>{e.paciente.doc || '—'}</DatoValidacion>
              {e.empresa && <DatoValidacion et="Empresa">{e.empresa}</DatoValidacion>}
              {e.puesto && <DatoValidacion et="Puesto">{e.puesto}</DatoValidacion>}
            </DatosValidacion>
          </SeccionValidacion>
          {e.aptitud && <SeccionValidacion icono="badge-check" titulo="Aptitud laboral">
            <Aviso tono={APTITUD[e.aptitud.valor] ?? 'info'} icono="clipboard-check" titulo={e.aptitud.texto}>
              {e.aptitud.tipo && <>Restricción {e.aptitud.tipo}{e.aptitud.revision ? `, con revisión el ${e.aptitud.revision}` : ''}.</>}
            </Aviso>
          </SeccionValidacion>}
          <SeccionValidacion icono="pen-line" titulo="Firma">
            <DatosValidacion>
              <DatoValidacion et="Médico">{e.medico.nombre}</DatoValidacion>
              <DatoValidacion et="Especialidad">{e.medico.especialidad}</DatoValidacion>
              <DatoValidacion et="Exequátur" mono>{e.medico.exequatur}</DatoValidacion>
              <DatoValidacion et="Fecha de la firma">{e.fecha || '—'}</DatoValidacion>
            </DatosValidacion>
          </SeccionValidacion>
          <NotaValidacion>Por privacidad, esta página solo confirma el documento. El expediente médico es confidencial y no se publica.</NotaValidacion>
        </TarjetaValidacion>}
    </PaginaValidacion>
  );
}
