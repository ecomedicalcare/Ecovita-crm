import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icono } from '../Icono';
import { GrupoAvatares } from '../piezas-movimiento';
import { useContenedorFlotante } from '../contenedorFlotante';

/**
 * Burbuja de estado (regla de Carlos, 28-nov-2026 · docs/flujo-migracion.md §1i): tarjeta flotante oscura de alto contraste,
 * igual en claro y en oscuro, sobre la barra o celda elegida. Lleva la etiqueta, el valor, la comparación, el chip «Pico»
 * (acento del módulo), una nota opcional (día fuera de lo normal), el desglose de los 4 mayores, quiénes participaron y
 * una acción «Ver detalle». Es una mini ventana emergente (Carlos, 28-nov): se abre al pasar, tocar o con el teclado (el pico
 * queda marcado en la barra), flota arriba de la barra (o abajo si no cabe), nunca se mete dentro de la tarjeta, hay una
 * sola abierta a la vez y se cierra al tocar fuera, con Esc o con la ×. `x` e `y` en % de la caja de la gráfica (el padre del ancla).
 */
export interface DatosBurbuja {
  etiqueta: string;
  valor: string;
  comparacion?: string;
  /** true → «Pico»; un texto → ese texto en el chip («Día pico», «Hora pico»). */
  pico?: boolean | string;
  nota?: string;
  anotacion?: string;
  /** `t`: el valor ya escrito (moneda es-DO, o oculto en modo privado); sin él se muestra `v`. */
  desglose?: { n: string; v: number; t?: string }[];
  personas?: string[];
  accion?: { texto: string; onClick: () => void };
}

/** Solo una burbuja abierta a la vez en toda la pantalla: al abrir otra, la anterior se cierra. */
let cerrarAbierta: (() => void) | null = null;

/** Esquina del primer ancestro que hace de bloque contenedor de un elemento «fixed» (transform, filtro, will-change, contenedor @container, contain); 0,0 si es la pantalla. */
function baseFija(el: HTMLElement | null): { left: number; top: number } {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const c = getComputedStyle(n);
    if (c.transform !== 'none' || c.filter !== 'none' || c.backdropFilter !== 'none' || /transform|filter/.test(c.willChange) ||
      c.containerType !== 'normal' || /paint|layout|strict|content/.test(c.contain)) {
      const r = n.getBoundingClientRect();
      return { left: r.left, top: r.top };
    }
  }
  return { left: 0, top: 0 };
}

