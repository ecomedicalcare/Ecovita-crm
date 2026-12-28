import { cn } from '@/lib/utils';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/kit/Modal';
import type { Atajo } from '../catalogo';
import { useBarra } from '../estado';

/**
 * Atajos de teclado = crm-nav.js (sección 5) + el botón «Atajos de teclado» del menú (Ronda 57):
 *   G + letra abre un módulo · [ colapsa o expande el menú (#sidebarPin) · ? abre esta lista · Esc la cierra.
 * No actúan mientras se escribe en un campo ni con una ventana abierta. Ctrl K y / son del buscador del header (kit-3c).
 */
const esMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Lista de atajos en el Modal del kit (CMP-004, 28-dic-2026): antes era una ventana a mano y el foco se escapaba con Tab. */
function Panel({ atajos, abierto, cerrar }: { atajos: Atajo[]; abierto: boolean; cerrar: () => void }) {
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
  return (
    <Modal abierto={abierto} onCerrar={cerrar} sinAvisoCambios tamano="sm" icono="keyboard" titulo="Atajos de teclado"
      subtitulo="Funcionan en cualquier módulo, menos cuando estás escribiendo en un campo.">
      <div className="flex flex-col gap-2">
        <h3 className={SECCION}>Generales</h3>
        <dl className={LISTA}>
          {fila([ctrl, 'K'], 'Buscar un módulo o una acción')}
          {fila(['/'], 'Ir al buscador de la página')}
          {fila(['['], 'Colapsar o expandir el menú')}
          {fila(['?'], 'Ver esta lista')}
          {fila(['Esc'], 'Cerrar un menú, el buscador o una ventana')}
        </dl>
        {atajos.length > 0 && (
          <>
            <h3 className={cn(SECCION, 'mt-2')}>Ir a un módulo · pulsa G y luego la letra</h3>
            <dl className={LISTA}>
              {atajos.map((a) => (
                <Fragment key={a.k}>{fila(['G', a.k], a.l)}</Fragment>
              ))}
            </dl>
          </>
        )}
      </div>
    </Modal>
  );
}

const SECCION = 'm-0 text-2xs font-bold tracking-widest uppercase text-muted-foreground';
const LISTA = 'm-0 grid grid-cols-tecla-texto items-center gap-x-3.5 gap-y-1.75 text-sm';

/** Abre la lista de atajos desde cualquier parte (menú de la cuenta, buscador). */
/** Tecla dibujada del panel de atajos (fase B4): borde del vidrio, más grueso abajo. */
const TECLA = 'rounded-md border border-b-2 border-barra-vidrio-borde bg-barra-campo px-1.5 py-px font-mono text-2xs font-semibold whitespace-nowrap';

export const abrirAtajos = () => window.dispatchEvent(new Event('eco:atajos'));

/** Panel + teclas globales (el botón salió del menú lateral: ahora se abre desde el menú de la cuenta, el buscador o «?»). */
export function Atajos({ atajos }: { atajos: Atajo[] }) {
  const [abierto, setAbierto] = useState(false);
  const navegar = useNavigate();
  const { alternarFijado } = useBarra();

  // El Modal del kit atrapa el foco, cierra con Esc y lo devuelve a quien lo tenía
  const abrir = useCallback(() => setAbierto(true), []);
  const cerrar = useCallback(() => setAbierto(false), []);

  useEffect(() => {
    window.addEventListener('eco:atajos', abrir);
    return () => window.removeEventListener('eco:atajos', abrir);
  }, [abrir]);

  useEffect(() => {
    let gHasta = 0;
    const alTecla = (e: KeyboardEvent) => {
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

  return <Panel atajos={atajos} abierto={abierto} cerrar={cerrar} />;
}
