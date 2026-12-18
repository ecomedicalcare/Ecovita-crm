import type { ReactNode } from 'react';
import { Bandera } from '@/kit';
import {
  AnilloVigencia, DatoValidacion, DatosValidacion, EstadoValidacion, EtiquetaValidacion, FirmasValidacion, IdValidacion,
  NotaValidacion, SeccionValidacion, TarjetaValidacion, type TonoValidacion,
} from '@/components/ecognia/Validacion';
import { Aviso } from '@/components/ecognia/Bloques';
import { urlArchivo } from '@/lib/archivos';
import { dmy, dmyHm } from '../util';
import type { ValCert } from './tipos';

/** Estado, número, paciente (parcial), emisión, firma y sello, signos y nota de privacidad del certificado. */
const EST: Record<ValCert['estado'], [TonoValidacion, string, string, string]> = {
  activo: ['ok', 'shield-check', 'Certificado válido', 'Es auténtico y se encuentra vigente.'],
  vencido: ['aviso', 'timer-off', 'Certificado vencido', 'Es auténtico, pero superó su período de vigencia.'],
  anulado: ['peligro', 'ban', 'Certificado anulado', 'Fue anulado por el centro médico y no tiene valor legal.'],
};

/** children: lo que va antes de la nota (el «¿Es usted el paciente?» de qr-1). */
export function Tarjeta({ c, children }: { c: ValCert; children?: ReactNode }) {
  const [tono, ico, t, s] = EST[c.estado] ?? EST.anulado, activo = c.estado === 'activo', idi = c.idioma_info;
  return (
    <TarjetaValidacion>
      <EstadoValidacion tono={tono} icono={ico} titulo={t}
        extra={activo && c.dias_vigencia && c.dias_restantes != null ? <AnilloVigencia pct={c.pct} dias={c.dias_restantes} /> : null}>
        {s}
        {activo && c.dias_vigencia && c.fecha_vencimiento ? <><br />Vigente por <b>{c.dias_restantes} de {c.dias_vigencia} días</b>, hasta el <b>{dmy(c.fecha_vencimiento)}</b>.</>
          : c.estado === 'vencido' && c.fecha_vencimiento ? <><br />Fue válido por {c.dias_vigencia} días y venció el <b>{dmy(c.fecha_vencimiento)}</b>.</>
          : c.estado === 'anulado' && c.fecha_anulacion ? <><br />Anulado el <b>{dmyHm(c.fecha_anulacion)}</b>.</> : null}
      </EstadoValidacion>
      <IdValidacion numero={c.numero}>
        <EtiquetaValidacion icono="file-text">{c.tipo}</EtiquetaValidacion>
        <EtiquetaValidacion suave><Bandera pais={idi.bandera} tamano="sm" /> {idi.nombre}</EtiquetaValidacion>
      </IdValidacion>
      {c.estado === 'anulado' && c.motivo_anulacion && <div className="mx-4 mt-4 sm:mx-6"><Aviso tono="peligro" titulo="Motivo de la anulación">{c.motivo_anulacion}</Aviso></div>}
      <SeccionValidacion icono="user" titulo="Paciente">
        <DatosValidacion>
          <DatoValidacion et="Nombre">{c.paciente.nombre}</DatoValidacion>
          <DatoValidacion et={c.paciente.doc_label} mono>{c.paciente.doc || '—'}</DatoValidacion>
        </DatosValidacion>
      </SeccionValidacion>
      <SeccionValidacion icono="stethoscope" titulo="Emisión">
        <DatosValidacion>
          <DatoValidacion et="Médico emisor" ancho>{c.medico.nombre}</DatoValidacion>
          {activo && <><DatoValidacion et="Especialidad">{c.medico.especialidad}</DatoValidacion><DatoValidacion et="Exequátur" mono>{c.medico.exequatur}</DatoValidacion>
            {c.medico.cmd && <DatoValidacion et="CMD" mono>{c.medico.cmd}</DatoValidacion>}</>}
          <DatoValidacion et={`Fecha de emisión${c.estado === 'anulado' ? ' original' : ''}`}>{activo ? dmyHm(c.fecha_emision) : dmy(c.fecha_emision)}</DatoValidacion>
          {!activo && c.fecha_vencimiento && <DatoValidacion et="Fecha de vencimiento">{dmy(c.fecha_vencimiento)}</DatoValidacion>}
          {activo && c.fecha_inicio && <DatoValidacion et="Período">{dmy(c.fecha_inicio)} al {c.fecha_fin ? dmy(c.fecha_fin) : '…'}</DatoValidacion>}
        </DatosValidacion>
        <FirmasValidacion firma={urlArchivo(c.medico.firma)} sello={urlArchivo(c.medico.sello)} selloRedondo={c.medico.sello_redondo} />
      </SeccionValidacion>
      {children}
      <NotaValidacion>
        {activo ? <>Por privacidad, algunos datos se muestran de forma parcial. Compárelos con el documento que tiene en mano; para una verificación completa, comuníquese con <strong>{c.centro.nombre}</strong>.</>
          : c.estado === 'vencido' ? <>Este certificado fue emitido por <strong>{c.centro.nombre}</strong> pero <strong>ya no está vigente</strong>. Para fines oficiales, solicite uno actualizado.</>
          : <>Este certificado <strong>no tiene validez</strong>. Si se lo presentaron como vigente, comuníquese con <strong>{c.centro.nombre}</strong>.</>}
      </NotaValidacion>
    </TarjetaValidacion>
  );
}
