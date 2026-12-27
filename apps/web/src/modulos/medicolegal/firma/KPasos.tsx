import { useEffect, useRef, useState } from 'react';
import type { PrepFirmaDl } from '@ecovita/shared';
import { Icono, sinMovimiento } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import type { EstadoFirma } from './estado';
import type { ResFirma } from './guardar';
import type { PasoK } from './Kiosco';
import { estampar, grupos, preparar, rodar, timbre } from './sello';
import { usePad } from './usePad';

/** Las pantallas del modo paciente: hola · leer · confirmar · firmar · testigo · ¡listo! */
interface Props { d: PrepFirmaDl; e: EstadoFirma; paso: PasoK; ir: (k: PasoK) => void; seg: number; llego: boolean; setLlego: (v: boolean) => void; setP: (p: number) => void;
  res: ResFirma | null; guardarK: (firma: string, tipo: 'paciente' | 'representante', rep: { nombre: string; par: string; ced: string }, extra?: Record<string, string>) => Promise<boolean>;
  avisar: (m: string) => void; pantalla: () => void }
const OPC = { min: 1.6, max: 4.2, color: '#0f172a' };

export function KPasos({ d, e, paso, ir, seg, llego, setLlego, setP, res, guardarK, pantalla }: Props) {
  const puntos = d.plantilla.puntos, pila = d.paciente.pila;
  const [ok, setOk] = useState<boolean[]>(() => puntos.map(() => false));
  const [tipo, setTipo] = useState(e.tipo), [rep, setRep] = useState(e.rep), [firmaPacK, setFirmaPacK] = useState(''), [enviando, setEnviando] = useState(false);
  const [tesN, setTesN] = useState(e.tes.nombre), [tesC, setTesC] = useState(e.tes.ced);
  const pad = usePad(paso === 'firmar', OPC), padT = usePad(paso === 'testigo', OPC);
  const doc = useRef<HTMLElement>(null), prog = useRef(0);
  const conTestigo = d.opc.testigo === 'obligatorio' && !(e.tes.nombre.trim() && e.tes.firma);
  const falta = Math.max(0, d.opc.k_lectura_min - seg), final = !d.plantilla.lectura || llego, puede = final && falta === 0;
  const alDesplazar = () => {
    const x = doc.current; if (!x) return;
    const max = x.scrollHeight - x.clientHeight, p = max <= 4 ? 1 : x.scrollTop / max; prog.current = p; setP(p);
    x.classList.toggle('is-arriba', x.scrollTop > 8); x.classList.toggle('is-final', p >= 0.97);
    if (!llego && p >= 0.97) setLlego(true);
  };
  useEffect(() => { if (paso === 'leer') window.setTimeout(alDesplazar, 50); }, [paso]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = { leer: '#dlfKDoc', confirmar: '.dlf-k__punto', firmar: '#dlfKFirmaT', testigo: '#dlfKTesT', listo: '#dlfKCodigo', hola: '#dlfKEmpezar' }[paso];
    const el = document.querySelector<HTMLElement>(f); if (el) { if (!el.hasAttribute('tabindex') && el.tagName !== 'BUTTON') el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); } }, [paso]);
  const repOk = tipo !== 'representante' || (!!rep.nombre.trim() && !!rep.par.trim());
  const firmar = async () => {
    const img = pad.imagen(); if (!img || !repOk) return;
    if (conTestigo) { setFirmaPacK(img); ir('testigo'); return; }
    setEnviando(true); if (!(await guardarK(img, tipo, rep))) setEnviando(false);
  };
  const firmarT = async () => {
    const img = padT.imagen(); if (!img || !tesN.trim()) return;
    setEnviando(true); if (!(await guardarK(firmaPacK, tipo, rep, { testigo_nombre: tesN.trim(), testigo_cedula: tesC.trim(), firma_testigo: img }))) setEnviando(false);
  };
  const leido = d.plantilla.lectura && !llego ? `Desplácese hasta el final para continuar · ${Math.round(prog.current * 100)} %` : !llego ? `Leído ${Math.round(prog.current * 100)} %`
    : falta > 0 ? `Tómese su tiempo · podrá continuar en ${falta} s` : 'Llegó al final del documento';
  const S = (k: PasoK, c: React.ReactNode, cls = '') => <section className={`dlf-k__paso${cls} is-on`} data-k={k} hidden={paso !== k}>{paso === k && c}</section>;
  const lienzo = (p: ReturnType<typeof usePad>, id: string, label: string) => <div className="dlf-k__pad"><canvas ref={p.ref} id={id} aria-label={label} /><span className="dlf-k__linea" /><span className="dlf-k__x">✕</span></div>;
  return <>
    {S('hola', <><div className="dlf-k__hola-ico"><Icono n="file-signature" /></div><h2>Hola{pila && `, ${pila}`}</h2>
      <p>{d.opc.k_bienvenida} Al final {puntos.length ? 'confirmará unos puntos y ' : ''}firmará con el dedo.</p>
      <button type="button" className="dlf-k__cta" id="dlfKEmpezar" onClick={() => { pantalla(); ir('leer'); }}><Icono n="book-open" /> Empezar a leer</button></>, ' dlf-k__hola')}
    <section className="dlf-k__paso is-on" data-k="leer" hidden={paso !== 'leer'}>
      <article className="dlf-k__doc" id="dlfKDoc" ref={doc} tabIndex={0} aria-label="Texto del documento" onScroll={alDesplazar} dangerouslySetInnerHTML={{ __html: d.contenido }} />
      <footer className="dlf-k__pie"><span aria-live="polite">{leido}</span>
        <button type="button" className={`dlf-k__cta${puede ? ' is-listo' : ''}`} disabled={!puede} onClick={() => ir(puntos.length ? 'confirmar' : 'firmar')}><Icono n="check-check" /> Ya lo leí</button></footer>
    </section>
    {puntos.length > 0 && S('confirmar', <><h2 className="dlf-k__h">Confirme cada punto</h2><p className="dlf-k__p">Toque cada uno para confirmar que lo entendió.</p>
      <div className="dlf-k__puntos">{puntos.map((pt, i) => <button key={i} type="button" className={`dlf-k__punto${ok[i] ? ' is-on' : ''}`} aria-pressed={ok[i]}
        onClick={(ev) => { const n = ok.map((x, j) => (j === i ? !x : x)); setOk(n); if (n[i] && !n.every(Boolean)) { const sig = n.findIndex((x) => !x); (ev.currentTarget.parentElement?.children[sig] as HTMLElement | undefined)?.focus(); } }}>
        <span className="dlf-k__check"><Icono n="check" /></span><span>{pt}</span></button>)}</div>
      <footer className="dlf-k__pie"><button type="button" className="dlf-k__sec" onClick={() => { setFirmaPacK(''); ir('leer'); }}><Icono n="arrow-left" /> Volver a leer</button>
        <button type="button" className="dlf-k__cta" disabled={!ok.every(Boolean)} onClick={() => ir('firmar')}>Continuar <Icono n="arrow-right" /></button></footer></>)}
    {S('firmar', <><h2 className="dlf-k__h" id="dlfKFirmaT">{tipo === 'representante' ? 'Firme como representante' : 'Firme aquí'}</h2>
      <div className="dlf-k__quien" role="radiogroup" aria-label="Quién firma">{([['paciente', 'user-round', `Firmo yo, ${pila || 'el paciente'}`], ['representante', 'users', 'Firmo como representante']] as const).map(([v, ico, t]) =>
        <button key={v} type="button" role="radio" className={tipo === v ? 'is-on' : ''} aria-checked={tipo === v} onClick={() => { setTipo(v); if (v === 'representante') window.setTimeout(() => document.getElementById('dlfKRepNombre')?.focus(), 30); }}><Icono n={ico} /> {t}</button>)}</div>
      {tipo === 'representante' && <div className="dlf-k__rep">
        <input type="text" id="dlfKRepNombre" maxLength={160} placeholder="Su nombre completo" autoComplete="off" aria-label="Nombre del representante" value={rep.nombre} onChange={(x) => setRep({ ...rep, nombre: x.target.value })} />
        <input type="text" maxLength={60} placeholder="Parentesco (madre, padre, tutor…)" list="dlfParentescos" autoComplete="off" aria-label="Parentesco" value={rep.par} onChange={(x) => setRep({ ...rep, par: x.target.value })} />
        <input type="text" maxLength={40} placeholder="Cédula (opcional)" inputMode="numeric" autoComplete="off" aria-label="Cédula del representante" value={rep.ced} onChange={(x) => setRep({ ...rep, ced: x.target.value })} /></div>}
      {lienzo(pad, 'dlfKCanvas', 'Recuadro para firmar')}
      <footer className="dlf-k__pie"><button type="button" className="dlf-k__sec" onClick={pad.limpiar}><Icono n="rotate-ccw" /> Borrar</button>
        <button type="button" className={`dlf-k__cta dlf-k__cta--ok${enviando ? ' is-cargando' : ''}`} disabled={pad.vacio || !repOk || enviando} onClick={() => void firmar()}><Icono n="signature" /> Firmar</button></footer></>)}
    {d.opc.testigo === 'obligatorio' && S('testigo', <><h2 className="dlf-k__h" id="dlfKTesT">Ahora firma el testigo</h2><p className="dlf-k__p">La persona que presenció la lectura y la firma.</p>
      <div className="dlf-k__rep"><input type="text" maxLength={160} placeholder="Nombre completo del testigo" autoComplete="off" aria-label="Nombre del testigo" value={tesN} onChange={(x) => setTesN(x.target.value)} />
        <input type="text" maxLength={40} placeholder="Cédula (opcional)" inputMode="numeric" autoComplete="off" aria-label="Cédula del testigo" value={tesC} onChange={(x) => setTesC(x.target.value)} /></div>
      {lienzo(padT, 'dlfKCanvasT', 'Recuadro para la firma del testigo')}
      <footer className="dlf-k__pie"><button type="button" className="dlf-k__sec" onClick={padT.limpiar}><Icono n="rotate-ccw" /> Borrar</button>
        <button type="button" className={`dlf-k__cta dlf-k__cta--ok${enviando ? ' is-cargando' : ''}`} disabled={padT.vacio || !tesN.trim() || enviando} onClick={() => void firmarT()}><Icono n="signature" /> Firmar como testigo</button></footer></>)}
    {S('listo', res && <Listo d={d} res={res} pila={pila} />, ' dlf-k__listo')}
  </>;
}

