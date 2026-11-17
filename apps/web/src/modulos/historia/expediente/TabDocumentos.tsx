import type { ExpedienteHc } from '@ecovita/shared';
import { BotonIcono, Icono, fecha } from '@/kit';
import { Link } from 'react-router-dom';
import { abrirPdf } from '../../docmed/api';
import { enCrm } from '../api';
import { CabezaPane, fechaLarga, hora } from '../util';

/**
 * Documentos del paciente en los demás módulos: indicaciones y recetas, citas (con su consulta), certificados, estudios
 * de imágenes, evaluaciones médicas y notas de evolución. Mientras esos módulos sigan en el CRM, se abren allá.
 */
type Fila = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v));
const est = (v: unknown) => (v ? <span className="ck-tag">{s(v).charAt(0).toUpperCase() + s(v).slice(1).replace('_', ' ')}</span> : null);
const L = (href: string, ico: string, t: string) => <a className="ck-iconbtn" href={href} target="_blank" rel="noopener" title={t} aria-label={t}><Icono n={ico} /></a>;

function Grupo({ ico, t, filas, fila, cta }: { ico: string; t: string; filas: Fila[]; fila: (x: Fila) => React.ReactNode; cta?: React.ReactNode }) {
  return (
    <section className="hc-box hc-docg">
      <h4><Icono n={ico} /> {t} <span className="hc-count">{filas.length}</span>{cta && <span className="hc-docg__cta">{cta}</span>}</h4>
      {filas.length ? <ul className="hc-docl">{filas.map((x) => <li key={s(x.id)}>{fila(x)}</li>)}</ul> : <p className="hc-box__vacio">Ninguno.</p>}
    </section>
  );
}

interface Props { d: ExpedienteHc; perm: { indicar: boolean; agenda: boolean; agendar: boolean }; verConsulta: (id: number) => void }
export function TabDocumentos({ d, perm, verConsulta }: Props) {
  const x = d.documentos, pid = d.paciente.id;
  const ico = (k: string, i: string) => <span className="hc-docl__ico" style={{ ['--k' as string]: k }}><Icono n={i} /></span>;
  return (
    <>
      <CabezaPane ico="folder-open" titulo="Documentos del paciente" sub="Lo que se ha generado para este paciente en los demás módulos del CRM." />
      <div className="hc-docs">
        <Grupo ico="clipboard-list" t="Indicaciones y recetas" filas={x.indicaciones ?? []}
          cta={perm.indicar && <><Link className="hc-a" to={enCrm.receta(pid)}><Icono n="plus" /> Receta</Link> <Link className="hc-a" to={enCrm.orden(pid)}><Icono n="plus" /> Orden</Link></>}
          fila={(r) => <>{ico('var(--ck-acc)', s(r.ico) || 'file')}<div><b>{s(r.tipo_l) || 'Indicación'} <span className="ck-code">{s(r.numero)}</span></b><small>{fecha(s(r.fecha))}{r.diagnostico ? ` · Dx: ${s(r.diagnostico)}` : ''}</small></div>{est(r.estado)}
            <span className="ck-acts"><BotonIcono icono="file-text" etiqueta="PDF" onClick={() => void abrirPdf([Number(r.id)])} /><Link className="ck-iconbtn" to={enCrm.indicacion(Number(r.id))} title="Abrir en Recetas y Órdenes" aria-label="Abrir en Recetas y Órdenes"><Icono n="external-link" /></Link></span></>} />
        <Grupo ico="calendar-heart" t="Citas en la agenda" filas={x.citas ?? []}
          cta={perm.agendar && <a className="hc-a" href={enCrm.agendar(pid)} target="_blank" rel="noopener"><Icono n="plus" /> Agendar</a>}
          fila={(r) => <>{ico('#0073e6', 'calendar')}<div><b>{fechaLarga(s(r.fecha))} · {hora(s(r.fecha))}</b><small>{s(r.estudio) || 'Cita'}{r.medico ? ` · ${s(r.medico)}` : ''}{r.consulta_id ? ' · con consulta' : ''}</small></div>{est(r.estado)}
            <span className="ck-acts">{r.consulta_id ? <BotonIcono icono="stethoscope" etiqueta="Ver consulta" onClick={() => verConsulta(Number(r.consulta_id))} /> : null}{perm.agenda && L(enCrm.cita(Number(r.id)), 'external-link', 'Abrir en la Agenda')}</span></>} />
        <Grupo ico="award" t="Certificados médicos" filas={x.certificados ?? []}
          cta={<a className="hc-a" href={enCrm.certificadoNuevo(pid)} target="_blank" rel="noopener"><Icono n="plus" /> Nuevo</a>}
          fila={(r) => <>{ico('#0d9488', 'award')}<div><b>{s(r.tipo) || 'Certificado'} <span className="ck-code">{s(r.numero)}</span></b><small>{fecha(s(r.fecha))}</small></div>{est(r.estado)}
            <span className="ck-acts">{L(enCrm.certificadoPdf(Number(r.id)), 'file-text', 'PDF')}{L(enCrm.certificado(Number(r.id)), 'external-link', 'Abrir')}</span></>} />
        {(x.estudios ?? []).length > 0 && <Grupo ico="scan-line" t="Estudios de imágenes (PACS)" filas={x.estudios!}
          fila={(r) => <>{ico('#4f46e5', 'scan-line')}<div><b>{s(r.tipo) || s(r.modalidad) || 'Estudio'} <span className="ck-code">{s(r.numero)}</span></b><small>{fecha(s(r.fecha))}</small></div>{est(r.estado)}
            <span className="ck-acts">{L(enCrm.estudio(Number(r.id)), 'external-link', 'Abrir en PACS')}</span></>} />}
        {(x.evaluaciones ?? []).length > 0 && <Grupo ico="hard-hat" t="Evaluaciones médicas (salud ocupacional)" filas={x.evaluaciones!}
          fila={(r) => <>{ico('#ea580c', 'hard-hat')}<div><b><span className="ck-code">{s(r.numero) || `#${s(r.id)}`}</span></b><small>{fecha(s(r.fecha))}</small></div>{est(r.estado)}
            <span className="ck-acts">{L(enCrm.evaluacionPdf(Number(r.id)), 'file-text', 'PDF')}</span></>} />}
        {(x.notas ?? []).length > 0 && <Grupo ico="notebook-pen" t="Notas de evolución" filas={x.notas!}
          fila={(r) => <>{ico('#7c3aed', 'notebook-pen')}<div><b><span className="ck-code">{s(r.numero) || `#${s(r.id)}`}</span></b><small>{fecha(s(r.fecha))}</small></div>{est(r.estado)}
            <span className="ck-acts">{L(enCrm.notaPdf(Number(r.id)), 'file-text', 'PDF')}</span></>} />}
      </div>
    </>
  );
}
