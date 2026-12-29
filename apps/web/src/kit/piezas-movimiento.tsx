import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { clasesBoton, type VarianteBoton } from './Boton';
import { sinMovimiento, iniciales } from './formato';
import { Icono } from './Icono';
import { cn } from '@/lib/utils';

/**
 * Piezas de movimiento elegidas por Carlos en la galería (22-nov-2026): GrupoAvatares, BotonEnviar (anticipación), volarA
 * (arcos), useFlip (lista que se reordena), TextoEscribe, useMecer (campana que se mece) y confeti. Todas con el acento de
 * Personalizar y sin movimiento cuando el equipo pide «reducir movimiento».
 */
const EASE = 'cubic-bezier(.22,1,.36,1)';
const quieto = sinMovimiento;

/* Clases con Tailwind (antes kit/estilos/17-piezas-movimiento.css) */
const AV =
  'grid size-[var(--av)] -ml-[calc(var(--av)*.3)] place-items-center overflow-hidden rounded-full border-2 border-card bg-[color-mix(in_srgb,var(--ck-acc)_16%,var(--ck-card))] text-[length:calc(var(--av)*.32)] font-extrabold tracking-[-.02em] text-foreground shadow-avatar first:ml-0 hover:z-1 hover:-translate-y-[3px] animable:animate-av-entra animable:transition-transform animable:dur-panel animable:ease-suave [animation-delay:calc(var(--i,0)*50ms)] [&_img]:size-full [&_img]:object-cover';
const VUELA = 'pointer-events-none fixed top-0 left-0 z-10060 size-g14 rounded-full shadow-vuela';
const RECIBE = 'animable:animate-recibe';
const CONFETI = 'pointer-events-none fixed z-10060 h-[11px] w-[7px] rounded-graf-2';

/** Grupo de avatares: caras o iniciales superpuestas y «+N» con el resto (equipo de una cita, firmantes, usuarios en línea). */
export interface PersonaAvatar { nombre: string; foto?: string | null }
export function GrupoAvatares({ personas, max = 4, tamano = 34, etiqueta }: { personas: PersonaAvatar[]; max?: number; tamano?: number; etiqueta?: string }) {
  const vis = personas.slice(0, max), resto = personas.length - vis.length;
  return (
    <span className="inline-flex items-center" role="group" aria-label={etiqueta ?? personas.map((p) => p.nombre).join(', ')} style={{ ['--av' as string]: `${tamano}px` }}>
      {vis.map((p, i) => (
        <span key={`${p.nombre}-${i}`} className={AV} title={p.nombre} style={{ ['--i' as string]: i }}>
          {p.foto ? <img src={p.foto} alt="" loading="lazy" /> : iniciales(p.nombre)}
        </span>))}
      {resto > 0 && <span className={cn(AV, 'bg-muted text-muted-foreground')} title={personas.slice(max).map((p) => p.nombre).join(', ')}>+{resto}</span>}
    </span>
  );
}

/** Botón de enviar con anticipación: el avión retrocede, sale disparado y vuelve con «Enviado ✓». */
export function BotonEnviar({ onClick, children, variante = 'primary', tamano, enviadoTexto = 'Enviado', disabled }:
  { onClick: () => Promise<unknown> | unknown; children: ReactNode; variante?: VarianteBoton; tamano?: 'sm' | 'lg'; enviadoTexto?: string; disabled?: boolean }) {
  const [fase, setFase] = useState<'quieto' | 'sale' | 'listo'>('quieto');
  const vivo = useRef(true);
  useEffect(() => () => { vivo.current = false; }, []);
  const tocar = async () => {
    if (fase !== 'quieto') return;
    setFase('sale');
    try {
      await Promise.all([onClick(), new Promise((ok) => window.setTimeout(ok, quieto() ? 0 : 650))]);
      if (!vivo.current) return;
      setFase('listo'); window.setTimeout(() => vivo.current && setFase('quieto'), 1500);
    } catch { if (vivo.current) setFase('quieto'); }
  };
  return (
    <button type="button" className={cn(clasesBoton(fase === 'listo' ? 'ok' : variante, tamano), 'min-w-32 justify-center')} disabled={disabled}
      aria-busy={fase === 'sale' || undefined} aria-live="polite" onClick={() => void tocar()}>
      {fase === 'listo' ? <><Icono n="check" className="animable:animate-pz-pop" />{enviadoTexto}</> : <><span className={cn('inline-flex', fase === 'sale' && 'animable:animate-antic')}><Icono n="send" /></span>{children}</>}
    </button>
  );
}

