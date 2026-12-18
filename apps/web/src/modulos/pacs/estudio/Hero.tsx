import { useNavigate } from 'react-router-dom';
import { MODALIDAD_PACS, type EstudioPacs, type OpcionesPacs } from '@ecovita/shared';
import { BotonEnlace, Boton, BotonIcono, Icono, abrirMenu } from '@/kit';
import * as api from '../api';
import { cancelarEstudio, eliminarEstudios, reabrirEstudio } from '../acciones';
import { TagEstado, cedula, nombrePac, sigla } from '../comun/piezas';
import * as pdf from '../pdf';
import { abrirEnvio } from '../envio/host';

/**
 * Encabezado del estudio (px-hero): modalidad, número, tipo, paciente (abre su Historia de imágenes), etiquetas
 * (estado, urgente, informe y su vigencia) y acciones, entre ellas «Enviar al paciente».
 */
export function Hero({ e, op, historia, cambio }: { e: EstudioPacs; op: OpcionesPacs; historia: () => void; cambio: () => void }) {
  const ir = useNavigate(), m = MODALIDAD_PACS[e.modalidad] ?? MODALIDAD_PACS.OTR, p = op.perm, inf = e.informe, fin = inf?.estado === 'final';
  const cancelado = e.estado === 'cancelado', activo = !['cancelado', 'entregado'].includes(e.estado);
  const dias = fin && inf?.firmado ? Math.floor((new Date(inf.firmado.replace(' ', 'T')).setMonth(new Date(inf.firmado.replace(' ', 'T')).getMonth() + op.vigenciaMeses) - Date.now()) / 864e5) : null;
  const mas = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'history', txt: 'Historia de imágenes del paciente', fn: historia },
    p.crear && { ico: 'file-plus-2', txt: 'Nuevo estudio para este paciente', href: api.rutas.nuevo(e.paciente_id) },
    // qr-2a (V5): el ticket de acceso al portal, con el número del estudio en código de barras
    !cancelado && { ico: 'qr-code', txt: 'Ticket de acceso al portal', fn: () => void import('../../docmed/pdf/recibo').then((m) => m.abrirTicket('pacs', e.id)) },
    !!inf && '-',
    !!inf && { ico: 'file-text', txt: 'Ver PDF', fn: () => pdf.verPdf(e.id) },
    !!inf && { ico: 'printer', txt: 'Imprimir', fn: () => pdf.verPdf(e.id, true) },
    fin && { ico: 'file-down', txt: 'Descargar PDF', fn: () => pdf.descargarPdf(e.id) },
    fin && p.informar && { ico: 'send', txt: 'Enviar al paciente', fn: () => abrirEnvio(e.id, cambio) },
    (p.eliminar || p.editar) && '-',
    p.eliminar && activo && { ico: 'ban', txt: 'Cancelar estudio', fn: () => void cancelarEstudio(e).then((ok) => ok && cambio()) },
    p.eliminar && { ico: 'trash-2', txt: 'Eliminar (papelera)', danger: true, fn: () => void eliminarEstudios([e.id], `${e.numero} · ${nombrePac(e.paciente)}`).then((ok) => ok && ir(api.rutas.lista)) },
  ]);
  return (
    <section className="ck-card px-hero" style={{ ['--k' as string]: m.color }}>
      <span className="px-hero__tile"><Icono n={m.ico} /><b>{sigla(e.modalidad)}</b></span>
      <div className="px-hero__t">
        <span className="ck-code">{e.numero}</span>
        <h1 className="px-hero__name">{e.tipo}</h1>
        <div className="px-hero__pac"><Icono n="user-round" />
          <button type="button" className="px-hero__pacbtn" onClick={historia} title="Ver la historia de imágenes del paciente"><b>{nombrePac(e.paciente)}</b><Icono n="history" /></button>
          <span>{cedula(e.paciente.cedula) || e.paciente.pasaporte || 'Sin documento'}</span>
          <span>{e.paciente.edad != null ? `${e.paciente.edad} años` : 'Edad —'} · {e.paciente.sexo === 'F' ? 'Femenino' : e.paciente.sexo === 'M' ? 'Masculino' : '—'}</span></div>
        <div className="px-hero__chips">
          <TagEstado e={e.estado} />
          {e.urgente && <span className="ck-tag ck-tag--danger"><Icono n="siren" /> Urgente</span>}
          {inf && (fin ? <span className="ck-tag ck-tag--ok"><Icono n="file-check-2" /> Informe firmado{inf.version > 1 ? ` · v${inf.version}` : ''}</span>
            : inf.estado === 'corregido' ? <span className="ck-tag ck-tag--warn"><Icono n="pencil" /> Informe en corrección</span>
            : <span className="ck-tag ck-tag--warn"><Icono n="file-pen-line" /> Informe en borrador</span>)}
          {dias !== null && <span className={`ck-tag ck-tag--${dias < 0 ? 'danger' : dias <= 30 ? 'warn' : 'info'}`}><Icono n="alarm-clock" /> {dias < 0 ? 'Informe vencido' : `Vigente ${dias} días`}</span>}
        </div>
      </div>
      <div className="px-hero__acts">
        {p.informar && (activo || (inf && e.estado === 'entregado')) && <BotonEnlace variante="primary" icono={inf ? (fin ? 'file-text' : 'pencil') : 'signature'}
          href={api.rutas.informe(e.id)}>{inf ? (fin ? 'Ver informe' : 'Continuar informe') : 'Crear informe'}</BotonEnlace>}
        {inf && <Boton variante="ghost" icono="file-text" onClick={() => pdf.verPdf(e.id)}>PDF</Boton>}
        {fin && p.informar && <Boton variante="ghost" icono="send" onClick={() => abrirEnvio(e.id, cambio)}>Enviar</Boton>}
        {p.editar && cancelado && <Boton variante="primary" icono="lock-open" onClick={() => void reabrirEstudio(e.id).then((ok) => ok && cambio())}>Reabrir estudio</Boton>}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => mas(ev.currentTarget)} />
      </div>
    </section>
  );
}
