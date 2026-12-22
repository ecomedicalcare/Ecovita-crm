import { useEffect, useState } from 'react';
import { MODALIDAD_PACS, type ModalidadPacs, type ValidarPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Aviso } from '@/components/ecognia/Bloques';
import { falloPdf, PaseDescarga, usePase } from '@/components/ecognia/ValidacionPase';
import {
  AnilloVigencia, CargandoValidacion, DatoValidacion, DatosValidacion, ErrorValidacion, EstadoValidacion, EtiquetaValidacion,
  FirmasValidacion, IdValidacion, NotaValidacion, PaginaValidacion, SeccionValidacion, TarjetaValidacion, type TonoValidacion,
} from '@/components/ecognia/Validacion';
import { api, ErrorApi } from '@/lib/api';
import { Imagenes } from './Imagenes';

/**
 * Verificación pública del informe médico, sin sesión (qr-1): sello de autenticidad, anillo de vigencia, estudio,
 * paciente enmascarado y médico firmante (firma y sello si el centro lo permite). El PDF y las imágenes (con su
 * vencimiento y el ZIP) solo para el paciente que confirma su fecha de nacimiento, y solo firmado y vigente. Piezas
 * comunes en components/ecognia/Validacion (ronda id-6).
 */
const EST: Record<ValidarPacs['estado'], [TonoValidacion, string, string, string]> = {
  vigente: ['ok', 'shield-check', 'Informe válido', 'Es auténtico, está firmado por el médico radiólogo y se encuentra vigente.'],
  vencido: ['aviso', 'timer-off', 'Informe vencido', 'Es auténtico, pero superó su período de vigencia. Solicite un informe actualizado al centro.'],
  sin_firmar: ['aviso', 'pen-line', 'Informe sin firmar', 'El informe está en redacción o corrección y todavía no es un documento final.'],
  anulado: ['peligro', 'ban', 'Informe anulado', 'Fue anulado por el centro médico y no tiene valor.'],
  reemplazado: ['aviso', 'history', 'Versión reemplazada', 'Es auténtico, pero esta versión del informe fue corregida. Pida al centro la versión vigente.'],
  en_correccion: ['aviso', 'pen-line', 'Informe en corrección', 'Es auténtico, pero el médico lo está corrigiendo. La versión corregida tendrá un QR nuevo.'],
};