/** Arcos: un punto viaja en curva desde `origen` hasta `destino` (agregar a la orden, al expediente…) y el destino late. */
export function volarA(origen: Element | null, destino: Element | null, color = 'var(--ck-acc)') {
  if (!origen || !destino) return;
  const a = origen.getBoundingClientRect(), b = destino.getBoundingClientRect();
  const late = () => { destino.classList.remove(RECIBE); void (destino as HTMLElement).offsetWidth; destino.classList.add(RECIBE); };
  if (quieto()) { late(); return; }
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
  const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - Math.max(60, Math.abs(x1 - x0) * 0.35);
  const p = document.createElement('span');
  p.className = VUELA; p.style.background = color;
  document.body.appendChild(p);
  const pasos = Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    return { transform: `translate(${x - 7}px, ${y - 7}px) scale(${1 - t * 0.35})`, opacity: t > 0.92 ? 0 : 1 }; });
  p.animate(pasos, { duration: 700, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => { p.remove(); late(); };
}

/** Lista que se reordena (FLIP): cada hijo con `data-flip="clave"` viaja a su nuevo lugar en vez de saltar. */
export function useFlip<T extends HTMLElement>(ref: RefObject<T | null>, dep: unknown) {
  const antes = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const hijos = [...el.querySelectorAll<HTMLElement>('[data-flip]')], nuevo = new Map<string, DOMRect>();
    for (const h of hijos) {
      const k = h.dataset.flip!, r = h.getBoundingClientRect(), v = antes.current.get(k);
      nuevo.set(k, r);
      if (!v || quieto()) continue;
      const dx = v.left - r.left, dy = v.top - r.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) h.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.34,1.3,.64,1)' });
    }
    antes.current = nuevo;
  }, [ref, dep]);
}

/** Texto que se escribe (respuestas de Eco, sugerencias): aparece letra a letra con cursor; el lector de pantalla oye todo. */
export function TextoEscribe({ texto, ms = 18, onFin }: { texto: string; ms?: number; onFin?: () => void }) {
  const [n, setN] = useState(() => (quieto() ? texto.length : 0));
  const fin = useRef(onFin);
  fin.current = onFin;
  useEffect(() => {
    if (quieto()) { setN(texto.length); fin.current?.(); return; }
    setN(0);
    let i = 0;
    const t = window.setInterval(() => { i += Math.max(1, Math.round(texto.length / 400)); setN(Math.min(i, texto.length)); if (i >= texto.length) { window.clearInterval(t); fin.current?.(); } }, ms);
    return () => window.clearInterval(t);
  }, [texto, ms]);
  return <span aria-label={texto}><span aria-hidden="true" className={n < texto.length ? "after:ml-px after:text-marca after:content-['▍'] animable:after:animate-cursor" : undefined}>{texto.slice(0, n)}</span></span>;
}

/** Campana que se mece cuando sube el número (avisos nuevos): devuelve la clase para el ícono. */
export function useMecer(valor: number): string {
  const [k, setK] = useState(0), prev = useRef(valor), desde = useRef(0);
  useEffect(() => { desde.current = Date.now(); }, []);
  // Lo que llega en los primeros 3 s es la carga, no un aviso nuevo: no se mece (mov-2, VIS-4).
  useEffect(() => { if (valor > prev.current && Date.now() - desde.current > 3000 && !quieto()) setK((x) => x + 1); prev.current = valor; }, [valor]);
  useEffect(() => { if (!k) return; const t = window.setTimeout(() => setK(0), 950); return () => window.clearTimeout(t); }, [k]);
  return k ? 'origin-[50%_8%] animable:animate-mece' : '';
}

/** Confeti suave: solo para logros grandes (caja cuadrada, día terminado). Sale del elemento dado o del centro. */
export function confeti(desde?: Element | null, cantidad = 36) {
  if (quieto()) return;
  const r = desde?.getBoundingClientRect(), x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight / 2.5;
  const cols = ['var(--ck-acc)', 'var(--ck-acc2)', '#059669', '#f59e0b', '#e11d48', '#0ea5e9'];
  for (let i = 0; i < cantidad; i++) {
    const p = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 130;
    p.className = CONFETI; p.style.background = cols[i % cols.length]!; p.style.left = `${x}px`; p.style.top = `${y}px`;
    document.body.appendChild(p);
    p.animate([{ transform: 'translate(-50%, -50%) rotate(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d - 40}px)) rotate(${Math.random() * 600}deg)`, opacity: 1, offset: 0.7 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.1}px), calc(-50% + ${Math.sin(a) * d + 60}px)) rotate(${Math.random() * 720}deg)`, opacity: 0 }],
    { duration: 1100 + Math.random() * 500, easing: EASE, delay: i * 8 }).onfinish = () => p.remove();
  }
}

/**
 * Relleno de una barra de avance (mov-4, MOV-3): crece con transform en vez de con el ancho, así el navegador no
 * recalcula la pantalla en cada cuadro. Va dentro de una caja con `overflow-hidden` y redondeada; `pct` de 0 a 100.
 */
export function Relleno({ pct, className }: { pct: number; className?: string }) {
  const p = Math.min(100, Math.max(0, pct));
  return <i className={cn('block h-full w-full rounded-full animable:transition-transform animable:dur-entrada animable:ease-suave', className)}
    ref={(n) => n?.style.setProperty('transform', `translateX(${p - 100}%)`)} />;
}
