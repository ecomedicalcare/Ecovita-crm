import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PrepFirmaDl } from '@ecovita/shared';
import { Icono, REDUCIDO, toast } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { enviar } from '../api';
import type { EstadoFirma } from './estado';
import { enviarFirma, type ResFirma } from './guardar';
import { KPasos } from './KPasos';
import { hayVoz, leer, pararVoz } from './voz';

/** MODO PACIENTE (DlfKiosco): pantalla completa, leer a su ritmo (A−/A+, voz), confirmar cada punto, firmar, testigo y «¡Listo!». Sale manteniendo presionado. */
export type PasoK = 'hola' | 'leer' | 'confirmar' | 'firmar' | 'testigo' | 'listo';
const FS_MIN = 0.9, FS_MAX = 1.6;
const leerLocal = () => { try { return parseFloat(localStorage.getItem('dlf_k_fs') ?? ''); } catch { return NaN; } };

export function Kiosco({ d, e, cerrar, alFirmar }: { d: PrepFirmaDl; e: EstadoFirma; cerrar: () => void; alFirmar: (r: ResFirma) => void }) {
  const [paso, setPaso] = useState<PasoK>('hola'), [llego, setLlego] = useState(false), [seg, setSeg] = useState(0), [p, setP] = useState(0);
  const [fs, setFs] = useState(() => leerLocal() || ({ 115: 1.25, 130: 1.4 } as Record<number, number>)[d.opc.k_letra] || 1.1);
  const [voz, setVoz] = useState(false), [aviso, setAviso] = useState(''), [hold, setHold] = useState(false), [fsOn, setFsOn] = useState(true), [res, setRes] = useState<ResFirma | null>(null);
  const raiz = useRef<HTMLDivElement>(null), holdT = useRef(0), avisoT = useRef(0), entregado = useRef(false);
  const SALIDA = Math.max(1, Math.min(5, d.opc.k_salida_seg || 2)) * 1000, puntos = d.plantilla.puntos.length > 0;
  const orden: PasoK[] = ['leer', ...(puntos ? ['confirmar' as const] : []), 'firmar', ...(d.opc.testigo === 'obligatorio' ? ['testigo' as const] : [])];
  const avisar = (m: string) => { setAviso(''); requestAnimationFrame(() => setAviso(m)); window.clearTimeout(avisoT.current); avisoT.current = window.setTimeout(() => setAviso(''), 6000); };
  const pantalla = () => { if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined); };

  useEffect(() => {
    document.documentElement.classList.add('dlf-k-on'); pantalla();
    if (d.modo === 'pendiente' && !entregado.current) { entregado.current = true; void enviar('evento', { doc_id: d.doc!.id, tipo: 'entregado' }).catch(() => undefined); }
    const esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); } };
    const fsc = () => setFsOn(!!document.fullscreenElement);
    document.addEventListener('keydown', esc, true); document.addEventListener('fullscreenchange', fsc);
    return () => { document.documentElement.classList.remove('dlf-k-on'); document.removeEventListener('keydown', esc, true); document.removeEventListener('fullscreenchange', fsc);
      pararVoz(raiz.current); if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // reloj de lectura (solo con la pestaña visible)
    if (res) return;
    const t = window.setInterval(() => { if (!document.hidden) setSeg((s) => s + 1); }, 1000);
    return () => window.clearInterval(t);
  }, [res]);
  useEffect(() => { try { localStorage.setItem('dlf_k_fs', String(fs)); } catch { /* sin almacenamiento */ } }, [fs]);

  const salir = () => {
    if (res) { alFirmar(res); return; }
    if (d.modo === 'pendiente' && paso !== 'hola') void enviar('evento', { doc_id: d.doc!.id, tipo: 'devuelto' }).catch(() => undefined);
    toast('info', 'Modo paciente cerrado: no se firmó'); cerrar();
  };
  const holdIni = (ev?: React.SyntheticEvent) => { ev?.preventDefault(); if (holdT.current) return; setHold(true); holdT.current = window.setTimeout(() => { holdT.current = 0; setHold(false); salir(); }, SALIDA); };
  const holdFin = () => { setHold(false); if (holdT.current) { window.clearTimeout(holdT.current); holdT.current = 0; avisar(`Personal: mantenga presionado el candado ${SALIDA / 1000} segundo${SALIDA === 1000 ? '' : 's'} para salir.`); } };
  const ir = (k: PasoK) => { if (k !== 'leer') { pararVoz(raiz.current); setVoz(false); } setPaso(k); };
  const alternarVoz = () => {
    if (voz) { pararVoz(raiz.current); setVoz(false); return; }
    if (paso !== 'leer') setPaso('leer');
    window.setTimeout(() => { const doc = document.getElementById('dlfKDoc'); if (doc && leer(doc, () => setVoz(false), REDUCIDO)) setVoz(true); }, 60);
  };
  const guardarK = async (firmaPac: string, tipo: 'paciente' | 'representante', rep: { nombre: string; par: string; ced: string }, extraT?: Record<string, string>) => {
    try {
      const r = await enviarFirma(d, e, { modo_firma: 'paciente', lectura_seg: seg, firma_paciente: firmaPac,
        nombre_paciente_firmado: tipo === 'representante' ? e.nombre.trim() || d.paciente.nombre : d.paciente.nombre, puntos_confirmados: JSON.stringify(d.plantilla.puntos),
        firmante_tipo: tipo, firmante_nombre: tipo === 'representante' ? rep.nombre : '', firmante_parentesco: tipo === 'representante' ? rep.par : '', firmante_cedula: tipo === 'representante' ? rep.ced : '', ...(extraT ?? {}) });
      setRes(r); setPaso('listo'); return true;
    } catch (x) { avisar(`${(x as Error).message} Llame al personal.`); return false; }
  };
  const idx = orden.indexOf(paso as never), barra = paso === 'leer' ? p : paso === 'hola' ? 0 : paso === 'listo' ? 1 : (idx + 1) / (orden.length + 0.0001);
  const nombres = { leer: 'Leer', confirmar: 'Confirmar', firmar: 'Firmar', testigo: 'Testigo' } as Record<string, string>;
  return createPortal(
    <div ref={raiz} className={`dlf-k is-in${paso === 'listo' ? ' is-listo' : ''}`} role="dialog" aria-modal="true" aria-labelledby="dlfKTitulo" style={{ ['--dlf-k-fs' as string]: fs, ['--ck-acc' as string]: '#4f46e5' }}>
      <header className="dlf-k__top">
        <div className="dlf-k__marca"><img src={urlArchivo(d.clinica.logo || 'images/logoinstitucional.png') ?? ''} alt="" /><span>{d.clinica.nombre}</span></div>
        <div className="dlf-k__tit"><b id="dlfKTitulo">{d.plantilla.nombre}</b><small>{d.paciente.nombre}</small></div>
        <div className="dlf-k__tools" role="toolbar" aria-label="Lectura">
          {!fsOn && 'requestFullscreen' in document.documentElement && <button type="button" className="dlf-k__fs" onClick={pantalla}><Icono n="maximize" /> Pantalla completa</button>}
          <button type="button" className="dlf-k__tool" aria-label="Letra más pequeña" title="Letra más pequeña" disabled={fs <= FS_MIN} onClick={() => setFs(Math.round(Math.max(FS_MIN, fs - 0.1) * 100) / 100)}>A−</button>
          <button type="button" className="dlf-k__tool" aria-label="Letra más grande" title="Letra más grande" disabled={fs >= FS_MAX} onClick={() => setFs(Math.round(Math.min(FS_MAX, fs + 0.1) * 100) / 100)}>A+</button>
          {d.opc.k_voz && hayVoz() && <button type="button" className={`dlf-k__tool${voz ? ' is-on' : ''}`} aria-label="Leer en voz alta" title="Leer en voz alta" aria-pressed={voz} onClick={alternarVoz}><Icono n="volume-2" /></button>}
          <button type="button" className={`dlf-k__salir${hold ? ' is-hold' : ''}`} aria-label="Salir (personal): mantener presionado" title={`Personal: mantén presionado ${SALIDA / 1000} segundo${SALIDA === 1000 ? '' : 's'} para salir`}
            onPointerDown={holdIni} onPointerUp={holdFin} onPointerLeave={holdFin} onPointerCancel={holdFin} onContextMenu={(ev) => ev.preventDefault()}
            onKeyDown={(ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat) holdIni(ev); }} onKeyUp={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') holdFin(); }}
            style={{ ['--dlf-hold' as string]: `${SALIDA}ms` }}><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" /></svg><Icono n="lock" /></button>
        </div>
        <div className="dlf-k__prog" aria-hidden="true"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, barra)).toFixed(3)})` }} /></div>
      </header>
      <ol className={`dlf-k__pasos${paso === 'hola' || paso === 'listo' ? ' is-oculto' : ''}`} aria-label="Pasos">
        {orden.map((k, i) => <li key={k} className={`${i === idx ? 'is-on' : ''}${idx > i || paso === 'listo' ? ' is-done' : ''}`}><span>{i + 1}</span> {nombres[k]}</li>)}</ol>
      <main className="dlf-k__main">
        <KPasos d={d} e={e} paso={paso} ir={ir} seg={seg} llego={llego} setLlego={setLlego} setP={setP} res={res} guardarK={guardarK} avisar={avisar} pantalla={pantalla} />
      </main>
      {aviso && <div className="dlf-k__aviso is-on" role="alert">{aviso}</div>}
    </div>, document.body);
}
