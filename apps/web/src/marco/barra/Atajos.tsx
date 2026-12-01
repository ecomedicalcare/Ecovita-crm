import { cn } from '@/lib/utils';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useScrollSutil } from '@/kit/useScrollSutil';
import type { Atajo } from '../catalogo';
import { useBarra } from '../estado';

/**
 * Atajos de teclado = crm-nav.js (sección 5) + el botón «Atajos de teclado» del menú (Ronda 57):
 *   G + letra abre un módulo · [ colapsa o expande el menú (#sidebarPin) · ? abre esta lista · Esc la cierra.
 * No actúan mientras se escribe en un campo ni con una ventana abierta. Ctrl K y / son del buscador del header (kit-3c).
 */
const esMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const REDUCIDO = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function Panel({ atajos, abierto, cerrar }: { atajos: Atajo[]; abierto: boolean; cerrar: () => void }) {
  const [montado, setMontado] = useState(false);
  const on = montado && abierto;
  const caja = useRef<HTMLDivElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const x = useRef<HTMLButtonElement>(null);
  useScrollSutil(cuerpo, caja);
  useEffect(() => {
    const r = requestAnimationFrame(() => setMontado(true));
    x.current?.focus();
    return () => cancelAnimationFrame(r);
  }, []);
  const ctrl = esMac ? '⌘' : 'Ctrl';
  const fila = (teclas: string[], texto: string) => (
    <>
      <dt className="flex gap-0.75">
        {teclas.map((t) => (
          <kbd key={t} className={TECLA}>
            {t}
          </kbd>
        ))}
      </dt>
      <dd className="m-0">{texto}</dd>
    </>
  );
  return createPortal(
    <div
      className={cn(
        'crm-atajos-ov fixed inset-0 z-4000 flex items-start justify-center px-4 pt-[12vh] pb-4 bg-black/30 transition-opacity duration-200 motion-reduce:transition-none print:hidden',
        on ? 'is-on opacity-100' : 'opacity-0',
      )}
      onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div
        className={cn(
          'crm-atajos relative flex max-h-[76vh] w-130 max-w-full flex-col overflow-hidden rounded-3xl border border-barra-vidrio-borde bg-linear-to-b from-vidrio-1 to-vidrio-2 p-0 text-foreground shadow-vidrio backdrop-blur-xl backdrop-saturate-170 transition-transform duration-200 ease-suave motion-reduce:transition-none in-data-[glass=off]:bg-card in-data-[glass=off]:bg-none in-data-[glass=off]:backdrop-blur-none [@media(prefers-reduced-transparency:reduce)]:bg-card [@media(prefers-reduced-transparency:reduce)]:bg-none [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none',
          on ? 'translate-y-0 scale-100' : '-translate-y-2.5 scale-97',
        )}
        role="dialog" aria-modal="true" aria-labelledby="crmAtajosT" ref={caja}>
        <button
          type="button"
          className="crm-atajos__x absolute top-3 right-3 z-6 grid size-8 cursor-pointer place-items-center rounded-full border border-barra-vidrio-borde bg-barra-campo p-0 text-inherit animable:transition-transform animable:duration-300 animable:ease-rebote animable:hover:scale-110 [&_svg]:size-3.75" aria-label="Cerrar" ref={x} onClick={cerrar}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
        <div
          className="crm-atajos__cuerpo relative overflow-y-auto overscroll-contain px-5 pt-4.5 pb-5 [&_dl]:m-0 [&_dl]:grid [&_dl]:grid-cols-tecla-texto [&_dl]:items-center [&_dl]:gap-x-3.5 [&_dl]:gap-y-1.75 [&_dl]:text-sm [&_h3]:mt-3.5 [&_h3]:mb-1.5 [&_h3]:text-2xs [&_h3]:font-bold [&_h3]:tracking-widest [&_h3]:uppercase [&_h3]:opacity-60"
          ref={cuerpo}
        >
          <h2 id="crmAtajosT" className="m-0 mb-0.5 text-base font-bold">
            Atajos de teclado
          </h2>
          <p className="m-0 mb-3 text-sm opacity-72">Funcionan en cualquier módulo, menos cuando estás escribiendo en un campo.</p>
          <h3>Generales</h3>
          <dl>
            {fila([ctrl, 'K'], 'Buscar un módulo o una acción')}
            {fila(['/'], 'Ir al buscador de la página')}
            {fila(['['], 'Colapsar o expandir el menú')}
            {fila(['?'], 'Ver esta lista')}
            {fila(['Esc'], 'Cerrar un menú, el buscador o una ventana')}
          </dl>
          {atajos.length > 0 && (
            <>
              <h3>Ir a un módulo · pulsa G y luego la letra</h3>
              <dl>
                {atajos.map((a) => (
                  <Fragment key={a.k}>{fila(['G', a.k], a.l)}</Fragment>
                ))}
              </dl>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Abre la lista de atajos desde cualquier parte (menú de la cuenta, buscador). */
/** Tecla dibujada del panel de atajos (fase B4): borde del vidrio, más grueso abajo. */
const TECLA = 'rounded-md border border-b-2 border-barra-vidrio-borde bg-barra-campo px-1.5 py-px font-mono text-2xs font-semibold whitespace-nowrap';

export const abrirAtajos = () => window.dispatchEvent(new Event('eco:atajos'));

/** Panel + teclas globales (el botón salió del menú lateral: ahora se abre desde el menú de la cuenta, el buscador o «?»). */
export function Atajos({ atajos }: { atajos: Atajo[] }) {
  const [abierto, setAbierto] = useState(false);
  const [visible, setVisible] = useState(false);
  const foco = useRef<Element | null>(null);
  const navegar = useNavigate();
  const { alternarFijado } = useBarra();

  const abrir = useCallback(() => {
    foco.current = document.activeElement;
    setAbierto(true);
    setVisible(true);
  }, []);
  const cerrar = useCallback(() => {
    setAbierto(false);
    window.setTimeout(() => setVisible(false), REDUCIDO ? 0 : 200);
    (foco.current as HTMLElement | null)?.focus?.();
  }, []);

  useEffect(() => {
    window.addEventListener('eco:atajos', abrir);
    return () => window.removeEventListener('eco:atajos', abrir);
  }, [abrir]);

  useEffect(() => {
    let gHasta = 0;
    const alTecla = (e: KeyboardEvent) => {
      if (abierto && e.key === 'Escape') {
        e.preventDefault();
        cerrar();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const a = document.activeElement as HTMLElement | null;
      if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
      if (document.querySelector('.ck-modal-ov, dialog[open], .modal.show, .ck-modal-ov.is-open')) return;
      if (e.key === '?') {
        e.preventDefault();
        if (abierto) cerrar();
        else abrir();
        return;
      }
      if (abierto) return;
      if (e.key === '[') {
        const pin = document.getElementById('sidebarPin');
        if (pin && pin.offsetParent !== null) {
          e.preventDefault();
          alternarFijado();
        }
        return;
      }
      if (e.key === 'g' || e.key === 'G') {
        gHasta = Date.now() + 1200;
        return;
      }
      if (Date.now() < gHasta && e.key.length === 1) {
        gHasta = 0;
        const at = atajos.find((x) => x.k.toLowerCase() === e.key.toLowerCase());
        if (!at) return;
        e.preventDefault();
        navegar(at.ruta);
      }
    };
    document.addEventListener('keydown', alTecla);
    return () => document.removeEventListener('keydown', alTecla);
  }, [abierto, abrir, cerrar, atajos, navegar, alternarFijado]);

  return (
    <>
      {visible && <Panel atajos={atajos} abierto={abierto} cerrar={cerrar} />}
    </>
  );
}
