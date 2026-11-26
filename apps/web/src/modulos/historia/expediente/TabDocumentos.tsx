import type { ExpedienteHc } from '@ecovita/shared';
import { Link } from 'react-router-dom';
import { BotonIcono, Icono, fecha, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { abrirPdf } from '../../docmed/api';
import { verCert } from '../../certificados/pdf/archivo';
import { verPdf as verDl } from '../../medicolegal/pdf/archivo';
import { enCrm } from '../api';
import { CabezaPane, fechaLarga, hora } from '../util';
import '@/kit/estilos/modulos/historia.css';

/**
 * Documentos del paciente (paso 6 del plan de Documentos médicos): acciones rápidas arriba (receta, receta con la medicación
 * activa, orden de estudio / laboratorio, referimiento, certificado, consentimiento, cita), cada una con su permiso, y una
 * sección por tipo: recetas e indicaciones, órdenes y referimientos, certificados, médico-legales, citas, PACS, evaluaciones
 * y notas. Lo que ya está en Ecognia se abre aquí; PACS, evaluaciones y notas, en el CRM hasta que se migren.
 */
type Fila = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v));
const est = (v: unknown) => (v ? <span className="ck-tag">{s(v).charAt(0).toUpperCase() + s(v).slice(1).replace('_', ' ')}</span> : null);
const L = (href: string, ico: string, t: string) => <a className="ck-iconbtn" href={href} target="_blank" rel="noopener" title={t} aria-label={t}><Icono n={ico} /></a>;
const R = (to: string, ico: string, t: string) => <Link className="ck-iconbtn" to={to} title={t} aria-label={t}><Icono n={ico} /></Link>;
const err = (e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo abrir el documento.');

function Grupo({ ico, t, filas, fila }: { ico: string; t: string; filas: Fila[]; fila: (x: Fila) => React.ReactNode }) {
  return (
    <section className="hc-box hc-docg">
      <h4><Icono n={ico} /> {t} <span className="hc-count">{filas.length}</span></h4>
      {filas.length ? <ul className="hc-docl">{filas.map((x) => <li key={s(x.id)}>{fila(x)}</li>)}</ul> : <p className="hc-box__vacio">Ninguno.</p>}
    </section>
  );
}

interface Props { d: ExpedienteHc; perm: { indicar: boolean; agenda: boolean; agendar: boolean }; verConsulta: (id: number) => void }
export function TabDocumentos({ d, perm, verConsulta }: Props) {
  const { puede } = useAuth();
  const x = d.documentos, pid = d.paciente.id;
  const cert = { ver: puede('puede_ver_certificados'), crear: puede('puede_crear_certificados') };
  const dl = { ver: puede('puede_ver_documentos_legales'), crear: puede('puede_crear_documentos_legales') };
  const activos = d.tratamientos.filter((t) => t.activo).length;
  const ico = (k: string, i: string, sim?: string) => <span className="hc-docl__ico" style={{ ['--k' as string]: k }}>{sim ? <b className="hc-docl__sim">{sim}</b> : <Icono n={i} />}</span>;
  const acciones: [boolean, string, string, string][] = [
    [perm.indicar, enCrm.receta(pid), 'pill', 'Receta'],
    [perm.indicar && activos > 0, enCrm.receta(pid, { hc: d.hc.id }), 'repeat', `Receta con la medicación activa (${activos})`],
    [perm.indicar, `/ordenes?nueva=1&pid=${pid}&pestana=estudios`, 'scan-line', 'Orden de estudio'],
    [perm.indicar, `/ordenes?nueva=1&pid=${pid}&pestana=laboratorio`, 'flask-conical', 'Laboratorio'],
    [perm.indicar, `/ordenes?nueva=1&pid=${pid}&pestana=referimientos`, 'stethoscope', 'Referimiento'],
    [cert.crear, enCrm.certificadoNuevo(pid), 'award', 'Certificado'],
    [dl.crear, `/medico-legales?nuevo=1&patient_id=${pid}`, 'file-signature', 'Consentimiento'],
    [perm.agendar, enCrm.agendar(pid), 'calendar-plus', 'Cita'],
  ];
  const fila = (r: Fila, color: string, icono: string, titulo: React.ReactNode, sub: string, acts: React.ReactNode, sim?: string) => (
    <>{ico(color, icono, sim)}<div><b>{titulo}</b><small>{sub}</small></div>{est(r.estado)}<span className="ck-acts">{acts}</span></>
  );
  const indic = (r: Fila) => fila(r, s(r.color) || 'var(--ck-acc)', s(r.ico) || 'file', <>{s(r.tipo_l) || 'Indicación'} <span className="ck-code">{s(r.numero)}</span></>,
    `${fecha(s(r.fecha))}${r.diagnostico ? ` · Dx: ${s(r.diagnostico)}` : ''}`,
    <><BotonIcono icono="file-text" etiqueta="PDF" onClick={() => void abrirPdf([Number(r.id)])} />{R(enCrm.indicacion(Number(r.id)), 'external-link', 'Abrir en Recetas y Órdenes')}</>, s(r.simbolo));
  return (
    <>
      <CabezaPane ico="folder-open" titulo="Documentos del paciente" sub="Lo que se ha generado para este paciente en los demás módulos, y los atajos para crear uno nuevo." />
      {acciones.some(([ok]) => ok) && (
        <nav className="hc-docacc" aria-label="Crear un documento">
          {acciones.filter(([ok]) => ok).map(([, to, i, t]) => <Link key={t} className="ck-btn ck-btn--soft ck-btn--sm" to={to}><Icono n={i} /> {t}</Link>)}
        </nav>)}
      <div className="hc-docs">
        <Grupo ico="pill" t="Recetas e indicaciones" filas={x.indicaciones ?? []} fila={indic} />
        <Grupo ico="clipboard-list" t="Órdenes y referimientos" filas={x.ordenes ?? []} fila={indic} />
        {cert.ver && <Grupo ico="award" t="Certificados médicos" filas={x.certificados ?? []}
          fila={(r) => fila(r, '#0d9488', 'award', <>{s(r.tipo) || 'Certificado'} <span className="ck-code">{s(r.numero)}</span></>, fecha(s(r.fecha)),
            <><BotonIcono icono="file-text" etiqueta="PDF" onClick={() => void verCert([Number(r.id)]).catch(err)} />{R(enCrm.certificado(Number(r.id)), 'external-link', 'Abrir el certificado')}</>)} />}
        {dl.ver && <Grupo ico="file-signature" t="Documentos médico-legales" filas={x.legales ?? []}
          fila={(r) => fila(r, '#7c3aed', 'file-signature', <>{s(r.tipo)} <span className="ck-code">{s(r.numero)}</span></>,
            `${r.fecha ? fecha(s(r.fecha)) : 'Sin firmar'}${r.procedimiento ? ` · ${s(r.procedimiento)}` : ''}`,
            <>{r.estado !== 'pendiente' && <BotonIcono icono="file-text" etiqueta="PDF" onClick={() => void verDl(Number(r.id)).catch(err)} />}{R(`/medico-legales/${s(r.id)}`, 'external-link', 'Abrir el documento')}</>)} />}
        <Grupo ico="calendar-heart" t="Citas en la agenda" filas={x.citas ?? []}
          fila={(r) => fila(r, '#0073e6', 'calendar', `${fechaLarga(s(r.fecha))} · ${hora(s(r.fecha))}`, `${s(r.estudio) || 'Cita'}${r.medico ? ` · ${s(r.medico)}` : ''}${r.consulta_id ? ' · con consulta' : ''}`,
            <>{r.consulta_id ? <BotonIcono icono="stethoscope" etiqueta="Ver consulta" onClick={() => verConsulta(Number(r.consulta_id))} /> : null}{perm.agenda && R(enCrm.cita(Number(r.id)), 'external-link', 'Abrir en la Agenda')}</>)} />
        {(x.estudios ?? []).length > 0 && <Grupo ico="scan-line" t="Estudios de imágenes (PACS)" filas={x.estudios!}
          fila={(r) => fila(r, '#4f46e5', 'scan-line', <>{s(r.tipo) || s(r.modalidad) || 'Estudio'} <span className="ck-code">{s(r.numero)}</span></>, fecha(s(r.fecha)),
            L(enCrm.estudio(Number(r.id)), 'external-link', 'Abrir en PACS'))} />}
        {(x.evaluaciones ?? []).length > 0 && <Grupo ico="hard-hat" t="Evaluaciones médicas (salud ocupacional)" filas={x.evaluaciones!}
          fila={(r) => fila(r, '#ea580c', 'hard-hat', <span className="ck-code">{s(r.numero) || `#${s(r.id)}`}</span>, fecha(s(r.fecha)), L(enCrm.evaluacionPdf(Number(r.id)), 'file-text', 'PDF'))} />}
        {(x.notas ?? []).length > 0 && <Grupo ico="notebook-pen" t="Notas de evolución" filas={x.notas!}
          fila={(r) => fila(r, '#0891b2', 'notebook-pen', <span className="ck-code">{s(r.numero) || `#${s(r.id)}`}</span>, fecha(s(r.fecha)), L(`/notas-evolucion/${s(r.id)}`, 'eye', 'Ver'))} />}
      </div>
    </>
  );
}
