import { pdf as pdfNota } from '../../notas/api';
import type { DatosFicha } from '@ecovita/shared';
import { Icono } from '@/kit';
import { edad } from '../form/util';
import { verPdf } from '../../medicolegal/pdf/archivo';
import { Act, Badge, Btn, Cabecera, Item, VacioPv, fechaPv, fechaLocal } from './piezas';
import '@/kit/estilos/modulos/pacientes-ficha.css';

/**
 * Pestañas de listas (pac_render_tab_citas, _evals, _notas, _estudios, _indicaciones, _docs): cada una con su cabecera,
 * su botón para crear (con permiso), las filas con su estado y las acciones que abren el documento en su módulo.
 * Eliminar una evaluación o un documento se hace en su módulo mientras esos módulos sigan en el CRM.
 */
type P = { d: DatosFicha; id: number };

export function Citas({ d, id }: P) {
  const cta = <Btn to={`agenda.php?paciente_id=${id}`} ico="plus" txt="Agendar cita" v="primary" />;
  return (
    <>
      <Cabecera ico="calendar" titulo="Historial de citas" cta={cta} />
      {!d.citas.length ? <VacioPv ico="calendar" txt="No hay citas registradas para este paciente." cta={cta} /> : (
        <div className="pv-list">
          {d.citas.map((c, i) => {
            const futura = fechaLocal(c.fecha).getTime() > Date.now();
            return <Item key={c.id} i={i} ico={futura ? 'calendar-clock' : 'calendar-check'} t={c.estudio ?? 'Cita médica'} tono={futura ? 'info' : ''}
              s={<>{fechaPv(c.fecha, true)}{c.notas ? ` · ${c.notas.length > 90 ? `${c.notas.slice(0, 89)}…` : c.notas}` : ''}</>} badge={<Badge estado={c.estado} />} />;
          })}
        </div>
      )}
    </>
  );
}

export function Evaluaciones({ d, id, crear }: P & { crear: boolean }) {
  const cta = crear ? <Btn to={`evaluacion-medica.php?paciente_id=${id}`} ico="plus" txt="Nueva evaluación" v="primary" /> : undefined;
  return (
    <>
      <Cabecera ico="stethoscope" titulo="Evaluaciones médicas" cta={cta} />
      {!d.evals.length ? <VacioPv ico="stethoscope" txt="Sin evaluaciones médicas registradas." cta={cta} /> : (
        <div className="pv-list">
          {d.evals.map((e, i) => (
            <Item key={e.id} i={i} ico="stethoscope" t={e.codigo} s={`${fechaPv(e.fecha, true)}${e.medico ? ` · ${e.medico}` : ''}`} badge={<Badge estado={e.estado} />}
              acts={<><Act to={`evaluacion-medica-pdf.php?id=${e.id}`} ico="eye" t="Ver PDF" /><Act to={`evaluacion-medica.php?modo=editar&id=${e.id}`} ico="pencil" t="Editar" /></>} />
          ))}
        </div>
      )}
    </>
  );
}

export function Notas({ d, crear }: P & { crear: boolean }) {
  const notas = d.notas ?? [];
  const cta = crear ? <Btn to={`/notas-evolucion?nueva_paciente=${d.paciente.id}`} ico="plus" txt="Nueva nota" v="primary" /> : undefined;
  return (
    <>
      <Cabecera ico="file-pen-line" titulo="Notas de evolución" cta={<>{cta}<Btn to={`/notas-evolucion?q=${encodeURIComponent(`${d.paciente.nombre} ${d.paciente.apellido ?? ''}`.trim())}`} ico="files" txt="Ver todas" /></>} />
      {!notas.length ? <VacioPv ico="file-pen-line" txt="Sin notas de evolución registradas." cta={cta} /> : (
        <div className="pv-list">
          {notas.map((n, i) => (
            <Item key={n.id} i={i} ico="file-pen-line" t={n.codigo} s={`Evaluación ${n.evalCodigo ?? ''} · ${fechaPv(n.fecha)}`}
              badge={<Badge estado={n.estado} texto={n.estado === 'finalizado' ? 'Finalizada' : undefined} />}
              acts={<><Act to={`/notas-evolucion/${n.id}`} ico="eye" t="Ver" />{n.estado !== 'borrador' && <Act ico="file-text" t="PDF" onClick={() => pdfNota(n.id)} />}</>} />
          ))}
        </div>
      )}
    </>
  );
}

