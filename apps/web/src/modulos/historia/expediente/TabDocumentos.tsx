import type { ExpedienteHc } from '@ecovita/shared';
import { BotonEnlace, BotonIcono, Codigo, Icono, fecha, toast } from '@/kit';
import { Conteo, Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { AYUDA, CAJA, GOTA, ITEM, LISTA, TITULO_CAJA, VACIO_CAJA } from '../clases';
import { useAuth } from '@/auth/AuthContext';
import { abrirPdf } from '../../docmed/api';
import { verCert } from '../../certificados/pdf/archivo';
import { verPdf as verDl } from '../../medicolegal/pdf/archivo';
import { enCrm } from '../api';
import { CabezaPane, conK, fechaLarga, hora } from '../util';
import { AZUL_AGENDA, CIAN, INDIGO_OSCURO, NARANJA_OSCURO, TURQUESA, VIOLETA } from '../colores';

/**
 * Documentos del paciente: acciones rápidas arriba (receta, receta con la medicación
 * activa, orden de estudio / laboratorio, referimiento, certificado, consentimiento, cita), cada una con su permiso, y una
 * sección por tipo: recetas e indicaciones, órdenes y referimientos, certificados, médico-legales, citas, PACS, evaluaciones
 * y notas.
 */
type Fila = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v));
const est = (v: unknown) => (v ? <Insignia>{s(v).charAt(0).toUpperCase() + s(v).slice(1).replace('_', ' ')}</Insignia> : null);
const R = (to: string, ico: string, t: string) => <BotonIcono href={to} icono={ico} etiqueta={t} />;
const err = (e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo abrir el documento.');

function Grupo({ ico, t, filas, fila }: { ico: string; t: string; filas: Fila[]; fila: (x: Fila) => React.ReactNode }) {
  return (
    <section className={CAJA}>
      <h4 className={TITULO_CAJA}><Icono n={ico} /> {t} <Conteo>{filas.length}</Conteo></h4>
      {filas.length ? <ul className={LISTA}>{filas.map((x) => <li key={s(x.id)} className={cn(ITEM, 'flex min-w-0 flex-wrap items-center gap-3')}>{fila(x)}</li>)}</ul> : <p className={VACIO_CAJA}>Ninguno.</p>}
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
  const ico = (k: string, i: string, sim?: string) => <span style={conK(k)} className={cn(GOTA, 'size-9')}>{sim ? <b className="text-sm font-extrabold">{sim}</b> : <Icono n={i} />}</span>;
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
    <>{ico(color, icono, sim)}<div className="flex min-w-0 flex-1 basis-40 flex-col"><b className="text-sm wrap-anywhere">{titulo}</b><small className={AYUDA}>{sub}</small></div>{est(r.estado)}<span className="ml-auto flex gap-1">{acts}</span></>
  );
  const indic = (r: Fila) => fila(r, s(r.color) || 'var(--ck-acc)', s(r.ico) || 'file', <>{s(r.tipo_l) || 'Indicación'} <Codigo>{s(r.numero)}</Codigo></>,
    `${fecha(s(r.fecha))}${r.diagnostico ? ` · Dx: ${s(r.diagnostico)}` : ''}`,
    <><BotonIcono icono="file-text" etiqueta="PDF" onClick={() => void abrirPdf([Number(r.id)])} />{R(enCrm.indicacion(Number(r.id)), 'external-link', 'Abrir en Recetas y Órdenes')}</>, s(r.simbolo));
  return (
    <>
      <CabezaPane ico="folder-open" titulo="Documentos del paciente" sub="Lo que se ha generado para este paciente en los demás módulos, y los atajos para crear uno nuevo." />
      {acciones.some(([ok]) => ok) && (
        <nav className="mb-6 flex flex-wrap gap-2 print:hidden" aria-label="Crear un documento">
          {acciones.filter(([ok]) => ok).map(([, to, i, t]) => <BotonEnlace key={t} variante="soft" tamano="sm" icono={i} href={to}>{t}</BotonEnlace>)}
        </nav>)}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Grupo ico="pill" t="Recetas e indicaciones" filas={x.indicaciones ?? []} fila={indic} />
        <Grupo ico="clipboard-list" t="Órdenes y referimientos" filas={x.ordenes ?? []} fila={indic} />
        {cert.ver && <Grupo ico="award" t="Certificados médicos" filas={x.certificados ?? []}
          fila={(r) => fila(r, TURQUESA, 'award', <>{s(r.tipo) || 'Certificado'} <Codigo>{s(r.numero)}</Codigo></>, fecha(s(r.fecha)),
            <><BotonIcono icono="file-text" etiqueta="PDF" onClick={() => void verCert([Number(r.id)]).catch(err)} />{R(enCrm.certificado(Number(r.id)), 'external-link', 'Abrir el certificado')}</>)} />}
        {dl.ver && <Grupo ico="file-signature" t="Documentos médico-legales" filas={x.legales ?? []}
          fila={(r) => fila(r, VIOLETA, 'file-signature', <>{s(r.tipo)} <Codigo>{s(r.numero)}</Codigo></>,
            `${r.fecha ? fecha(s(r.fecha)) : 'Sin firmar'}${r.procedimiento ? ` · ${s(r.procedimiento)}` : ''}`,
            <>{r.estado !== 'pendiente' && <BotonIcono icono="file-text" etiqueta="PDF" onClick={() => void verDl(Number(r.id)).catch(err)} />}{R(`/medico-legales/${s(r.id)}`, 'external-link', 'Abrir el documento')}</>)} />}
        <Grupo ico="calendar-heart" t="Citas en la agenda" filas={x.citas ?? []}
          fila={(r) => fila(r, AZUL_AGENDA, 'calendar', `${fechaLarga(s(r.fecha))} · ${hora(s(r.fecha))}`, `${s(r.estudio) || 'Cita'}${r.medico ? ` · ${s(r.medico)}` : ''}${r.consulta_id ? ' · con consulta' : ''}`,
            <>{r.consulta_id ? <BotonIcono icono="stethoscope" etiqueta="Ver consulta" onClick={() => verConsulta(Number(r.consulta_id))} /> : null}{perm.agenda && R(enCrm.cita(Number(r.id)), 'external-link', 'Abrir en la Agenda')}</>)} />
        {(x.estudios ?? []).length > 0 && <Grupo ico="scan-line" t="Estudios de imágenes (PACS)" filas={x.estudios!}
          fila={(r) => fila(r, INDIGO_OSCURO, 'scan-line', <>{s(r.tipo) || s(r.modalidad) || 'Estudio'} <Codigo>{s(r.numero)}</Codigo></>, fecha(s(r.fecha)),
            R(enCrm.estudio(Number(r.id)), 'eye', 'Abrir en PACS'))} />}
        {(x.evaluaciones ?? []).length > 0 && <Grupo ico="hard-hat" t="Evaluaciones médicas (salud ocupacional)" filas={x.evaluaciones!}
          fila={(r) => fila(r, NARANJA_OSCURO, 'hard-hat', <Codigo>{s(r.numero) || `#${s(r.id)}`}</Codigo>, fecha(s(r.fecha)), <BotonIcono icono="file-text" etiqueta="PDF" onClick={() => void import('../../evaluaciones/pdf/archivo').then((m) => m.verPdf(() => m.cargarDoc(Number(r.id)))).catch(err)} />)} />}
        {(x.notas ?? []).length > 0 && <Grupo ico="notebook-pen" t="Notas de evolución" filas={x.notas!}
          fila={(r) => fila(r, CIAN, 'notebook-pen', <Codigo>{s(r.numero) || `#${s(r.id)}`}</Codigo>, fecha(s(r.fecha)), R(`/notas-evolucion/${s(r.id)}`, 'eye', 'Ver'))} />}
      </div>
    </>
  );
}