/** token: viene de /validar/PA-<token>. */
export default function PaginaValidarPacs({ token: t0 }: { token: string }) {
  const token = t0.trim().toLowerCase(), [pase, setPase] = usePase();
  const [v, setV] = useState<ValidarPacs | null>(null), [err, setErr] = useState<{ msg: string; bloqueado: boolean } | null>(null), [ocupado, setOcupado] = useState(''), [fallo, setFallo] = useState('');
  useEffect(() => {
    if (!pase) setV(null); setErr(null);
    // Con el pase, la misma consulta trae la lista de imágenes
    api<ValidarPacs>(`/api/publico/pacs?token=${encodeURIComponent(token)}${pase ? `&pase=${encodeURIComponent(pase)}` : ''}`, { cache: 'no-store' }).then(setV)
      .catch((x) => setErr({ msg: x instanceof ErrorApi ? x.message : 'No se pudo verificar el informe.', bloqueado: x instanceof ErrorApi && x.status === 429 }));
  }, [token, pase]);
  const ce = v?.centro ?? null, [tono, ico, t, s] = EST[v?.estado ?? 'sin_firmar'] ?? EST.sin_firmar, vale = v?.estado === 'vigente';
  const pdf = async (bajar: boolean) => {
    const w = bajar ? null : window.open('', '_blank');
    if (!bajar && !w) { setFallo('El navegador bloqueó la ventana. Permita las ventanas emergentes para este sitio.'); return; }
    w?.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el informe…</p>');
    setOcupado(bajar ? 'bajar' : 'ver'); setFallo('');
    try { const m = await import('../pdf/publico'); await (bajar ? m.descargarPdfPublico({ token, pase }) : m.verPdfPublico(w!, { token, pase })); }
    catch (x) { setFallo(falloPdf(x, setPase)); } finally { setOcupado(''); }
  };
  const mod = v ? MODALIDAD_PACS[v.modalidad as ModalidadPacs] : undefined;
  return (
    <PaginaValidacion titulo={`Verificación de informe médico · ${ce?.nombre ?? 'Ecognia'}`} centro={ce} sub="Verificación de informes médicos"
      pie={ce?.telefono && <p className="m-0">Para consultas sobre este informe, llama al centro médico: {ce.telefono}</p>}>
      {err ? <ErrorValidacion titulo="No se pudo verificar el informe" mensaje={err.msg} bloqueado={err.bloqueado} ayuda="Si cree que es un error, comuníquese con el centro médico que lo emitió." />
        : !v ? <CargandoValidacion /> : <TarjetaValidacion>
          <EstadoValidacion tono={tono} icono={ico} titulo={t} extra={vale && <AnilloVigencia pct={v.pct_vigencia} dias={v.dias_restantes ?? 0} />}>
            {s}
            {v.vence && <><br />{vale ? 'Vigente hasta el' : 'Venció el'} <b>{v.vence}</b>.</>}
          </EstadoValidacion>
          <IdValidacion numero={v.numero}>
            <EtiquetaValidacion icono={mod?.ico ?? 'scan'}>{mod?.l ?? v.modalidad}</EtiquetaValidacion>
            {v.version > 1 && <EtiquetaValidacion suave>Versión {v.version}</EtiquetaValidacion>}
          </IdValidacion>
          <SeccionValidacion icono="scan-line" titulo="Estudio">
            <DatosValidacion>
              <DatoValidacion et="Tipo de estudio">{v.tipo || '—'}</DatoValidacion>
              {v.region && <DatoValidacion et="Región anatómica">{v.region}</DatoValidacion>}
              <DatoValidacion et="Solicitado">{v.solicitado || '—'}</DatoValidacion>
              <DatoValidacion et="Informado">{v.informado ?? '—'}</DatoValidacion>
            </DatosValidacion>
          </SeccionValidacion>
          <SeccionValidacion icono="user" titulo="Paciente">
            <DatosValidacion>
              <DatoValidacion et="Nombre">{v.paciente.nombre}</DatoValidacion>
              <DatoValidacion et={v.paciente.doc_label} mono>{v.paciente.doc || '—'}</DatoValidacion>
            </DatosValidacion>
          </SeccionValidacion>
          <SeccionValidacion icono="pen-line" titulo="Médico firmante">
            <DatosValidacion>
              <DatoValidacion et="Médico">{v.medico.nombre}</DatoValidacion>
              <DatoValidacion et="Especialidad">{v.medico.especialidad}</DatoValidacion>
              <DatoValidacion et="Exequátur" mono>{v.medico.exequatur}</DatoValidacion>
              <DatoValidacion et="Fecha de la firma">{v.firmado ?? '—'}</DatoValidacion>
            </DatosValidacion>
            <FirmasValidacion firma={v.medico.firma} sello={v.medico.sello} />
          </SeccionValidacion>
          {!!v.adendas?.length && <SeccionValidacion icono="file-pen-line" titulo={v.adendas.length > 1 ? `Adendas (${v.adendas.length})` : 'Adenda'}>
            <DatosValidacion>
              {v.adendas.map((a, i) => <DatoValidacion key={i} et={v.adendas!.length > 1 ? `Adenda ${i + 1}` : 'Firmada'}>{a.firmado} · {a.medico}</DatoValidacion>)}
            </DatosValidacion>
          </SeccionValidacion>}
          {vale && !pase && <PaseDescarga codigo={`PA-${token}`} que={`el informe${v.n_imagenes ? ' y las imágenes' : ''}`} onPase={setPase} />}
          {vale && pase && <SeccionValidacion icono="file-text" titulo="Informe en PDF">
            <div className="flex flex-wrap gap-2 *:max-sm:flex-1 *:max-sm:basis-full">
              <Button size="lg" disabled={!!ocupado} onClick={() => void pdf(false)}><Icono n="eye" /> {ocupado === 'ver' ? 'Preparando…' : 'Ver informe'}</Button>
              <Button size="lg" variant="outline" disabled={!!ocupado} onClick={() => void pdf(true)}><Icono n="download" /> {ocupado === 'bajar' ? 'Preparando…' : 'Descargar PDF'}</Button>
            </div>
          </SeccionValidacion>}
          {fallo && <div className="mx-4 mt-4 sm:mx-6"><Aviso tono="peligro" icono="circle-x">{fallo}</Aviso></div>}
          {vale && pase && <Imagenes token={{ token, pase }} v={v} avisar={setFallo} />}
          <NotaValidacion>Este enlace es personal: no lo comparta. Las imágenes y el PDF solo se entregan mientras el informe esté vigente.</NotaValidacion>
        </TarjetaValidacion>}
    </PaginaValidacion>
  );
}
