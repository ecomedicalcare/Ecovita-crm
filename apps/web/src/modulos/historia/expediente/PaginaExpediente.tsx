import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { ExpedienteHc, OpcionesHc } from '@ecovita/shared';
import { BotonEnlace, Icono, Pagina, PestanasGoo, Vacio, confirmar, fechaHora, toast, type PestanaGoo } from '@/kit';
import '@/estilos/modulos-propios.css';
import { useSalirSinGuardar } from '@/components/ecognia/Formulario';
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

/**
 * Expediente: cabecera, alertas y nueve pestañas con sus conteos y avisos. ?tab= abre una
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
  // Antecedentes y Datos generales avisan si tienen cambios sin guardar: salir del expediente pregunta antes
  const [sucios, setSucios] = useState({ ant: false, gen: false });
  const sucioAnt = useCallback((s: boolean) => setSucios((x) => (x.ant === s ? x : { ...x, ant: s })), []);
  const sucioGen = useCallback((s: boolean) => setSucios((x) => (x.gen === s ? x : { ...x, gen: s })), []);
  useSalirSinGuardar(sucios.ant || sucios.gen);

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
  // Sin el nombre del paciente: el título queda en el historial del navegador y en la barra de pestañas
  useEffect(() => { if (d) document.title = `${d.hc.numero_expediente} · Historia clínica`; }, [d]);

  const cerrada = (r: Cerrada) => {
    toast('ok', r.msg, r.cita && r.cita.estado !== 'completada' && op?.perm.agenda
      ? { accion: { txt: 'Completar la cita', fn: () => window.open(enCrm.cita(r.cita!.id), '_blank', 'noopener') }, ms: 9000 } : {});
    setTab('resumen');
    if (r.agendar && d) window.setTimeout(() => navegar(enCrm.agendar(d.paciente.id, r.agendar)), 400);
  };

  if (error && !d) {
    return <Vacio error icono="folder-x" titulo="No se pudo abrir el expediente" detalle={error} extra={<BotonEnlace variante="ghost" icono="arrow-left" href="/historia-clinica">Volver a la lista</BotonEnlace>} />;
  }
  // Esqueleto con la forma de la cabecera y de las pestañas: nada salta al llegar el expediente
  if (!d || d.hc.id !== id || !op) return (
    <Pagina clase="min-h-0 p-0">
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Cargando el expediente">
        <i className="block h-5 w-40 rounded-md bg-foreground/7 animable:animate-pulse" />
        <i className="block h-56 rounded-2xl bg-foreground/7 animable:animate-pulse max-md:h-80" />
        <i className="block h-10 rounded-xl bg-foreground/7 animable:animate-pulse" />
        <i className="block h-72 rounded-2xl bg-foreground/7 animable:animate-pulse" />
      </div>
    </Pagina>
  );
  const hoy = op.hoy;
  const perm = { agendar: op.perm.agendar, pacientes: op.perm.pacientes, indicar: op.perm.indicar, agenda: op.perm.agenda };
  const a = { editar: (cid: number) => setCons({ id: cid }), ver, comparar: setComp, todas: () => ir('consultas') };
  const panel = (k: string, el: React.ReactNode) => (
    <section className="flex min-h-64 flex-col gap-6 rounded-2xl border border-border bg-card p-6 shadow-card animable:animate-pac-entra max-md:p-4" aria-label={TABS.find((t) => t[0] === k)?.[1]}>{el}</section>
  );
  return (
    <Pagina clase="min-h-0 p-0">
      <nav className="flex items-center gap-2 text-sm text-muted-foreground print:hidden" aria-label="Ruta">
        <Link to="/historia-clinica" className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 font-bold text-foreground no-underline transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-12"><Icono n="arrow-left" /> Expedientes</Link>
        <span aria-hidden="true" className="opacity-50">/</span><span className="min-w-0 truncate font-bold text-foreground">{nombreDe(d.paciente)}</span>
      </nav>
      <Hero d={d} hoy={hoy} perm={perm} nueva={() => void nueva()} editar={a.editar} ir={ir} irPaciente={(e) => navegar(`/pacientes/${d.paciente.id}${e ? '/editar' : ''}`)} />
      <Alertas d={d} ir={ir} />
      <PestanasGoo pestanas={pestanas(d)} activa={tab} onCambiar={setTab} url="tab" pegajosa etiqueta="Secciones del expediente" className="print:hidden"
        paneles={{
          resumen: panel('resumen', <TabResumen d={d} hoy={hoy} nueva={() => void nueva()} a={a} />),
          consultas: panel('consultas', <TabConsultas d={d} foco={foco} agenda={perm.agenda} nueva={() => void nueva()} editar={a.editar} comparar={setComp} />),
          antecedentes: panel('antecedentes', <TabAntecedentes d={d} hoy={hoy} onSucio={sucioAnt} />),
          alergias: panel('alergias', <TabAlergias d={d} hoy={hoy} />),
          medicacion: panel('medicacion', <TabMedicacion d={d} hoy={hoy} alerta={op.opc.alerta_alergias} />),
          vacunas: panel('vacunas', <TabVacunas d={d} hoy={hoy} />),
          signos: panel('signos', <TabSignos d={d} />),
          documentos: panel('documentos', <TabDocumentos d={d} perm={perm} verConsulta={ver} />),
          generales: panel('generales', <TabGenerales d={d} op={op} onSucio={sucioGen} />),
        }}
      />
      <ModalConsulta pedido={cons} d={d} op={op} onCerrar={() => setCons(null)} alCerrar={cerrada} />
      <Comparar id={comp} nombre={nombreDe(d.paciente)} onCerrar={() => setComp(null)} />
      <Datalists />
    </Pagina>
  );
}
