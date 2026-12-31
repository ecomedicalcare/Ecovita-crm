import { useNavigate } from 'react-router-dom';
import { MODALIDAD_PACS, type EstudioPacs, type OpcionesPacs } from '@ecovita/shared';
import { BotonEnlace, Boton, BotonIcono, Icono, abrirMenu } from '@/kit';
import * as api from '../api';
import { cancelarEstudio, eliminarEstudios, reabrirEstudio } from '../acciones';
import { TagEstado, cedula, nombrePac, sigla } from '../comun/piezas';
import { Insignia } from '@/components/ecognia/Insignias';
import { CabeceraEstudio } from '../comun/Bloques';
import { ENLACE } from '../comun/clases';
import { cn } from '@/lib/utils';
import * as pdf from '../pdf';
import { abrirEnvio } from '../envio/host';
import { abrirVisorAvanzado } from './visorNube';

/**
 * Encabezado del estudio (decisión 4 de Carlos): modalidad en gris, número, tipo, paciente (abre su Historia de
 * imágenes), etiquetas (estado, urgente e informe con su vigencia) y acciones con una sola principal.
 */
export function Hero({ e, op, historia, cambio }: { e: EstudioPacs; op: OpcionesPacs; historia: () => void; cambio: () => void }) {
  const ir = useNavigate(), m = MODALIDAD_PACS[e.modalidad] ?? MODALIDAD_PACS.OTR, p = op.perm, inf = e.informe, fin = inf?.estado === 'final';
  const cancelado = e.estado === 'cancelado', activo = !['cancelado', 'entregado'].includes(e.estado);
  const dias = fin && inf?.firmado ? Math.floor((new Date(inf.firmado.replace(' ', 'T')).setMonth(new Date(inf.firmado.replace(' ', 'T')).getMonth() + op.vigenciaMeses) - Date.now()) / 864e5) : null;
  const mas = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'history', txt: 'Historia de imágenes del paciente', fn: historia },
    // pacs-d6c: el visor avanzado en la nube (solo si está configurado y el estudio llegó con DICOM)
    e.visor_nube != null && { ico: 'scan-eye', txt: 'Abrir en visor avanzado', fn: () => void abrirVisorAvanzado(e.id) },
    p.crear && { ico: 'file-plus-2', txt: 'Nuevo estudio para este paciente', href: api.rutas.nuevo(e.paciente_id) },
    // qr-2a (V5): el ticket de acceso al portal, con el número del estudio en código de barras
    !cancelado && { ico: 'qr-code', txt: 'Ticket de acceso al portal', fn: () => void import('../../docmed/pdf/recibo').then((m) => m.abrirTicket('pacs', e.id)) },
    !!inf && '-',
    !!inf && { ico: 'file-text', txt: 'Ver PDF', fn: () => pdf.verPdf(e.id) },
    !!inf && { ico: 'printer', txt: 'Imprimir', fn: () => pdf.verPdf(e.id, true) },
    fin && { ico: 'file-down', txt: 'Descargar PDF', fn: () => pdf.descargarPdf(e.id) },
    fin && p.informar && { ico: 'files', txt: 'Descargar los informes del día en un PDF', fn: () => pdf.descargarDia(e.id) },
    fin && p.informar && { ico: 'send', txt: 'Enviar al paciente', fn: () => abrirEnvio(e.id, cambio) },
    (p.eliminar || p.editar) && '-',
    p.eliminar && activo && { ico: 'ban', txt: 'Cancelar estudio', fn: () => void cancelarEstudio(e).then((ok) => ok && cambio()) },
    p.eliminar && { ico: 'trash-2', txt: 'Enviar a la papelera', danger: true, fn: () => void eliminarEstudios([e.id], `${e.numero} · ${nombrePac(e.paciente)}`).then((ok) => ok && ir(api.rutas.lista)) },
  ]);
  const vig = inf && (fin
    ? <Insignia tono={dias !== null && dias < 0 ? 'peligro' : dias !== null && dias <= 30 ? 'aviso' : 'ok'} icono="file-check-2">
      {dias === null ? 'Informe firmado' : dias < 0 ? 'Informe vencido' : `Firmado · vigente ${dias} días`}{inf.version > 1 ? ` · v${inf.version}` : ''}</Insignia>
    : <Insignia tono="aviso" icono={inf.estado === 'corregido' ? 'pencil' : 'file-pen-line'}>{inf.estado === 'corregido' ? 'Informe en corrección' : 'Informe en borrador'}</Insignia>);
  return (
    <CabeceraEstudio icono={m.ico} sigla={sigla(e.modalidad)} numero={e.numero} titulo={e.tipo}
      datos={<>
        <button type="button" className={cn(ENLACE, 'font-semibold text-foreground [&>svg]:size-4 [&>svg]:text-muted-foreground')} onClick={historia} title="Ver la historia de imágenes del paciente">
          <Icono n="user-round" />{nombrePac(e.paciente)}<Icono n="history" /></button>
        <span>{cedula(e.paciente.cedula) || e.paciente.pasaporte || 'Sin documento'}</span>
        <span>{e.paciente.edad != null ? `${e.paciente.edad} años` : 'Edad —'} · {e.paciente.sexo === 'F' ? 'Femenino' : e.paciente.sexo === 'M' ? 'Masculino' : '—'}</span>
      </>}
      etiquetas={<><TagEstado e={e.estado} />{e.urgente && <Insignia tono="peligro" icono="siren">Urgente</Insignia>}{e.critico && !e.critico.avisado && <Insignia tono="peligro" icono="triangle-alert">Crítico sin avisar</Insignia>}{vig}</>}
      acciones={<>
        {p.editar && cancelado
          ? <Boton variante="primary" icono="lock-open" onClick={() => void reabrirEstudio(e.id).then((ok) => ok && cambio())}>Reabrir estudio</Boton>
          : p.informar && (activo || (inf && e.estado === 'entregado')) && <BotonEnlace variante="primary" icono={inf ? (fin ? 'file-text' : 'pencil') : 'signature'}
            href={api.rutas.informe(e.id)}>{inf ? (fin ? 'Ver informe' : 'Continuar informe') : 'Crear informe'}</BotonEnlace>}
        {!!e.visor_nube && <Boton variante="ghost" icono="scan-eye" onClick={() => void abrirVisorAvanzado(e.id)}>Visor avanzado</Boton>}
        {inf && <Boton variante="ghost" icono="file-text" onClick={() => pdf.verPdf(e.id)}>Ver PDF</Boton>}
        {fin && p.informar && <Boton variante="ghost" icono="send" onClick={() => abrirEnvio(e.id, cambio)}>Enviar informe</Boton>}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => mas(ev.currentTarget)} />
      </>} />
  );
}
