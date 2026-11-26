import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { ExpedienteHc, OpcionesHc } from '@ecovita/shared';
import { Icono, PestanasGoo, Vacio, confirmar, fechaHora, toast, type PestanaGoo } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_OPCIONES, claveExp, enCrm, expediente, opciones } from '../api';
import { ModalConsulta, type Cerrada, type PedidoConsulta } from '../consulta/ModalConsulta';
import { Datalists } from '../listas';
import { nombreDe } from '../util';
import { Comparar } from './Comparar';
import { Alertas, Hero } from './Hero';
import { TabAlergias } from './TabAlergias';
import { TabAntecedentes } from './TabAntecedentes';
import { TabConsultas } from './TabConsultas';
import { TabDocumentos } from './TabDocumentos';
import { TabGenerales } from './TabGenerales';
import { TabMedicacion } from './TabMedicacion';
import { TabResumen } from './TabResumen';
import { TabSignos } from './TabSignos';
import { TabVacunas } from './TabVacunas';
import '@/kit/estilos/modulos/historia.css';

/**
 * Expediente (historia-clinica.php?id=): cabecera, alertas y nueve pestañas con sus conteos y avisos. ?tab= abre una
 * pestaña, ?consulta=nueva|<id> abre la consulta (nueva o un borrador) y ?ver=<id> despliega una consulta.
 */
const TABS: [string, string, string][] = [
  ['resumen', 'Resumen', 'layout-dashboard'], ['consultas', 'Consultas', 'stethoscope'], ['antecedentes', 'Antecedentes', 'history'],
  ['alergias', 'Alergias', 'shield-alert'], ['medicacion', 'Medicación', 'pill'], ['vacunas', 'Vacunas', 'syringe'],
  ['signos', 'Signos vitales', 'heart-pulse'], ['documentos', 'Documentos', 'folder-open'], ['generales', 'Datos generales', 'id-card'],
];
function pestanas(d: ExpedienteHc): PestanaGoo[] {
  const docs = Object.values(d.documentos).reduce((a, x) => a + (x?.length ?? 0), 0);
  const n: Record<string, number> = {
    consultas: d.consultas.length, alergias: d.alergias.length, medicacion: d.tratamientos.filter((t) => t.activo).length, vacunas: d.vacunas.length,
    signos: d.consultas.filter((c) => c.signos).length, documentos: docs,
  };
  const sev = d.alergias.some((a) => ['severa', 'anafilaxia'].includes(a.severidad));
  const aviso: Record<string, 'warn' | 'danger' | undefined> = {
    alergias: sev ? 'danger' : !d.alergias.length && !d.hc.no_aplica.includes('alergias') ? 'warn' : undefined,
    consultas: d.consultas.some((c) => c.estado === 'borrador' && c.es_mia) ? 'warn' : undefined, antecedentes: d.antecedentes ? undefined : 'warn',
  };
  return TABS.map(([v, l, ico]) => ({ valor: v, etiqueta: l, icono: ico, contador: n[v] || undefined, aviso: aviso[v] }));
}