/** «¡Listo!»: el sello cae sobre la mini hoja, el timbre «Firmado» con el código y la huella en grupos que ruedan. */
function Listo({ d, res, pila }: { d: PrepFirmaDl; res: ResFirma; pila: string }) {
  const ref = useRef<HTMLDivElement>(null), g = grupos(res.hash || res.huella);
  useEffect(() => {
    const cont = ref.current; if (!cont) return;
    const ks = cont.querySelector<HTMLElement>('.dlf-k__sello'), pausa = (ms: number) => new Promise((r) => window.setTimeout(r, sinMovimiento() ? 0 : ms));
    if (ks) preparar(ks, { clinica: d.clinica.nombre, hint: false });
    void pausa(350).then(() => { cont.classList.add('is-firmas'); return pausa(650); })
      .then(() => (ks && d.clinica.sello.mostrar ? estampar(ks, { host: cont }) : null))
      .then(() => timbre(cont.querySelector('.dlf-k__timbre'), { estado: 'ok', texto: 'Firmado', codigo: res.codigo, retraso: 120, host: cont }))
      .then(() => document.querySelectorAll('#dlfKHuella b').forEach((b, i) => rodar(b, b.textContent ?? '', { retraso: i * 90, dur: 700 })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <div className="dlf-k__sellado dls-host" ref={ref} aria-hidden="true"><div className="dlf-k__hojita"><i /><i /><i /><i className="is-c" /><span className="dlf-k__firmitas"><b /><b /><b /></span></div>
      <div className="dlf-k__sello dls-sello is-espera" hidden={!d.clinica.sello.mostrar}>{d.clinica.sello.ruta ? <img src={urlArchivo(d.clinica.sello.ruta) ?? ''} alt="" /> : <div className="dl-sello-vacio" />}</div>
      <div className="dlf-k__timbre" /></div>
    <h2>¡Listo! Gracias{pila && `, ${pila}`}</h2><p>Su documento quedó firmado y sellado.</p>
    <div className="dlf-k__codigo"><span>Código</span><b id="dlfKCodigo">{res.codigo || '—'}</b></div>
    <div className="dls-huella dlf-k__huella"><small><span className="dls-huella__ico"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17.5 19 7" /></svg></span> Huella del documento</small>
      <div className="dls-huella__g" id="dlfKHuella">{g.map((x, i) => <b key={i}>{x}</b>)}</div></div>
    <p className="dlf-k__devolver"><Icono n="hand" /> {d.opc.k_despedida}</p>
  </>;
}
