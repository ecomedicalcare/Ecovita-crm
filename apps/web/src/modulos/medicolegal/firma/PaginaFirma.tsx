import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { PrepFirmaDl } from '@ecovita/shared';
import { Vacio } from '@/components/ecognia/Vacio';
import { Boton, Cargando, Icono, Pagina } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { preparar, refrescar } from '../api';
import { CODIGO } from '../clases';
import { PildoraDl } from '../Estado';
import { useSelloVista, useSellado } from './efectos';
import { useFirma } from './estado';
import { desdePanel } from './guardar';
import { Kiosco } from './Kiosco';
import { LadoVista } from './LadoVista';
import { PadModal } from './PadModal';
import { EST_LBL, Papel } from './Papel';
import { Panel } from './Panel';

/**
 * Ver y firmar: /medico-legales/:id (firmado → lectura; por firmar → se firma) o
 * /medico-legales/firmar?paciente=&plantilla=&proc=&medico=&eval= (nuevo). ?modo=paciente abre directo el modo paciente.
 */
export default function PaginaFirma() {
  const { id } = useParams(), [sp] = useSearchParams(), nav = useNavigate();
  const [d, setD] = useState<PrepFirmaDl | null>(null), [err, setErr] = useState('');
  useEffect(() => {
    const q = new URLSearchParams(id ? { doc: id } : Object.fromEntries(['paciente', 'plantilla', 'proc', 'medico', 'eval'].map((k) => [k, sp.get(k) ?? ''])));
    setD(null); setErr('');
    preparar(q.toString()).then(setD).catch((e: Error) => {
      if (e instanceof ErrorApi && e.codigo === 'ya_existe') { nav(`/medico-legales/${e.message.slice(1)}`, { replace: true }); return; }
      setErr(e.message);
    });
  }, [id, sp.toString()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <Pagina><Vacio caso="error" titulo={err} accion={<Link to="/medico-legales" className="ck-btn ck-btn--ghost"><Icono n="arrow-left" /> Documentos</Link>} /></Pagina>;
  if (!d) return <Pagina><Cargando n={3} /></Pagina>;
  return d.modo === 'ver' ? <Vista d={d} /> : <Firmar d={d} kiosco={sp.get('modo') === 'paciente'} />;
}

function Arriba({ d }: { d: PrepFirmaDl }) {
  const L = EST_LBL[d.doc ? (d.doc.estado_ef as keyof typeof EST_LBL) : 'nuevo'];
  return (
    <div className="flex flex-wrap items-center gap-4 print:hidden">
      <Link to={`/medico-legales${d.doc ? `?doc=${d.doc.id}` : ''}`} className="ck-btn ck-btn--ghost ck-btn--sm"><Icono n="arrow-left" /> Documentos</Link>
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
        <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight max-sm:text-lg [&>svg]:flex-none [&>svg]:text-primary"><Icono n="file-signature" /> {d.plantilla.nombre}</h1>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{d.paciente.nombre}{d.doc && <span className={CODIGO}>{d.doc.codigo}</span>} <PildoraDl c={L[2]} ico={L[1]} t={L[0]} /></p></div>
    </div>
  );
}

/** Papel a la izquierda y panel fijo a la derecha (desde xl); debajo, las tarjetas del panel pasan a filas de la página. */
const REJILLA = 'grid items-start gap-6 xl:grid-cols-firma-dl';
const LADO = 'flex flex-col gap-4 xl:sticky xl:top-4 xl:max-h-vivo-dl xl:overflow-y-auto xl:overscroll-contain max-xl:contents print:hidden';

function Vista({ d }: { d: PrepFirmaDl }) {
  useSelloVista(d);
  useEffect(() => { document.title = `Firma · ${d.plantilla.nombre}`; }, [d]); // sin el nombre del paciente en la pestaña
  return <Pagina><div className="mx-auto flex w-full max-w-330 flex-col gap-6">
    <Arriba d={d} /><div className={REJILLA}><div className="min-w-0"><Papel d={d} e={null} /></div><aside className={LADO} aria-label="Estado del documento"><LadoVista d={d} /></aside></div>
  </div></Pagina>;
}

/** «Ir a firmar» (celular y tableta): flota abajo mientras el panel no está a la vista. */
const IR = 'fixed inset-x-4 bottom-4 z-40 flex justify-center gap-2 rounded-xl border border-border bg-card/85 p-2 shadow-lg backdrop-blur-md sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 xl:hidden print:hidden max-sm:[&>*]:flex-1 [&>*]:justify-center [&>*]:whitespace-nowrap';

function Firmar({ d, kiosco }: { d: PrepFirmaDl; kiosco: boolean }) {
  const e = useFirma(d), nav = useNavigate();
  const [pad, setPad] = useState<'paciente' | 'testigo' | null>(null), [k, setK] = useState(kiosco), [hecho, setHecho] = useState(false), [panelVisto, setPanelVisto] = useState(false);
  useSellado(d, e);
  const ir = (id: number) => { setHecho(true); refrescar(); nav(`/medico-legales?doc=${id}`); };
  useEffect(() => { // cambios sin guardar: el navegador pregunta antes de salir
    const f = (ev: BeforeUnloadEvent) => { if (e.firmaPac && !hecho) { ev.preventDefault(); ev.returnValue = ''; } };
    window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f);
  }, [e.firmaPac, hecho]);
  useEffect(() => { // DlfIr: en celular y tableta, la barra lleva al panel cuando no está a la vista
    const sec = document.getElementById('docFirmaSection'); if (!sec || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((en) => setPanelVisto(en.some((x) => x.isIntersecting)), { threshold: 0.12 }); io.observe(sec); return () => io.disconnect();
  }, []);
  useEffect(() => { document.title = `Firma · ${d.plantilla.nombre}`; }, [d]); // sin el nombre del paciente en la pestaña
  const irPanel = () => {
    const sec = document.getElementById('docFirmaSection'); sec?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const pend = sec?.querySelector('.dlf-paso[data-paso]:not(.is-ok):not(.is-opcional)');
    if (pend) window.setTimeout(() => { pend.classList.remove('is-pulso'); void (pend as HTMLElement).offsetWidth; pend.classList.add('is-pulso'); }, 450);
  };
  return <Pagina><div className="mx-auto flex w-full max-w-330 flex-col gap-6 max-xl:pb-20">
    <Arriba d={d} />
    <div className={REJILLA}><div className="min-w-0"><Papel d={d} e={e} /></div>
      <aside className={LADO} aria-label="Firma"><Panel d={d} e={e} abrirKiosco={() => setK(true)} abrirPad={setPad} guardar={() => desdePanel(d, e, ir)} /></aside></div>
    {!(panelVisto || k) && <div className={IR}>
      <Boton variante="ghost" icono="tablet" onClick={() => setK(true)}>Modo paciente</Boton>
      <Boton variante="primary" icono="signature" onClick={irPanel}>Ir a firmar <span className="rounded-full bg-white/20 px-1.5 text-xs tabular-nums">{e.todo ? '✓' : `${e.hechos}/${e.total}`}</span></Boton></div>}
    <PadModal titulo={pad === 'testigo' ? 'Firma del testigo' : pad ? (e.esRep ? 'Firma del representante legal' : 'Firma digital del paciente') : null}
      cerrar={() => setPad(null)} guardar={(u) => (pad === 'testigo' ? e.setTes({ ...e.tes, firma: u }) : e.setFirmaPac(u))} />
    {k && <Kiosco d={d} e={e} cerrar={() => setK(false)} alFirmar={(r) => ir(r.doc_id)} />}
  </div></Pagina>;
}
