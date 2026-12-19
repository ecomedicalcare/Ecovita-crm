import { useLayoutEffect, useRef, useState, type DragEvent } from 'react';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { TIPO_ARCHIVO } from '../comun/Bloques';

/**
 * Zona para soltar imágenes (CKFX.Upload del CRM, RONDA 20): tres tarjetas en abanico que se abren al pasar el mouse y
 * más al arrastrar archivos encima, con flechas que apuntan al centro. Nuevo (pedido de Carlos): al soltar, cada archivo
 * cae en la zona desde donde se soltó (con su tipo y color) y el abanico se lo «traga» con un rebote. La posición de
 * cada archivo va por CSSOM (sin estilo en línea, por la CSP); la animación está en tokens-pacs.css (archivo-cae).
 */
interface Cae { k: number; x: number; y: number; dx: number; dy: number; ext: string; r: number; d: number }
let n = 0;

/** Un archivo que cae: pone su posición, destino, giro y retraso como variables CSS al montarse. */
function Cae({ c }: { c: Cae }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const st = ref.current?.style; if (!st) return;
    st.setProperty('--x', `${c.x}px`); st.setProperty('--y', `${c.y}px`); st.setProperty('--r', `${c.r}deg`);
    st.setProperty('--dx', `${c.dx}px`); st.setProperty('--dy', `${c.dy}px`); st.setProperty('--d', `${c.d}ms`);
  }, [c]);
  return <i ref={ref} className={cn('archivo-cae not-italic', TIPO_ARCHIVO[c.ext] ?? 'tipo-gris')} aria-hidden="true">{c.ext.toUpperCase() || 'ARCH'}</i>;
}

export function ZonaDrop({ alSoltar, titulo, sub }: { alSoltar: (f: FileList | File[]) => void; titulo: string; sub: string }) {
  const [sobre, setSobre] = useState(false), [cae, setCae] = useState<Cae[]>([]), [traga, setTraga] = useState(0);
  const input = useRef<HTMLInputElement>(null), zona = useRef<HTMLDivElement>(null), prof = useRef(0);
  const conArchivos = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files');
  const soltar = (e: DragEvent) => {
    e.preventDefault(); prof.current = 0; setSobre(false);
    const fs = e.dataTransfer.files; if (!fs.length) return;
    const r = zona.current?.getBoundingClientRect();
    if (r) {
      const x = e.clientX - r.left, y = e.clientY - r.top, cx = r.width / 2, cy = 52;
      const nuevos = [...fs].slice(0, 5).map((f, i) => ({ k: ++n, x, y, dx: cx - x + (i - 2) * 6, dy: cy - y, ext: (f.name.split('.').pop() ?? '').toLowerCase().slice(0, 4), r: (i - 2) * 9, d: i * 70 }));
      setCae((l) => [...l, ...nuevos]); setTraga((t) => t + 1);
      window.setTimeout(() => setCae((l) => l.filter((c) => !nuevos.includes(c))), 1100 + nuevos.length * 70);
    }
    alSoltar(fs);
  };
  return (
    <div ref={zona} className={cn('ckfx-dz zona-subida', sobre && 'is-drag')} role="button" tabIndex={0} aria-label={`${titulo}. ${sub}`}
      onClick={() => input.current?.click()} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
      onDragEnter={(e) => { if (!conArchivos(e)) return; e.preventDefault(); prof.current++; setSobre(true); }}
      onDragOver={(e) => { if (conArchivos(e)) e.preventDefault(); }}
      onDragLeave={() => { prof.current = Math.max(0, prof.current - 1); if (!prof.current) setSobre(false); }} onDrop={soltar}>
      <span key={traga} className={`ckfx-fan${traga ? ' is-traga' : ''}`} aria-hidden="true">
        <Icono n="corner-down-right" className="ckfx-i ckfx-arr ckfx-arr--l" />
        <span className="ckfx-fc ckfx-fc--a"><Icono n="image" className="ckfx-i" /></span>
        <span className="ckfx-fc ckfx-fc--c"><Icono n="file-text" className="ckfx-i" /></span>
        <span className="ckfx-fc ckfx-fc--b"><Icono n="scan" className="ckfx-i" /></span>
        <Icono n="corner-down-right" className="ckfx-i ckfx-arr ckfx-arr--r" />
      </span>
      <b className="ckfx-dz__t">{titulo}</b>
      <small className="ckfx-dz__s">o <u className="cursor-pointer">busca en tu computadora</u> · {sub}</small>
      {cae.map((c) => <Cae key={c.k} c={c} />)}
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp,application/pdf" hidden onChange={(e) => { if (e.target.files) alSoltar(e.target.files); e.target.value = ''; }} />
    </div>
  );
}
