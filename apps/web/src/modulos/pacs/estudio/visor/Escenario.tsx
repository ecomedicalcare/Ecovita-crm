import { useEffect, useRef, useState } from 'react';
import type { ArchivoPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import { useImagen } from './imagenes';
import type { Punto, useVisor } from './useVisor';

/**
 * Escenario del visor: la imagen (o el PDF), arrastre con mouse o un dedo, pellizco con dos, rueda hacia el puntero,
 * doble clic (acercar 2,5× / volver), medir (dos clics; píxeles de la imagen original, no calibrado) y el % de zoom.
 */
export type Visor = ReturnType<typeof useVisor>;
export type Nat = { w: number; h: number };
interface Props {
  a: ArchivoPacs | null; medir: boolean; v: Visor; stage: React.RefObject<HTMLDivElement | null>; nat: Nat; setNat: (n: Nat) => void; onAbrirDoc: (a: ArchivoPacs) => void;
}

export function Escenario({ a, medir, v, stage, nat, setNat, onAbrirDoc }: Props) {
  const url = useImagen(a?.es_imagen ? a.id : null);
  const vr = useRef(v); vr.current = v;
  const [medidas, setMedidas] = useState<[Punto, Punto][]>([]), [p0, setP0] = useState<Punto | null>(null);
  const [aviso, setAviso] = useState('');
  useEffect(() => { setMedidas([]); setP0(null); setNat({ w: 0, h: 0 }); }, [a?.id]);
  useEffect(() => { if (!medir) { setP0(null); } }, [medir]);
  useEffect(() => { // % de zoom un momento en la esquina
    if (!nat.w) return;
    const real = Math.round(v.escala() * 100);
    setAviso(v.ajustada ? `Imagen completa · ${real} %` : `${real} %`);
    const t = window.setTimeout(() => setAviso(''), 1400); return () => window.clearTimeout(t);
  }, [v.e.zoom, nat.w]); // eslint-disable-line react-hooks/exhaustive-deps

  // Arrastre, pellizco y rueda (eventos nativos: la rueda necesita passive: false)
  useEffect(() => {
    const st = stage.current; if (!st) return;
    const V = () => vr.current;
    const ptr = new Map<number, Punto>(); let arr: { x: number; y: number; id: number } | null = null, pin: { d: number; z: number } | null = null;
    const local = (e: PointerEvent | WheelEvent | MouseEvent) => { const r = st.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const abajo = (e: PointerEvent) => {
      if (!nat.w || e.button > 0) return;
      ptr.set(e.pointerId, local(e));
      if (ptr.size === 2) { const [x, y] = [...ptr.values()] as [Punto, Punto]; pin = { d: Math.hypot(x.x - y.x, x.y - y.y) || 1, z: V().e.zoom }; arr = null; }
      else if (!medir) { arr = { x: e.clientX - V().e.tx, y: e.clientY - V().e.ty, id: e.pointerId }; st.classList.add('is-pan'); }
      try { st.setPointerCapture(e.pointerId); } catch { /* nada */ }
    };
    const mueve = (e: PointerEvent) => {
      if (!ptr.has(e.pointerId)) return;
      ptr.set(e.pointerId, local(e));
      if (pin && ptr.size >= 2) { const [x, y] = [...ptr.values()] as [Punto, Punto]; V().zoomA((pin.z * Math.hypot(x.x - y.x, x.y - y.y)) / pin.d, { x: (x.x + y.x) / 2, y: (x.y + y.y) / 2 }); return; }
      if (arr && e.pointerId === arr.id) V().mover(e.clientX - arr.x, e.clientY - arr.y);
    };
    const suelta = (e: PointerEvent) => { ptr.delete(e.pointerId); if (ptr.size < 2) pin = null; if (!ptr.size) { arr = null; st.classList.remove('is-pan'); } };
    const rueda = (e: WheelEvent) => { if (!nat.w) return; e.preventDefault(); const paso = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; V().zoomA(V().e.zoom * Math.exp(-paso * (e.ctrlKey ? 0.01 : 0.0018)), local(e)); };
    const doble = (e: MouseEvent) => { if (!nat.w || medir) return; if (V().ajustada) V().zoomA(2.5, local(e)); else V().ajustar(); };
    st.addEventListener('pointerdown', abajo); st.addEventListener('pointermove', mueve); st.addEventListener('pointerup', suelta); st.addEventListener('pointercancel', suelta);
    st.addEventListener('wheel', rueda, { passive: false }); st.addEventListener('dblclick', doble);
    return () => { st.removeEventListener('pointerdown', abajo); st.removeEventListener('pointermove', mueve); st.removeEventListener('pointerup', suelta);
      st.removeEventListener('pointercancel', suelta); st.removeEventListener('wheel', rueda); st.removeEventListener('dblclick', doble); };
  }, [nat.w, medir]);

  const clic = (e: React.MouseEvent) => {
    if (!medir || !nat.w) return;
    const r = stage.current!.getBoundingClientRect(), p = v.aImagen({ x: e.clientX - r.left, y: e.clientY - r.top });
    if (!p0) { setP0(p); return; }
    setMedidas((m) => [...m, [p0, p]]); setP0(null);
  };
  const s = v.escala(), img = url && url !== 'error';
  return (
    <div ref={stage} className={`px-stage${medir ? ' is-medir' : ''}${v.ajustada ? ' is-fit' : ''}`} onClick={clic}>
      {a?.es_imagen && img && <img className="px-stage__img" src={url} alt={a.nombre} draggable={false}
        onLoad={(ev) => setNat({ w: ev.currentTarget.naturalWidth, h: ev.currentTarget.naturalHeight })}
        style={nat.w ? { width: nat.w, height: nat.h, transform: `translate(${v.e.tx}px, ${v.e.ty}px) scale(${s})`,
          filter: `brightness(${v.e.bri}%) contrast(${v.e.con}%)${v.e.inv ? ' invert(100%)' : ''}` } : { opacity: 0 }} />}
      {a?.es_imagen && !url && <span className="px-stage__carga" aria-busy="true"><Icono n="loader" /></span>}
      {a && (!a.es_imagen || url === 'error') && <div className="px-stage__doc"><Icono n={a.es_imagen ? 'image-off' : 'file-text'} />
        <b>{a.es_imagen ? 'Esta imagen sigue en el CRM' : a.nombre}</b>
        {!a.es_imagen && <button type="button" className="ck-btn ck-btn--soft ck-btn--sm" onClick={() => onAbrirDoc(a)}><Icono n="external-link" /> Abrir documento</button>}</div>}
      {!a && <div className="px-stage__empty"><Icono n="image-off" /><b>Sin imágenes</b><span>Sube las imágenes del estudio en «Cargar imágenes».</span></div>}
      <svg className="px-medir" aria-hidden="true">{[...medidas.map(([x, y], i) => { const A = v.aVisor(x), B = v.aVisor(y); return (
        <g key={i}><line x1={A.x} y1={A.y} x2={B.x} y2={B.y} className="px-medir__l" /><circle cx={A.x} cy={A.y} r={4.5} className="px-medir__p" /><circle cx={B.x} cy={B.y} r={4.5} className="px-medir__p" />
          <text x={(A.x + B.x) / 2 + 8} y={(A.y + B.y) / 2 - 8} className="px-medir__t">{Math.round(Math.hypot(y.x - x.x, y.y - x.y))} px</text></g>); }),
        p0 && (() => { const A = v.aVisor(p0); return <circle key="p0" cx={A.x} cy={A.y} r={4.5} className="px-medir__p" />; })()]}</svg>
      {aviso && <span className="px-stage__zoom is-on" aria-live="polite">{aviso}</span>}
      {medir && <span className="px-stage__hint">Clic en dos puntos para medir</span>}
    </div>
  );
}
