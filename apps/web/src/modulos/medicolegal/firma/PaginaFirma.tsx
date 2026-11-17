import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { PrepFirmaDl } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { preparar, refrescar } from '../api';
import { useSelloVista, useSellado } from './efectos';
import { useFirma } from './estado';
import { desdePanel } from './guardar';
import { Kiosco } from './Kiosco';
import { LadoVista } from './LadoVista';
import { PadModal } from './PadModal';
import { EST_LBL, Papel } from './Papel';
import { Panel } from './Panel';
import '../medicolegal.css';
import './css/ci-1.css';
import './css/ci-2.css';
import './css/ci-3.css';
import './css/editor.css';
import './css/firma-1.css';
import './css/firma-2.css';
import './css/firma-3.css';
import './css/sello.css';

/**
 * Ver y firmar (consentimiento_informado.php): /medico-legales/:id (firmado → lectura; por firmar → se firma) o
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
  if (err) return <div className="ck-page"><div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">{err}</div>
    <Link to="/medico-legales" className="ck-btn ck-btn--ghost"><Icono n="arrow-left" /> Documentos</Link></div></div>;
  if (!d) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  return d.modo === 'ver' ? <Vista d={d} /> : <Firmar d={d} kiosco={sp.get('modo') === 'paciente'} />;
}

function Arriba({ d }: { d: PrepFirmaDl }) {
  const L = EST_LBL[d.doc ? (d.doc.estado_ef as keyof typeof EST_LBL) : 'nuevo'];
  return (
    <div className="dlf-top">
      <Link to={`/medico-legales${d.doc ? `?doc=${d.doc.id}` : ''}`} className="ck-btn ck-btn--ghost ck-btn--sm"><Icono n="arrow-left" /> Documentos</Link>
      <div className="dlf-top__t"><h1><Icono n="file-signature" /> {d.plantilla.nombre}</h1>
        <p>{d.paciente.nombre}{d.doc && <> · <span className="dlg-code">{d.doc.codigo}</span></>} <span className={`dlg-pill dlg-pill--${L[2]}`}><Icono n={L[1]} /> {L[0]}</span></p></div>
    </div>
  );
}

function Vista({ d }: { d: PrepFirmaDl }) {
  useSelloVista(d);
  useEffect(() => { document.title = `${d.plantilla.nombre} — ${d.paciente.nombre}`; }, [d]);
  return <div className="consent-page dlf-page" style={{ ['--ck-acc' as string]: '#4f46e5', ['--ck-acc2' as string]: '#818cf8' }}><div className="dlf-wrap">
    <Arriba d={d} /><div className="dlf-layout"><div className="dlf-docwrap"><Papel d={d} e={null} /></div><aside className="dlf-side" aria-label="Estado del documento"><LadoVista d={d} /></aside></div>
  </div></div>;
}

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
  useEffect(() => { document.title = `${d.plantilla.nombre} — ${d.paciente.nombre}`; }, [d]);
  const irPanel = () => {
    const sec = document.getElementById('docFirmaSection'); sec?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const pend = sec?.querySelector('.dlf-paso[data-paso]:not(.is-ok):not(.is-opcional)');
    if (pend) window.setTimeout(() => { pend.classList.remove('is-pulso'); void (pend as HTMLElement).offsetWidth; pend.classList.add('is-pulso'); }, 450);
  };
  return <div className="consent-page dlf-page" style={{ ['--ck-acc' as string]: '#4f46e5', ['--ck-acc2' as string]: '#818cf8' }}><div className="dlf-wrap">
    <Arriba d={d} />
    <div className="dlf-layout"><div className="dlf-docwrap"><Papel d={d} e={e} /></div>
      <aside className="dlf-side" aria-label="Firma"><Panel d={d} e={e} abrirKiosco={() => setK(true)} abrirPad={setPad} guardar={() => void desdePanel(d, e, ir)} /></aside></div>
    <div className="dlf-ir dlf-ir--movil" hidden={panelVisto || k}>
      <Boton variante="ghost" icono="tablet" onClick={() => setK(true)}>Modo paciente</Boton>
      <Boton variante="primary" icono="signature" onClick={irPanel}>Ir a firmar <span>{e.todo ? '✓' : `${e.hechos}/${e.total}`}</span></Boton></div>
    <PadModal titulo={pad === 'testigo' ? 'Firma del testigo' : pad ? (e.esRep ? 'Firma del representante legal' : 'Firma digital del paciente') : null}
      cerrar={() => setPad(null)} guardar={(u) => (pad === 'testigo' ? e.setTes({ ...e.tes, firma: u }) : e.setFirmaPac(u))} />
    {k && <Kiosco d={d} e={e} cerrar={() => setK(false)} alFirmar={(r) => ir(r.doc_id)} />}
  </div></div>;
}