export function BurbujaEstado({ d, x, y, onCerrar }: { d: DatosBurbuja; x: number; y: number; onCerrar?: () => void }) {
  const ref = useRef<HTMLDivElement>(null), ancla = useRef<HTMLSpanElement>(null), cerrar = useRef(onCerrar);
  const contenedor = useContenedorFlotante();
  cerrar.current = onCerrar;
  useEffect(() => {
    const mia = () => cerrar.current?.();
    if (cerrarAbierta && cerrarAbierta !== mia) cerrarAbierta();
    cerrarAbierta = mia;
    // Tocar fuera de la burbuja y de su gráfica la cierra (como una ventana emergente)
    const fuera = (e: PointerEvent) => {
      const t = e.target as Node, graf = ancla.current?.parentElement;
      if (!ref.current?.contains(t) && !graf?.contains(t)) mia();
    };
    // Con el mouse: al salir de la gráfica se cierra sola, salvo que el mouse pase a la burbuja (para tocar su acción)
    let reloj = 0;
    const salir = (e: PointerEvent) => { if (e.pointerType === 'mouse') reloj = window.setTimeout(mia, 350); };
    const quedar = () => window.clearTimeout(reloj);
    const graf = ancla.current?.parentElement, b = ref.current;
    graf?.addEventListener('pointerleave', salir); graf?.addEventListener('pointerenter', quedar);
    b?.addEventListener('pointerleave', salir); b?.addEventListener('pointerenter', quedar);
    // Esc la cierra aunque se haya abierto con el mouse (WCAG 1.4.13); marca el evento para que no cierre también un modal
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); mia(); } };
    document.addEventListener('keydown', esc, true);
    document.addEventListener('pointerdown', fuera);
    return () => {
      document.removeEventListener('keydown', esc, true);
      window.clearTimeout(reloj);
      graf?.removeEventListener('pointerleave', salir); graf?.removeEventListener('pointerenter', quedar);
      b?.removeEventListener('pointerleave', salir); b?.removeEventListener('pointerenter', quedar);
      document.removeEventListener('pointerdown', fuera);
      if (cerrarAbierta === mia) cerrarAbierta = null;
    };
  }, []);
  const [pos, setPos] = useState<{ left: number; top: number; abajo: boolean; flecha: number; fuera: boolean } | null>(null);
  // Mini ventana emergente (Carlos, 28-nov): flota sobre la página junto a la barra, nunca empuja ni se mete en la tarjeta.
  // Va en un portal (a <body>, o dentro del modal que la contiene) con posición fija; arriba de la barra si cabe en la pantalla, si no abajo; siempre dentro
  // de la pantalla, con la flecha apuntando a la barra. Se recoloca al hacer scroll o cambiar el tamaño.
  useLayoutEffect(() => {
    const colocar = () => {
      const el = ref.current, caja = ancla.current?.parentElement;
      if (!el || !caja) return;
      const r = caja.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, M = 8, G = 12;
      const px = r.left + (x / 100) * r.width, py = r.top + (y / 100) * r.height;
      // La barra salió de la pantalla (o la gráfica está oculta): la burbuja se esconde, no se queda pegada arriba
      const fuera = !r.width || py < 0 || py > window.innerHeight || px < 0 || px > window.innerWidth;
      const abajo = py - h - G < M && py + G + h <= window.innerHeight - M;
      const left = Math.min(Math.max(M, px - w / 2), window.innerWidth - w - M);
      const top = abajo ? py + G : Math.max(M, py - h - G);
      // Dentro de un modal: si un ancestro con transform o filtro vuelve «fixed» relativo a él, se descuenta su esquina
      const b = baseFija(el.parentElement);
      setPos({ left: left - b.left, top: top - b.top, abajo, flecha: Math.min(Math.max(16, px - left), w - 16), fuera });
    };
    colocar();
    addEventListener('scroll', colocar, true); addEventListener('resize', colocar);
    return () => { removeEventListener('scroll', colocar, true); removeEventListener('resize', colocar); };
  }, [x, y, d.etiqueta]);

  const desglose = (d.desglose ?? []).slice(0, 4);
  const max = Math.max(1, ...desglose.map((r) => r.v));
  const burbuja = (
    <div ref={ref} className={`ck-burb ${pos?.abajo ? 'is-abajo' : ''}`}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? 0, ['--flecha' as string]: `${pos?.flecha ?? 0}px`, visibility: pos && !pos.fuera ? undefined : 'hidden' }}>
      <div className="ck-burb__cab">
        <span className="ck-burb__etq">{d.etiqueta}</span>
        {d.pico && <span className="ck-burb__pico"><Icono n="flame" /> {typeof d.pico === 'string' ? d.pico : 'Pico'}</span>}
        {onCerrar && <button type="button" className="ck-burb__x" aria-label="Cerrar la burbuja" onClick={() => {
          // Al cerrar con la ×, el foco vuelve a la gráfica (no se pierde en la página · WCAG 2.4.3)
          ancla.current?.parentElement?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
          onCerrar();
        }}><Icono n="x" /></button>}
      </div>
      <div className="ck-burb__val">
        <b>{d.valor}</b>
        {d.comparacion && <span>{d.comparacion}</span>}
      </div>
      {d.nota && <p className="ck-burb__nota"><Icono n="sparkles" /> {d.nota}</p>}
      {d.anotacion && <p className="ck-burb__nota is-anot"><Icono n="calendar" /> {d.anotacion}</p>}
      {!!desglose.length && (
        <ul className="ck-burb__des">
          {desglose.map((r) => (
            <li key={r.n}><span>{r.n}</span><i style={{ ['--w' as string]: (r.v / max).toFixed(2) }} aria-hidden="true" /><b>{r.t ?? r.v}</b></li>
          ))}
        </ul>
      )}
      {(!!d.personas?.length || d.accion) && (
        <div className="ck-burb__pie">
          {!!d.personas?.length && <GrupoAvatares personas={d.personas.map((nombre) => ({ nombre }))} max={3} tamano={24} />}
          {d.accion && <button type="button" className="ck-burb__acc" onClick={d.accion.onClick}>{d.accion.texto} <Icono n="arrow-right" /></button>}
        </div>
      )}
    </div>
  );
  // Lector de pantalla: un aviso corto (no toda la burbuja) cada vez que cambia la barra elegida
  return <><span ref={ancla} className="ck-sr" role="status">{`${d.etiqueta}: ${d.valor}${d.pico ? `, ${typeof d.pico === 'string' ? d.pico.toLowerCase() : 'pico'}` : ''}`}</span>{createPortal(burbuja, contenedor ?? document.body)}</>;
}
