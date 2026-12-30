import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Atajo } from '../catalogo';
import { useBarra } from '../estado';
import { Callado } from '../Fallo';

/**
 * Atajos de teclado = crm-nav.js (sección 5) + el botón «Atajos de teclado» del menú (Ronda 57):
 *   G + letra abre un módulo · [ colapsa o expande el menú (#sidebarPin) · ? abre esta lista · Esc la cierra.
 * No actúan mientras se escribe en un campo ni con una ventana abierta. Ctrl K y / son del buscador del header (kit-3c).
 */
const Panel = lazy(() => import('./AtajosPanel').then((m) => ({ default: m.Panel })));

/** Abre la lista de atajos desde cualquier parte (menú de la cuenta, buscador). */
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
          // El mismo botón decide: fija o suelta el menú, o con la vista aplicaciones vuelve a la barra lateral (NAV-007)
          pin.click();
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

  // El panel se pide la primera vez que se abre y queda montado para que el Modal anime al cerrar
  const [visto, setVisto] = useState(false);
  if (abierto && !visto) setVisto(true);
  return visto ? (
    <Callado nombre="atajos">
      <Suspense fallback={null}>
        <Panel atajos={atajos} abierto={abierto} cerrar={cerrar} />
      </Suspense>
    </Callado>
  ) : null;
}
