import { useEffect, useRef, useState } from 'react';
import type { ArchivoPacs } from '@ecovita/shared';
import { Icono, confirmar, toast } from '@/kit';
import { apiBlob } from '@/lib/api';
import * as api from '../../api';
import { Escenario, type Nat } from './Escenario';
import { useVisor } from './useVisor';
import { Miniaturas } from './Miniaturas';
import { ElegirComparar, PanelComparar, cargarComparado, type Comparado } from './Comparar';

/**
 * Visor del estudio (pacs.php modo ver · PacsVisor): herramientas (acercar, alejar, ajustar «0», 1:1 «1», restablecer,
 * invertir, medir, comparar, abrir el original, eliminar y pantalla completa), brillo/contraste/zoom, navegación
 * (← →) y miniaturas. Con ?cmp=ID abre la comparación directo (desde la Historia de imágenes).
 */
interface Props { estudioId: number; archivos: ArchivoPacs[]; puedeEliminar: boolean; cmpInicial: number; onEliminada: () => void }
const fmtBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function Visor({ estudioId, archivos, puedeEliminar, cmpInicial, onEliminada }: Props) {
  const [idx, setIdx] = useState(0), [medir, setMedir] = useState(false), [elegirCmp, setElegirCmp] = useState(false), [cmp, setCmp] = useState<Comparado | null>(null);
  const caja = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null);
  const a = archivos[Math.min(idx, archivos.length - 1)] ?? null;
  const [nat, setNat] = useState<Nat>({ w: 0, h: 0 });
  const vz = useVisor(stage, nat), vr = useRef(vz); vr.current = vz;
  const v = () => vr.current;
  useEffect(() => { setNat({ w: 0, h: 0 }); }, [a?.id]);
  useEffect(() => { if (idx >= archivos.length) setIdx(Math.max(0, archivos.length - 1)); }, [archivos.length, idx]);
  useEffect(() => { if (cmpInicial && cmpInicial !== estudioId) void cargarComparado(cmpInicial).then((c) => c && setCmp(c)); }, [cmpInicial, estudioId]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = document.activeElement as HTMLElement | null;
      if (t?.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t?.tagName ?? '') || document.querySelector('.ck-modal, .ck-drawer, .swal2-container')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setIdx((i) => Math.min(archivos.length - 1, i + 1)); }
      else if (e.key === '+' || e.key === '=') v()?.zoomA((v()?.e.zoom ?? 1) * 1.25);
      else if (e.key === '-') v()?.zoomA((v()?.e.zoom ?? 1) / 1.25);
      else if (e.key === '0') v()?.ajustar();
      else if (e.key === '1') v()?.zoomA(1 / (v()?.fit() ?? 1));
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [archivos.length]);
  const alternarMedir = () => { if (!medir) toast('info', 'Modo medir: clic en dos puntos. Es una referencia en píxeles, no una medida clínica calibrada.'); setMedir(!medir); };
  const abrirOriginal = async (x: ArchivoPacs) => {
    try { const b = await apiBlob(api.urlArchivo(x.id, 'ver')), u = URL.createObjectURL(b); window.open(u, '_blank', 'noopener'); window.setTimeout(() => URL.revokeObjectURL(u), 60_000); }
    catch (e) { toast('error', (e as Error).message); }
  };
  const eliminar = async () => {
    if (!a) return;
    const r = await confirmar({ title: '¿Eliminar esta imagen?', html: `Se quita del estudio y queda en la papelera.`, confirmButtonText: 'Eliminar', confirmButtonColor: '#dc2626' });
    if (!r.isConfirmed) return;
    try { await api.enviar('eliminar_imagen', { archivo_id: a.id }); toast('ok', 'Imagen eliminada'); onEliminada(); } catch (e) { toast('error', (e as Error).message); }
  };
  const pantalla = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void caja.current?.requestFullscreen?.(); };
  const T = ({ ico, txt, fn, on, danger, dis }: { ico: string; txt: string; fn: () => void; on?: boolean; danger?: boolean; dis?: boolean }) =>
    <button type="button" className={`px-tool${on ? ' is-on' : ''}${danger ? ' px-tool--danger' : ''}`} title={txt} aria-label={txt} aria-pressed={on} disabled={dis} onClick={fn}><Icono n={ico} /></button>;
  const sinImg = !a?.es_imagen;
  return (
    <section ref={caja} className="px-viewer">
      <div className="px-viewer__head">
        <span className="px-viewer__t"><Icono n="image" /> Imágenes <b>{archivos.length}</b></span>
        <div className="px-viewer__tools" role="toolbar" aria-label="Herramientas del visor">
          <T ico="zoom-in" txt="Acercar (+)" dis={sinImg} fn={() => v()?.zoomA((v()?.e.zoom ?? 1) * 1.25)} />
          <T ico="zoom-out" txt="Alejar (−)" dis={sinImg} fn={() => v()?.zoomA((v()?.e.zoom ?? 1) / 1.25)} />
          <T ico="focus" txt="Ajustar al visor: la imagen completa (0)" dis={sinImg} fn={() => v()?.ajustar()} />
          <button type="button" className="px-tool px-tool--txt" title="Tamaño real, 1 píxel = 1 píxel (1)" disabled={sinImg} onClick={() => v()?.zoomA(1 / (v()?.fit() ?? 1))}>1:1</button>
          <T ico="rotate-ccw" txt="Restablecer brillo, contraste y zoom" dis={sinImg} fn={() => v()?.restablecer()} />
          <T ico="contrast" txt="Invertir colores" dis={sinImg} on={vz.e.inv} fn={() => vz.filtro({ inv: !vz.e.inv })} />
          <T ico="ruler" txt="Medir distancia (referencia en píxeles, no calibrada)" dis={sinImg} on={medir} fn={alternarMedir} />
          <T ico="columns-2" txt="Comparar con otro estudio del paciente" on={!!cmp} fn={() => (cmp ? setCmp(null) : setElegirCmp(true))} />
          {a && <T ico="external-link" txt="Abrir el archivo original" fn={() => void abrirOriginal(a)} />}
          {a && puedeEliminar && <T ico="trash-2" txt="Eliminar esta imagen" danger fn={() => void eliminar()} />}
          <T ico="maximize" txt="Pantalla completa" fn={pantalla} />
        </div>
      </div>
      <div className={`px-viewer__split${cmp ? ' is-split' : ''}`}>
        <Escenario a={a} medir={medir} v={vz} stage={stage} nat={nat} setNat={setNat} onAbrirDoc={(x) => void abrirOriginal(x)} />
        {cmp && <PanelComparar c={cmp} cerrar={() => setCmp(null)} />}
      </div>
      <div className="px-viewer__ctrl">
        <label><Icono n="sun" /><span>Brillo</span><input type="range" className="px-range" min={10} max={300} value={vz.e.bri} disabled={sinImg} onChange={(e) => v()?.filtro({ bri: Number(e.target.value) })} /></label>
        <label><Icono n="contrast" /><span>Contraste</span><input type="range" className="px-range" min={10} max={300} value={vz.e.con} disabled={sinImg} onChange={(e) => v()?.filtro({ con: Number(e.target.value) })} /></label>
        <label><Icono n="zoom-in" /><span>Zoom</span><input type="range" className="px-range" min={50} max={800} value={Math.round(vz.e.zoom * 100)} disabled={sinImg} title="100 = imagen completa en el visor" onChange={(e) => v()?.zoomA(Number(e.target.value) / 100)} /></label>
        <div className="px-nav">
          <T ico="chevron-left" txt="Anterior (←)" dis={idx <= 0} fn={() => setIdx(idx - 1)} />
          <span>{archivos.length ? `${idx + 1} / ${archivos.length}` : '0 imágenes'}</span>
          <T ico="chevron-right" txt="Siguiente (→)" dis={idx >= archivos.length - 1} fn={() => setIdx(idx + 1)} />
        </div>
      </div>
      <Miniaturas lista={archivos} idx={idx} elegir={setIdx} />
      {a && <div className="px-viewer__ann">{a.es_collage ? 'Collage de imágenes' : a.anotacion || `${a.nombre} · ${fmtBytes(a.bytes)}${a.ancho ? ` · ${a.ancho} × ${a.alto} px` : ''}`}</div>}
      <ElegirComparar estudioId={estudioId} abierto={elegirCmp} onCerrar={() => setElegirCmp(false)} onElegir={setCmp} />
    </section>
  );
}