export function PaginaExpediente() {
  const id = Number(useParams().id) || 0;
  const [params, setParams] = useSearchParams();
  const navegar = useNavigate();
  const { datos: d, error } = useConsulta(claveExp(id), () => expediente(id), { mantener: false });
  const { datos: op } = useConsulta<OpcionesHc>(CLAVE_OPCIONES, opciones, { frescoMs: 120_000 });
  const [tab, setTab] = useState(params.get('tab') ?? 'resumen');
  const [cons, setCons] = useState<PedidoConsulta | null>(null);
  const [comp, setComp] = useState<number | null>(null);
  const [foco, setFoco] = useState<number | null>(Number(params.get('ver')) || null);

  const ir = useCallback((t: string) => { setTab(t); window.scrollTo({ top: 0, behavior: 'smooth' }); }, []);
  const ver = useCallback((cid: number) => { setTab('consultas'); setFoco(null); window.setTimeout(() => setFoco(cid), 0); }, []);
  /** Nueva consulta: si ya hay un borrador mío, se ofrece continuarlo. */
  const nueva = useCallback(async (cita?: number | null) => {
    if (!d) return;
    if (!d.puede.consultar) return toast('warn', 'Tu usuario no puede registrar consultas.');
    const br = d.consultas.find((c) => c.estado === 'borrador' && c.puede_editar);
    if (br) {
      const r = await confirmar({ title: 'Tienes un borrador sin cerrar', icon: 'info', showDenyButton: true, confirmButtonText: 'Continuar el borrador', denyButtonText: 'Empezar otra consulta',
        html: `Del ${fechaHora(br.fecha_consulta)}${br.motivo_consulta ? `: «${br.motivo_consulta.replace(/[<>&]/g, '')}»` : ''}.` });
      if (r.isConfirmed) return setCons({ id: br.id });
      if (!r.isDenied) return;
    }
    setCons({ cita: cita ?? null });
  }, [d]);

  // ?consulta=nueva|<id> (desde la lista o «Atención de hoy»): se abre una vez y se quita de la dirección
  useEffect(() => {
    const c = params.get('consulta');
    if (!d || !op || !c) return;
    const sig = new URLSearchParams(params);
    sig.delete('consulta'); sig.delete('cita');
    setParams(sig, { replace: true });
    if (c === 'nueva') void nueva(Number(params.get('cita')) || null);
    else if (Number(c)) setCons({ id: Number(c) });
  }, [d, op]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (d) document.title = `${nombreDe(d.paciente)} · Historia clínica`; }, [d]);

  const cerrada = (r: Cerrada) => {
    toast('ok', r.msg, r.cita && r.cita.estado !== 'completada' && op?.perm.agenda
      ? { accion: { txt: 'Completar la cita', fn: () => window.open(enCrm.cita(r.cita!.id), '_blank', 'noopener') }, ms: 9000 } : {});
    setTab('resumen');
    if (r.agendar && d) window.setTimeout(() => window.open(enCrm.agendar(d.paciente.id, r.agendar), '_blank', 'noopener'), 400);
  };

  if (error && !d) {
    return <Vacio error icono="folder-x" titulo="No se pudo abrir el expediente" detalle={error} extra={<Link className="ck-btn ck-btn--ghost" to="/historia-clinica"><Icono n="arrow-left" /> Volver a la lista</Link>} />;
  }
  if (!d || d.hc.id !== id || !op) return <div className="ck-page hc-page"><div className="hc-hero__skel" aria-busy="true" /></div>;
  const hoy = op.hoy;
  const perm = { agendar: op.perm.agendar, pacientes: op.perm.pacientes, indicar: op.perm.indicar, agenda: op.perm.agenda };
  const a = { editar: (cid: number) => setCons({ id: cid }), ver, comparar: setComp, todas: () => ir('consultas') };
  const panel = (k: string, el: React.ReactNode) => <section className="hc-pane is-active" role="tabpanel" aria-label={TABS.find((t) => t[0] === k)?.[1]}>{el}</section>;
  return (
    <div className="ck-page hc-page" style={{ padding: 0, minHeight: 0 }}>
      <nav className="hc-crumb">
        <Link to="/historia-clinica" className="hc-crumb__back"><Icono n="arrow-left" /> Expedientes</Link>
        <span className="hc-crumb__sep">/</span><span>{nombreDe(d.paciente)}</span>
      </nav>
      <Hero d={d} hoy={hoy} perm={perm} nueva={() => void nueva()} editar={a.editar} ir={ir} irPaciente={(e) => navegar(`/pacientes/${d.paciente.id}${e ? '/editar' : ''}`)} />
      <Alertas d={d} ir={ir} />
      <PestanasGoo pestanas={pestanas(d)} activa={tab} onCambiar={setTab} url="tab" pegajosa etiqueta="Secciones del expediente" className="hc-tabbar"
        paneles={{
          resumen: panel('resumen', <TabResumen d={d} hoy={hoy} nueva={() => void nueva()} a={a} />),
          consultas: panel('consultas', <TabConsultas d={d} foco={foco} agenda={perm.agenda} nueva={() => void nueva()} editar={a.editar} comparar={setComp} />),
          antecedentes: panel('antecedentes', <TabAntecedentes d={d} hoy={hoy} />),
          alergias: panel('alergias', <TabAlergias d={d} hoy={hoy} />),
          medicacion: panel('medicacion', <TabMedicacion d={d} hoy={hoy} alerta={op.opc.alerta_alergias} />),
          vacunas: panel('vacunas', <TabVacunas d={d} hoy={hoy} />),
          signos: panel('signos', <TabSignos d={d} />),
          documentos: panel('documentos', <TabDocumentos d={d} perm={perm} verConsulta={ver} />),
          generales: panel('generales', <TabGenerales d={d} op={op} />),
        }}
      />
      <ModalConsulta pedido={cons} d={d} op={op} onCerrar={() => setCons(null)} alCerrar={cerrada} />
      <Comparar id={comp} nombre={nombreDe(d.paciente)} onCerrar={() => setComp(null)} />
      <Datalists />
    </div>
  );
}