export function Estudios({ d, id, crear }: P & { crear: boolean }) {
  const cta = crear ? <Btn to={`pacs.php?modo=nuevo&paciente_id=${id}`} ico="plus" txt="Nuevo estudio" v="primary" /> : undefined;
  return (
    <>
      <Cabecera ico="microscope" titulo="Estudios · PACS Imágenes" cta={cta} />
      {!d.estudios.length ? <VacioPv ico="microscope" txt="Sin estudios radiológicos registrados." cta={cta} /> : (
        <div className="pv-list">
          {d.estudios.map((e, i) => (
            <Item key={e.id} i={i} ico="microscope" t={<>{e.numero}{e.urgente && <> <span className="pv-chip pv-chip--danger"><Icono n="siren" /> Urgente</span></>}</>}
              s={[e.tipo, e.modalidad, e.solicitud ? fechaPv(e.solicitud) : '—', e.interpreta].filter(Boolean).join(' · ')} badge={<Badge estado={e.estado} />}
              acts={<><Act to={`pacs.php?modo=ver&id=${e.id}`} ico="eye" t="Ver" />{e.informeFinal && <Act to={`pacs-pdf.php?estudio_id=${e.id}`} ico="file-text" t="PDF" />}</>} />
          ))}
        </div>
      )}
    </>
  );
}

export function Indicaciones({ d, id, crear }: P & { crear: boolean }) {
  const p = d.paciente;
  const inds = d.inds ?? [];
  const q = new URLSearchParams({ nueva: '1', pid: String(id), pnombre: `${p.apellido}, ${p.nombre}`, pedad: String(edad(p.fechaNacimiento ?? '')?.y ?? 0), pcedula: p.cedula ?? p.pasaporte ?? '' });
  const cta = crear ? <Btn to={`indicaciones.php?${q}`} ico="plus" txt="Nueva indicación" v="primary" /> : undefined;
  return (
    <>
      <Cabecera ico="notebook-pen" titulo="Indicaciones médicas" cta={cta} />
      {!inds.length ? <VacioPv ico="notebook-pen" txt="Sin indicaciones médicas registradas." cta={cta} /> : (
        <div className="pv-list">
          {inds.map((x, i) => (
            <Item key={x.id} i={i} ico="notebook-pen" t={x.numero} badge={<Badge estado={x.estado} />}
              s={<>{fechaPv(x.emision)}{x.medico ? ` · ${x.medico}` : ''}{x.impresa > 0 && <> · <Icono n="printer" /> {x.impresa}x</>}</>}
              acts={<><Act to={`indicaciones-pdf.php?id=${x.id}`} ico="file-text" t="Ver PDF" /><Act to={`indicaciones.php?modo=ver&id=${x.id}`} ico="eye" t="Detalle" /></>} />
          ))}
        </div>
      )}
    </>
  );
}

export function Documentos({ d, id, crear }: P & { crear: boolean }) {
  const docs = d.docs ?? [];
  const cta = crear ? <Btn to={`/medico-legales?nuevo=1&patient_id=${id}`} ico="plus" txt="Nuevo documento" v="primary" /> : undefined;
  return (
    <>
      <Cabecera ico="file-signature" titulo="Documentos médico-legales" cta={<>{cta}<Btn to="/medico-legales" ico="files" txt="Ver todos" /></>} />
      {!docs.length ? <VacioPv ico="file-signature" txt="Sin documentos legales registrados." cta={cta} /> : (
        <div className="pv-list">
          {docs.map((x, i) => (
            <Item key={x.id} i={i} ico="file-signature" t={x.tipo ?? 'Documento'} s={`${fechaPv(x.fecha, true)}${x.medico ? ` · ${x.medico}` : ''}`} badge={<Badge estado={x.estado} />}
              acts={<><Act to={`/medico-legales/${x.id}`} ico="eye" t="Ver" />{x.estado !== 'pendiente' && <Act ico="file-text" t="PDF" onClick={() => void verPdf(x.id).catch(() => undefined)} />}</>} />
          ))}
        </div>
      )}
    </>
  );
}
