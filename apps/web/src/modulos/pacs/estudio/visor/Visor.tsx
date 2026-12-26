import { useEffect, useRef, useState } from 'react';
import type { ArchivoPacs } from '@ecovita/shared';
import { Deslizable, Icono, confirmar, hayCapaAbierta, toast } from '@/kit';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import { HERRAMIENTA, HERRAMIENTA_ON } from '../../comun/clases';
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
/** Una herramienta del visor (solo ícono, con su nombre para el lector y el globo). */
function Herr({ ico, txt, fn, on, danger, dis }: { ico: string; txt: string; fn: () => void; on?: boolean; danger?: boolean; dis?: boolean }) {
  return <button type="button" className={cn(HERRAMIENTA, on && HERRAMIENTA_ON, danger && 'text-visor-peligro')} title={txt} aria-label={txt} aria-pressed={on} disabled={dis} onClick={fn}><Icono n={ico} /></button>;
}

/** Brillo, contraste o zoom: el deslizador del kit sobre el fondo del visor. */
function Ajuste({ ico, txt, min, max, valor, dis, poner, titulo }: { ico: string; txt: string; min: number; max: number; valor: number; dis: boolean; poner: (n: number) => void; titulo?: string }) {
  return (
    <div className="flex min-w-36 flex-1 basis-36 items-center gap-2 text-xs text-visor-tenue [&>svg]:size-4 [&>svg]:flex-none" title={titulo}>
      <Icono n={ico} /><span className="min-w-16">{txt}</span>
      <Slider className="min-w-16 flex-1 pointer-coarse:min-h-12" min={min} max={max} value={[valor]} disabled={dis} etiquetaThumb={txt} onValueChange={(v) => poner(v[0] ?? valor)} />
    </div>
  );
}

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
      if (t?.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t?.tagName ?? '') || hayCapaAbierta()) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setIdx((i) => Math.min(archivos.length - 1, i + 1)); }
      else if (e.key === '+' || e.key === '=') v()?.zoomA((v()?.e.zoom ?? 1) * 1.25);
      else if (e.key === '-') v()?.zoomA((v()?.e.zoom ?? 1) / 1.25);
      else if (e.key === '0') v()?.ajustar();
      else if (e.key === '1') v()?.zoomA(1 / (v()?.fit() ?? 1));
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [archivos.length]);
  const alternarMedir = () => { if (!medir) toast('info', 'Modo medir: toca o haz clic en dos puntos. Es una referencia en píxeles, no una medida clínica calibrada.'); setMedir(!medir); };
  const abrirOriginal = async (x: ArchivoPacs) => {
    try { const b = await apiBlob(api.urlArchivo(x.id, 'ver')), u = URL.createObjectURL(b); window.open(u, '_blank', 'noopener'); window.setTimeout(() => URL.revokeObjectURL(u), 60_000); }
    catch (e) { toast('error', (e as Error).message); }
  };
  const eliminar = async () => {
    if (!a) return;
    const r = await confirmar({ title: '¿Eliminar esta imagen?', html: 'Se quita del estudio y queda en la papelera.', confirmButtonText: 'Eliminar imagen', confirmButtonColor: 'danger' });
    if (!r.isConfirmed) return;
    try { await api.enviar('eliminar_imagen', { archivo_id: a.id }); toast('ok', 'Imagen enviada a la papelera.'); onEliminada(); } catch (e) { toast('error', (e as Error).message); }
  };
  const pantalla = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void caja.current?.requestFullscreen?.(); };
  const sinImg = !a?.es_imagen;
  return (
    <section ref={caja} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-visor-linea bg-visor text-visor-texto scheme-dark fullscreen:rounded-none" aria-label="Visor de imágenes">
      <div className="flex flex-wrap items-center gap-2 border-b border-visor-linea px-4 py-2">
        <span className="inline-flex flex-none items-center gap-2 text-sm font-semibold [&>svg]:size-4"><Icono n="image" /> Imágenes <b className="rounded-full bg-visor-linea px-2 text-xs tabular-nums">{archivos.length}</b></span>
        <Deslizable className="scroll-oculto flex min-w-0 flex-1 basis-80 items-center justify-end gap-2 overflow-x-auto max-sm:justify-start" role="toolbar" aria-label="Herramientas del visor">
          <Herr ico="zoom-in" txt="Acercar (+)" dis={sinImg} fn={() => v()?.zoomA((v()?.e.zoom ?? 1) * 1.25)} />
          <Herr ico="zoom-out" txt="Alejar (−)" dis={sinImg} fn={() => v()?.zoomA((v()?.e.zoom ?? 1) / 1.25)} />
          <Herr ico="focus" txt="Ajustar al visor: la imagen completa (0)" dis={sinImg} fn={() => v()?.ajustar()} />
          <button type="button" className={HERRAMIENTA} title="Tamaño real, 1 píxel = 1 píxel (1)" aria-label="Tamaño real, 1 píxel = 1 píxel (1)" disabled={sinImg} onClick={() => v()?.zoomA(1 / (v()?.fit() ?? 1))}>1:1</button>
          <Herr ico="rotate-ccw" txt="Restablecer brillo, contraste y zoom" dis={sinImg} fn={() => v()?.restablecer()} />
          <Herr ico="contrast" txt="Invertir colores" dis={sinImg} on={vz.e.inv} fn={() => vz.filtro({ inv: !vz.e.inv })} />
          <Herr ico="ruler" txt="Medir distancia (referencia en píxeles, no calibrada)" dis={sinImg} on={medir} fn={alternarMedir} />
          <Herr ico="columns-2" txt="Comparar con otro estudio del paciente" on={!!cmp} fn={() => (cmp ? setCmp(null) : setElegirCmp(true))} />
          {a && <Herr ico="external-link" txt="Abrir el archivo original" fn={() => void abrirOriginal(a)} />}
          {a && puedeEliminar && <Herr ico="trash-2" txt="Eliminar imagen" danger fn={() => void eliminar()} />}
          <Herr ico="maximize" txt="Pantalla completa" fn={pantalla} />
        </Deslizable>
      </div>
      <div className={cn('grid grid-cols-1', cmp && 'gap-0.5 bg-visor-linea sm:grid-cols-2')}>
        <Escenario a={a} medir={medir} v={vz} stage={stage} nat={nat} setNat={setNat} onAbrirDoc={(x) => void abrirOriginal(x)} />
        {cmp && <PanelComparar c={cmp} cerrar={() => setCmp(null)} />}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-visor-linea px-4 py-2">
        <Ajuste ico="sun" txt="Brillo" min={10} max={300} valor={vz.e.bri} dis={sinImg} poner={(n) => v()?.filtro({ bri: n })} />
        <Ajuste ico="contrast" txt="Contraste" min={10} max={300} valor={vz.e.con} dis={sinImg} poner={(n) => v()?.filtro({ con: n })} />
        <Ajuste ico="zoom-in" txt="Zoom" min={50} max={800} valor={Math.round(vz.e.zoom * 100)} dis={sinImg} titulo="100 = imagen completa en el visor" poner={(n) => v()?.zoomA(n / 100)} />
        <div className="ml-auto inline-flex items-center gap-2 text-xs font-bold tabular-nums max-sm:ml-0 max-sm:w-full max-sm:justify-center">
          <Herr ico="chevron-left" txt="Anterior (←)" dis={idx <= 0} fn={() => setIdx(idx - 1)} />
          <span>{archivos.length ? `${idx + 1} / ${archivos.length}` : '0 imágenes'}</span>
          <Herr ico="chevron-right" txt="Siguiente (→)" dis={idx >= archivos.length - 1} fn={() => setIdx(idx + 1)} />
        </div>
      </div>
      <Miniaturas lista={archivos} idx={idx} elegir={setIdx} />
      {a && <div className="px-4 pb-4 text-xs break-words text-visor-tenue">{a.es_collage ? 'Collage de imágenes' : a.anotacion || `${a.nombre} · ${fmtBytes(a.bytes)}${a.ancho ? ` · ${a.ancho} × ${a.alto} px` : ''}`}</div>}
      <ElegirComparar estudioId={estudioId} abierto={elegirCmp} onCerrar={() => setElegirCmp(false)} onElegir={setCmp} />
    </section>
  );
}
